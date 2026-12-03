"""Clients for circuit geometry sources.

* MultiViewer circuit API: the lap trace, corner positions and map rotation
  that the F1 live-timing community (and FastF1) use. Coordinates are in
  decimetres; the trace starts at the start/finish line.
* bacinger/f1-circuits (MIT): GeoJSON outlines with official lap lengths.
  Used for official lengths everywhere, and as the outline when MultiViewer
  has not published a circuit yet.
"""
import asyncio
import logging
from typing import Any

import httpx

from app.core.config import get_settings

logger = logging.getLogger("apex_atlas.integrations.track_geometry")

MULTIVIEWER_BASE_URL = "https://api.multiviewer.app/api/v1"
BACINGER_GEOJSON_URL = "https://raw.githubusercontent.com/bacinger/f1-circuits/master/f1-circuits.geojson"


class TrackGeometryClient:
    def __init__(self, timeout: float | None = None) -> None:
        self.timeout = timeout or get_settings().http_timeout_seconds

    async def _get_json(self, client: httpx.AsyncClient, url: str) -> Any:
        for attempt in range(4):
            response = await client.get(url)
            if response.status_code == 429 or response.status_code >= 500:
                wait = 2**attempt
                logger.warning("%s returned %s, retrying in %ss", url, response.status_code, wait)
                await asyncio.sleep(wait)
                continue
            response.raise_for_status()
            return response.json()
        response.raise_for_status()
        return response.json()

    async def fetch_multiviewer_circuit(self, circuit_key: int, year: int) -> dict[str, Any] | None:
        """Most recent published layout for the circuit at or before `year`, or None."""
        url = f"{MULTIVIEWER_BASE_URL}/circuits/{circuit_key}/{year}"
        async with httpx.AsyncClient(timeout=self.timeout, headers={"User-Agent": "apex-atlas"}) as client:
            response = await client.get(url)
            if response.status_code == 404:
                return None
            response.raise_for_status()
            return response.json()

    async def fetch_bacinger_outlines(self) -> dict[str, dict[str, Any]]:
        """GeoJSON features keyed by their id (e.g. 'bh-2002')."""
        async with httpx.AsyncClient(timeout=self.timeout, headers={"User-Agent": "apex-atlas"}) as client:
            data = await self._get_json(client, BACINGER_GEOJSON_URL)
        return {f["properties"]["id"]: f for f in data.get("features", [])}
