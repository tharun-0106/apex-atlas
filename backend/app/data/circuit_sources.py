"""Where each circuit's geometry comes from.

Keys are Jolpica circuit ids. `multiviewer` is the F1 live-timing circuit key
(OpenF1 meetings expose it as `circuit_key`); `bacinger` is the feature id in
bacinger/f1-circuits. This is identifier mapping only: every coordinate,
corner and length is fetched from those sources by `app.cli build-layouts`.
"""

CIRCUIT_SOURCES: dict[str, dict[str, int | str | None]] = {
    "albert_park": {"multiviewer": 10, "bacinger": "au-1953"},
    "americas": {"multiviewer": 9, "bacinger": "us-2012"},
    "bahrain": {"multiviewer": 63, "bacinger": "bh-2002"},
    "baku": {"multiviewer": 144, "bacinger": "az-2016"},
    "catalunya": {"multiviewer": 15, "bacinger": "es-1991"},
    "hockenheimring": {"multiviewer": 34, "bacinger": "de-1932"},
    "hungaroring": {"multiviewer": 4, "bacinger": "hu-1986"},
    "imola": {"multiviewer": 6, "bacinger": "it-1953"},
    "interlagos": {"multiviewer": 14, "bacinger": "br-1940"},
    "istanbul": {"multiviewer": 59, "bacinger": "tr-2005"},
    "jeddah": {"multiviewer": 149, "bacinger": "sa-2021"},
    "losail": {"multiviewer": 150, "bacinger": "qa-2004"},
    "madring": {"multiviewer": 153, "bacinger": "es-2026"},
    "marina_bay": {"multiviewer": 61, "bacinger": "sg-2008"},
    "miami": {"multiviewer": 151, "bacinger": "us-2022"},
    "monaco": {"multiviewer": 22, "bacinger": "mc-1929"},
    "monza": {"multiviewer": 39, "bacinger": "it-1922"},
    "mugello": {"multiviewer": 146, "bacinger": "it-1914"},
    "nurburgring": {"multiviewer": 72, "bacinger": "de-1927"},
    "portimao": {"multiviewer": 147, "bacinger": "pt-2008"},
    "red_bull_ring": {"multiviewer": 19, "bacinger": "at-1969"},
    "ricard": {"multiviewer": 28, "bacinger": "fr-1969"},
    "rodriguez": {"multiviewer": 65, "bacinger": "mx-1962"},
    "sepang": {"multiviewer": 12, "bacinger": "my-1999"},
    "shanghai": {"multiviewer": 49, "bacinger": "cn-2004"},
    "silverstone": {"multiviewer": 2, "bacinger": "gb-1948"},
    "sochi": {"multiviewer": 79, "bacinger": "ru-2014"},
    "spa": {"multiviewer": 7, "bacinger": "be-1925"},
    "suzuka": {"multiviewer": 46, "bacinger": "jp-1962"},
    "vegas": {"multiviewer": 152, "bacinger": "us-2023"},
    "villeneuve": {"multiviewer": 23, "bacinger": "ca-1978"},
    "yas_marina": {"multiviewer": 70, "bacinger": "ae-2009"},
    "zandvoort": {"multiviewer": 55, "bacinger": "nl-1948"},
}
