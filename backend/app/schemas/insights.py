"""Response models for the composed views: tracks, overview, calendar, progression, drivers."""
import datetime as dt
from typing import Literal

from pydantic import BaseModel


# ------------------------------------------------------------------ common --

class DriverRef(BaseModel):
    driver_ref: str
    code: str | None = None
    forename: str
    surname: str
    permanent_number: int | None = None
    nationality: str | None = None


class TeamRef(BaseModel):
    constructor_ref: str
    name: str


class PodiumEntry(BaseModel):
    position: int
    driver: DriverRef
    team: TeamRef
    time_text: str | None = None
    points: float


# ------------------------------------------------------------------ tracks --

class TrackCorner(BaseModel):
    number: int
    letter: str | None = None
    x: float
    y: float
    lx: float
    ly: float
    distance_m: int
    turn: Literal["left", "right"]
    angle_deg: int
    kind: Literal["hairpin", "tight", "medium", "fast", "kink"]
    gap_to_next_m: int


class TrackStart(BaseModel):
    x: float
    y: float
    heading: float


class LongestRun(BaseModel):
    length_m: int
    from_corner: str
    to_corner: str


class TrackSummary(BaseModel):
    circuit_ref: str
    name: str
    locality: str | None = None
    country: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    seasons: list[int]
    first_grand_prix: int | None = None
    official_length_m: int | None = None
    traced_length_m: int | None = None
    corner_count: int
    direction: Literal["clockwise", "anticlockwise"] | None = None
    width: int | None = None
    height: int | None = None
    path: str | None = None
    source: str | None = None


class TrackRace(BaseModel):
    race_id: int
    season_year: int
    round: int
    name: str
    date: dt.date
    winner: PodiumEntry | None = None
    fastest_lap_time: str | None = None
    fastest_lap_driver: DriverRef | None = None


class TrackRecord(BaseModel):
    """A record set in the seasons synced into the database."""

    label: str
    value: str
    driver: DriverRef | None = None
    team: TeamRef | None = None
    season_year: int | None = None


class TrackDetail(TrackSummary):
    start: TrackStart | None = None
    corners: list[TrackCorner]
    longest_run: LongestRun | None = None
    layout_year: int | None = None
    attribution: list[str]
    database: Literal["up", "down"]
    races: list[TrackRace]
    records: list[TrackRecord]


# ----------------------------------------------------------------- calendar --

class CalendarRace(BaseModel):
    race_id: int
    season_year: int
    round: int
    name: str
    date: dt.date
    time: dt.time | None = None
    circuit_ref: str
    circuit_name: str
    locality: str | None = None
    country: str | None = None
    status: Literal["completed", "next", "upcoming"]
    has_sprint: bool
    podium: list[PodiumEntry]


# ----------------------------------------------------------------- overview --

class StandingRow(BaseModel):
    position: int
    points: float
    wins: int
    driver: DriverRef | None = None
    team: TeamRef


class Overview(BaseModel):
    season_year: int
    total_races: int
    completed_races: int
    next_race: CalendarRace | None = None
    last_race: CalendarRace | None = None
    drivers: list[StandingRow]
    constructors: list[StandingRow]


# -------------------------------------------------------------- progression --

class ProgressionRound(BaseModel):
    round: int
    name: str
    circuit_ref: str
    has_sprint: bool


class ProgressionSeries(BaseModel):
    key: str
    label: str
    code: str | None = None
    team: TeamRef
    points: list[float]


class Progression(BaseModel):
    season_year: int
    rounds: list[ProgressionRound]
    drivers: list[ProgressionSeries]
    constructors: list[ProgressionSeries]


# ------------------------------------------------------------------ drivers --

class SeasonDriver(BaseModel):
    driver: DriverRef
    team: TeamRef
    position: int | None = None
    points: float
    wins: int
    podiums: int
    starts: int
    best_finish: int | None = None
    dnfs: int


class DriverSeasonLine(BaseModel):
    season_year: int
    team: TeamRef
    position: int | None = None
    points: float
    wins: int
    podiums: int
    starts: int


class DriverRaceLine(BaseModel):
    round: int
    race_name: str
    circuit_ref: str
    date: dt.date
    grid: int | None = None
    position: int | None = None
    position_text: str | None = None
    points: float
    sprint_points: float
    status: str | None = None
    team: TeamRef


class DriverProfile(BaseModel):
    driver: DriverRef
    date_of_birth: dt.date | None = None
    url: str | None = None
    seasons: list[DriverSeasonLine]
    totals: dict[str, float | int]
    season_year: int | None = None
    races: list[DriverRaceLine]
