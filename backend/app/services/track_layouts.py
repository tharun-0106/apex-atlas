"""Circuit layouts: build them from the geometry sources, and serve the result.

`build_track_layouts` fetches real lap traces and corner positions, analyses
each corner (left/right, how much the track turns, distance from the line)
and writes a normalised, SVG-ready file to app/data/track_layouts.json.
The API reads that file, so circuit maps work even when PostgreSQL is down.

Coordinates from MultiViewer are decimetres with y pointing up; the output is
in a viewBox whose longest side is 1000 units, with y pointing down.
"""
import asyncio
import json
import logging
import math
from datetime import date, datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.data.circuit_sources import CIRCUIT_SOURCES
from app.integrations.jolpica import JolpicaClient
from app.integrations.track_geometry import TrackGeometryClient

logger = logging.getLogger("apex_atlas.services.track_layouts")

LAYOUTS_PATH = Path(__file__).resolve().parent.parent / "data" / "track_layouts.json"
VIEW_SIZE = 1000.0
VIEW_PAD = 40.0
STEP = 10.0  # resampling step in source units (decimetres) = 1 m

Point = tuple[float, float]


# ---------------------------------------------------------------- geometry ---

def _dist(a: Point, b: Point) -> float:
    return math.hypot(b[0] - a[0], b[1] - a[1])


def _dedupe(points: list[Point]) -> list[Point]:
    out: list[Point] = []
    for p in points:
        if not out or _dist(out[-1], p) > 1e-6:
            out.append(p)
    if len(out) > 1 and _dist(out[0], out[-1]) < 1e-6:
        out.pop()
    return out


def _resample_closed(points: list[Point], step: float) -> list[Point]:
    """Points every `step` units along the closed polyline, starting at points[0]."""
    ring = points + [points[0]]
    out: list[Point] = [ring[0]]
    carry = 0.0
    for a, b in zip(ring, ring[1:]):
        seg = _dist(a, b)
        if seg == 0:
            continue
        t = step - carry
        while t <= seg:
            f = t / seg
            out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
            t += step
        carry = seg - (t - step)
    if len(out) > 1 and _dist(out[-1], out[0]) < step * 0.5:
        out.pop()
    return out


def _heading(a: Point, b: Point) -> float:
    return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))


def _norm_angle(deg: float) -> float:
    deg = (deg + 180.0) % 360.0 - 180.0
    return 180.0 if deg == -180.0 else deg


def _rotate(p: Point, deg: float) -> Point:
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def _signed_area(points: list[Point]) -> float:
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))


def _rdp(points: list[Point], eps: float) -> list[Point]:
    """Ramer-Douglas-Peucker simplification of an open polyline."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        a, b = points[i], points[j]
        dx, dy = b[0] - a[0], b[1] - a[1]
        norm = math.hypot(dx, dy) or 1e-9
        best, idx = 0.0, -1
        for k in range(i + 1, j):
            p = points[k]
            d = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / norm
            if d > best:
                best, idx = d, k
        if best > eps and idx != -1:
            keep[idx] = True
            stack.append((i, idx))
            stack.append((idx, j))
    return [p for p, k in zip(points, keep) if k]


def _rdp_closed(points: list[Point], eps: float) -> list[Point]:
    """RDP for a closed ring, keeping points[0]: split at the point farthest from it."""
    far = max(range(len(points)), key=lambda i: _dist(points[0], points[i]))
    first = _rdp(points[: far + 1], eps)
    second = _rdp(points[far:] + [points[0]], eps)
    return first[:-1] + second[:-1]


def _fmt(v: float) -> str:
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s


def _smooth_closed_path(points: list[Point]) -> str:
    """Closed cubic-Bezier path through the points.

    Tangents follow the neighbouring points (Catmull-Rom direction) but each
    handle is a third of its own segment, so long straights never bulge.
    """
    n = len(points)
    parts = [f"M{_fmt(points[0][0])} {_fmt(points[0][1])}"]
    for i in range(n):
        p0, p1, p2, p3 = points[i - 1], points[i], points[(i + 1) % n], points[(i + 2) % n]
        seg = _dist(p1, p2)
        t1 = (p2[0] - p0[0], p2[1] - p0[1])
        t2 = (p3[0] - p1[0], p3[1] - p1[1])
        l1 = math.hypot(*t1) or 1e-9
        l2 = math.hypot(*t2) or 1e-9
        c1 = (p1[0] + t1[0] / l1 * seg / 3, p1[1] + t1[1] / l1 * seg / 3)
        c2 = (p2[0] - t2[0] / l2 * seg / 3, p2[1] - t2[1] / l2 * seg / 3)
        parts.append(
            f"C{_fmt(c1[0])} {_fmt(c1[1])} {_fmt(c2[0])} {_fmt(c2[1])} {_fmt(p2[0])} {_fmt(p2[1])}"
        )
    return "".join(parts) + "Z"


class _Frame:
    """Maps source coordinates (y up) to the output viewBox (y down)."""

    def __init__(self, points: list[Point], rotation: float) -> None:
        self.rotation = rotation
        rotated = [self._rot(p) for p in points]
        xs, ys = [p[0] for p in rotated], [p[1] for p in rotated]
        self.min_x, self.max_y = min(xs), max(ys)
        w, h = max(xs) - self.min_x, self.max_y - min(ys)
        self.scale = (VIEW_SIZE - 2 * VIEW_PAD) / max(w, h, 1e-9)
        self.width = round(w * self.scale + 2 * VIEW_PAD)
        self.height = round(h * self.scale + 2 * VIEW_PAD)

    def _rot(self, p: Point) -> Point:
        return _rotate(p, self.rotation)

    def __call__(self, p: Point) -> Point:
        x, y = self._rot(p)
        return ((x - self.min_x) * self.scale + VIEW_PAD, (self.max_y - y) * self.scale + VIEW_PAD)


def _classify(turn: float) -> str:
    if turn >= 135:
        return "hairpin"
    if turn >= 85:
        return "tight"
    if turn >= 50:
        return "medium"
    if turn >= 25:
        return "fast"
    return "kink"


def layout_from_multiviewer(mv: dict[str, Any]) -> dict[str, Any]:
    raw = _dedupe([(float(x), float(y)) for x, y in zip(mv["x"], mv["y"])])
    fine = _resample_closed(raw, STEP)  # fine[i] is i metres after the line
    n = len(fine)
    lap_m = n * STEP / 10.0

    def at(i: int) -> Point:
        return fine[i % n]

    def nearest_index(p: Point) -> int:
        return min(range(n), key=lambda i: (fine[i][0] - p[0]) ** 2 + (fine[i][1] - p[1]) ** 2)

    # Corner positions along the lap
    corners_src = [c for c in (mv.get("corners") or []) if c.get("trackPosition")]
    idxs = [nearest_index((c["trackPosition"]["x"], c["trackPosition"]["y"])) for c in corners_src]
    order = sorted(range(len(corners_src)), key=lambda k: idxs[k])

    # Labels sit outside the corner, along MultiViewer's label angle
    xs = [p[0] for p in raw]
    ys = [p[1] for p in raw]
    label_offset = max(max(xs) - min(xs), max(ys) - min(ys)) * 0.045

    analysed: list[dict[str, Any]] = []
    for pos, k in enumerate(order):
        c, i = corners_src[k], idxs[k]
        prev_i = idxs[order[pos - 1]] if len(order) > 1 else i - n
        next_i = idxs[order[(pos + 1) % len(order)]] if len(order) > 1 else i + n
        gap_prev = (i - prev_i) % n or n
        gap_next = (next_i - i) % n or n
        w = int(max(20, min(60, min(gap_prev, gap_next) / 2)))
        h_in = _heading(at(i - w - 15), at(i - w))
        h_out = _heading(at(i + w), at(i + w + 15))
        delta = _norm_angle(h_out - h_in)
        lx, ly = _rotate((label_offset, 0.0), float(c.get("angle", 0.0)))
        analysed.append(
            {
                "number": int(c["number"]),
                "letter": c.get("letter") or None,
                "_pos": (c["trackPosition"]["x"], c["trackPosition"]["y"]),
                "_label": (c["trackPosition"]["x"] + lx, c["trackPosition"]["y"] + ly),
                "distance_m": round(i * STEP / 10.0),
                "turn": "left" if delta > 0 else "right",
                "angle_deg": round(abs(delta)),
                "kind": _classify(abs(delta)),
                "gap_to_next_m": round(gap_next * STEP / 10.0),
            }
        )

    frame = _Frame(raw + [a["_label"] for a in analysed], float(mv.get("rotation", 0)))
    view_fine = [frame(p) for p in fine]
    simplified = _rdp_closed(view_fine, 0.5)

    corners = []
    for a in analysed:
        x, y = frame(a.pop("_pos"))
        lx, ly = frame(a.pop("_label"))
        corners.append({**a, "x": round(x, 1), "y": round(y, 1), "lx": round(lx, 1), "ly": round(ly, 1)})
    corners.sort(key=lambda c: (c["number"], c["letter"] or ""))

    longest = max(corners, key=lambda c: c["gap_to_next_m"]) if corners else None
    ordered = sorted(corners, key=lambda c: c["distance_m"])
    after_longest = None
    if longest:
        j = ordered.index(longest)
        after_longest = ordered[(j + 1) % len(ordered)]

    s0, s1 = view_fine[0], view_fine[5 % n]
    return {
        "width": frame.width,
        "height": frame.height,
        "path": _smooth_closed_path(simplified),
        "start": {"x": round(s0[0], 1), "y": round(s0[1], 1), "heading": round(_heading(s0, s1), 1)},
        "direction": "anticlockwise" if _signed_area(raw) > 0 else "clockwise",
        "traced_length_m": round(lap_m),
        "corners": corners,
        "longest_run": (
            {
                "length_m": longest["gap_to_next_m"],
                "from_corner": f"{longest['number']}{longest['letter'] or ''}",
                "to_corner": f"{after_longest['number']}{after_longest['letter'] or ''}",
            }
            if longest and after_longest
            else None
        ),
    }


def layout_from_geojson(feature: dict[str, Any]) -> dict[str, Any]:
    """Outline only: no corners, start line or direction (the source has none)."""
    coords = feature["geometry"]["coordinates"]
    lat0 = math.radians(sum(c[1] for c in coords) / len(coords))
    # Equirectangular projection to decimetres, close enough at circuit scale
    raw = _dedupe([(c[0] * 1113200 * math.cos(lat0), c[1] * 1105400) for c in coords])
    frame = _Frame(raw, 0.0)
    view = [frame(p) for p in _resample_closed(raw, STEP)]
    simplified = _rdp_closed(view, 0.5)
    return {
        "width": frame.width,
        "height": frame.height,
        "path": _smooth_closed_path(simplified),
        "start": None,
        "direction": None,
        "traced_length_m": None,
        "corners": [],
        "longest_run": None,
    }


# ------------------------------------------------------------------ build ---

async def build_track_layouts(first_year: int = 2017, last_year: int | None = None) -> dict[str, Any]:
    last_year = last_year or date.today().year
    jolpica = JolpicaClient()
    geometry = TrackGeometryClient()

    circuits: dict[str, dict[str, Any]] = {}
    for year in range(first_year, last_year + 1):
        for item in await jolpica.fetch_circuits(year):
            loc = item.get("Location", {})
            entry = circuits.setdefault(
                item["circuitId"],
                {
                    "circuit_ref": item["circuitId"],
                    "name": item.get("circuitName", item["circuitId"]),
                    "locality": loc.get("locality"),
                    "country": loc.get("country"),
                    "latitude": float(loc["lat"]) if "lat" in loc else None,
                    "longitude": float(loc["long"]) if "long" in loc else None,
                    "seasons": [],
                },
            )
            entry["seasons"].append(year)

    outlines = await geometry.fetch_bacinger_outlines()

    result: dict[str, Any] = {}
    for ref, meta in sorted(circuits.items()):
        src = CIRCUIT_SOURCES.get(ref, {})
        feature = outlines.get(str(src.get("bacinger"))) if src.get("bacinger") else None
        layout: dict[str, Any] | None = None
        source: dict[str, Any] | None = None

        if src.get("multiviewer"):
            mv = await geometry.fetch_multiviewer_circuit(int(src["multiviewer"]), max(meta["seasons"]))
            await asyncio.sleep(0.25)
            if mv and mv.get("x"):
                layout = layout_from_multiviewer(mv)
                source = {"provider": "MultiViewer", "layout_year": mv.get("year")}
        if layout is None and feature:
            layout = layout_from_geojson(feature)
            source = {"provider": "bacinger/f1-circuits", "layout_year": None}
        if layout is None:
            logger.warning("No geometry available for %s", ref)

        official = feature["properties"].get("length") if feature else None
        result[ref] = {
            **meta,
            "official_length_m": int(official) if official else None,
            "first_grand_prix": feature["properties"].get("firstgp") if feature else None,
            "layout": layout,
            "source": source,
        }
        logger.info("Built layout for %s (%s)", ref, source["provider"] if source else "none")

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "seasons": [first_year, last_year],
        "attribution": {
            "MultiViewer": "Lap traces, corner positions and map rotation: api.multiviewer.app",
            "bacinger/f1-circuits": "Official lengths and fallback outlines: github.com/bacinger/f1-circuits (MIT)",
            "Jolpica": "Circuit names and locations: api.jolpi.ca",
        },
        "circuits": result,
    }
    LAYOUTS_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    load_track_layouts.cache_clear()
    return payload


# ------------------------------------------------------------------ serve ---

@lru_cache
def load_track_layouts() -> dict[str, Any]:
    if not LAYOUTS_PATH.exists():
        logger.warning("%s is missing; run `python -m app.cli build-layouts`", LAYOUTS_PATH)
        return {"circuits": {}, "attribution": {}}
    return json.loads(LAYOUTS_PATH.read_text(encoding="utf-8"))
