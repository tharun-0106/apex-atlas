"""Geometry used to turn lap traces into maps and corner facts."""
import math

from app.services.track_layouts import (
    _rdp_closed,
    _resample_closed,
    _signed_area,
    layout_from_multiviewer,
    load_track_layouts,
)


def _rect_trace(clockwise: bool) -> dict:
    """A 400 m x 200 m rectangle in decimetres with a corner at each vertex."""
    pts = [(0, 0), (4000, 0), (4000, 2000), (0, 2000)]
    if clockwise:
        pts = [pts[0], pts[3], pts[2], pts[1]]
    xs, ys = [], []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        for i in range(40):
            xs.append(x0 + (x1 - x0) * i / 40)
            ys.append(y0 + (y1 - y0) * i / 40)
    corners = [
        {"number": n + 1, "angle": 0, "length": 0, "trackPosition": {"x": x, "y": y}}
        for n, (x, y) in enumerate(pts[1:] + pts[:1])
    ]
    return {"x": xs, "y": ys, "rotation": 0, "corners": corners}


def test_resample_is_uniform_and_closed():
    square = [(0.0, 0.0), (100.0, 0.0), (100.0, 100.0), (0.0, 100.0)]
    pts = _resample_closed(square, 10.0)
    assert len(pts) == 40
    gaps = [math.dist(a, b) for a, b in zip(pts, pts[1:] + pts[:1])]
    assert max(gaps) - min(gaps) < 1e-6


def test_rdp_keeps_a_rings_corners():
    square = _resample_closed([(0.0, 0.0), (100.0, 0.0), (100.0, 100.0), (0.0, 100.0)], 5.0)
    simplified = _rdp_closed(square, 0.5)
    assert sorted(simplified) == sorted([(0.0, 0.0), (100.0, 0.0), (100.0, 100.0), (0.0, 100.0)])


def test_direction_and_corner_analysis():
    anti = layout_from_multiviewer(_rect_trace(clockwise=False))
    clock = layout_from_multiviewer(_rect_trace(clockwise=True))
    assert anti["direction"] == "anticlockwise" and clock["direction"] == "clockwise"
    assert {c["turn"] for c in anti["corners"]} == {"left"}
    assert {c["turn"] for c in clock["corners"]} == {"right"}
    assert all(85 <= c["angle_deg"] <= 95 and c["kind"] == "tight" for c in anti["corners"])
    assert anti["traced_length_m"] == 1200
    assert anti["longest_run"]["length_m"] == 400
    assert anti["path"].startswith("M") and anti["path"].endswith("Z")
    assert _signed_area([(0, 0), (1, 0), (0, 1)]) > 0


def test_committed_layouts_cover_known_circuits():
    circuits = load_track_layouts()["circuits"]
    assert len(circuits) >= 30
    monaco = circuits["monaco"]["layout"]
    assert monaco["direction"] == "clockwise" and len(monaco["corners"]) == 19
    hairpin = next(c for c in monaco["corners"] if c["number"] == 6)
    assert hairpin["kind"] == "hairpin" and hairpin["turn"] == "right"
