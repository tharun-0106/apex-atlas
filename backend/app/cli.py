"""Apex Atlas management commands.

    uv run python -m app.cli sync --year 2026          # one season
    uv run python -m app.cli sync --from 2017 --to 2026  # a range
    uv run python -m app.cli build-layouts             # regenerate circuit maps
    uv run python -m app.cli export-static             # whole site as JSON, no database needed
    uv run python -m app.cli snapshot --year 2025      # save a finished season for the export
"""
import argparse
import asyncio
import logging
import sys
from datetime import date
from pathlib import Path

from app.core.database import get_session_factory
from app.core.logging import configure_logging

logger = logging.getLogger("apex_atlas.cli")


async def _run_sync(years: list[int]) -> int:
    from app.services.sync import SyncService

    failures = 0
    session_factory = get_session_factory()
    for year in years:
        with session_factory() as db:
            try:
                summary = await SyncService(db).sync_season(year)
            except Exception:  # noqa: BLE001 - report and continue with the next season
                failures += 1
                logger.exception("Sync failed for %d; that season was rolled back", year)
                continue
        print(f"{year}: " + ", ".join(f"{k} {v}" for k, v in summary.items() if k != "year"))
    return failures


async def _run_build_layouts(first: int, last: int) -> None:
    from app.services.track_layouts import LAYOUTS_PATH, build_track_layouts

    payload = await build_track_layouts(first, last)
    circuits = payload["circuits"]
    with_corners = sum(1 for c in circuits.values() if c["layout"] and c["layout"]["corners"])
    print(f"Wrote {len(circuits)} circuits ({with_corners} with corner data) to {LAYOUTS_PATH}")


async def _run_export(out: Path, first: int, last: int) -> None:
    from app.services.static_export import export_static

    meta = await export_static(out, first, last)
    print(f"Exported {meta['files']} files for seasons {meta['seasons']} to {out.resolve()}")


async def _run_snapshot(years: list[int]) -> None:
    from sqlalchemy.orm import Session

    from app.services import snapshots
    from app.services.sync import SyncService

    # Fetching needs no database; the session is never used
    service = SyncService(Session())
    for year in years:
        data = await service.fetch_season_data(year)
        if data is None:
            print(f"{year}: no calendar published, nothing saved")
            continue
        print(f"{year}: saved {snapshots.save(year, data)}")


def main() -> None:
    configure_logging("INFO")
    parser = argparse.ArgumentParser(description="Apex Atlas management commands")
    sub = parser.add_subparsers(dest="command", required=True)

    this_year = date.today().year
    sync = sub.add_parser("sync", help="Synchronise season data from Jolpica into PostgreSQL")
    sync.add_argument("--year", type=int, help="A single season")
    sync.add_argument("--from", dest="first", type=int, help="First season of a range")
    sync.add_argument("--to", dest="last", type=int, help="Last season of a range (default: this year)")

    layouts = sub.add_parser("build-layouts", help="Rebuild app/data/track_layouts.json from geometry sources")
    layouts.add_argument("--from", dest="first", type=int, default=2017)
    layouts.add_argument("--to", dest="last", type=int, default=this_year)

    export = sub.add_parser("export-static", help="Write the site's data as static JSON (no database needed)")
    export.add_argument("--from", dest="first", type=int, default=2017)
    export.add_argument("--to", dest="last", type=int, default=this_year)
    export.add_argument(
        "--out",
        type=Path,
        default=Path(__file__).resolve().parents[2] / "frontend" / "public" / "data",
        help="Output directory (default: frontend/public/data)",
    )

    snapshot = sub.add_parser("snapshot", help="Save finished seasons so the export need not refetch them")
    snapshot.add_argument("--year", type=int, help="A single season")
    snapshot.add_argument("--from", dest="first", type=int, default=2017)
    snapshot.add_argument("--to", dest="last", type=int, default=this_year - 1)

    args = parser.parse_args()

    if args.command == "sync":
        if args.year:
            years = [args.year]
        elif args.first:
            years = list(range(args.last or this_year, args.first - 1, -1))
        else:
            years = [this_year]
        if any(y < 1950 or y > this_year + 1 for y in years):
            parser.error("seasons must be between 1950 and next year")
        sys.exit(1 if asyncio.run(_run_sync(years)) else 0)

    if args.command == "build-layouts":
        asyncio.run(_run_build_layouts(args.first, args.last))

    if args.command == "snapshot":
        years = [args.year] if args.year else list(range(args.last, args.first - 1, -1))
        if any(y >= this_year for y in years):
            parser.error("only finished seasons can be saved")
        asyncio.run(_run_snapshot(years))

    if args.command == "export-static":
        asyncio.run(_run_export(args.out, args.first, args.last))


if __name__ == "__main__":
    main()
