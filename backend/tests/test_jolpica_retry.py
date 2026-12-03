"""A network blip must be retried, and a lasting outage must still fail."""
import asyncio

import httpx
import pytest

from app.integrations import jolpica


def _run(failures: int, monkeypatch) -> tuple[dict, int]:
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if calls <= failures:
            raise httpx.ConnectTimeout("timed out", request=request)
        return httpx.Response(200, json={"ok": True})

    async def no_sleep(_seconds: float) -> None:
        return None

    monkeypatch.setattr(jolpica.asyncio, "sleep", no_sleep)

    async def go() -> dict:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await jolpica.JolpicaClient()._get_page(client, "2018/results.json")

    return asyncio.run(go()), calls


def test_connect_timeouts_are_retried(monkeypatch):
    data, calls = _run(2, monkeypatch)
    assert data == {"ok": True} and calls == 3


def test_lasting_outage_still_raises(monkeypatch):
    with pytest.raises(httpx.ConnectTimeout):
        _run(jolpica.MAX_RETRIES, monkeypatch)
