"""WMO weather interpretation codes.

The WeatherAI API returns numeric `weathercode` values following the WMO
standard. This module maps them to a human-readable label and an emoji icon
for both day and night so the UI can render meaningful conditions.
"""

# code -> (label, day icon, night icon)
_CODES = {
    0: ("Clear sky", "☀️", "\U0001F319"),
    1: ("Mainly clear", "\U0001F324️", "\U0001F319"),
    2: ("Partly cloudy", "⛅", "☁️"),
    3: ("Overcast", "☁️", "☁️"),
    45: ("Fog", "\U0001F32B️", "\U0001F32B️"),
    48: ("Depositing rime fog", "\U0001F32B️", "\U0001F32B️"),
    51: ("Light drizzle", "\U0001F326️", "\U0001F326️"),
    53: ("Moderate drizzle", "\U0001F326️", "\U0001F326️"),
    55: ("Dense drizzle", "\U0001F327️", "\U0001F327️"),
    56: ("Light freezing drizzle", "\U0001F328️", "\U0001F328️"),
    57: ("Dense freezing drizzle", "\U0001F328️", "\U0001F328️"),
    61: ("Slight rain", "\U0001F326️", "\U0001F326️"),
    63: ("Moderate rain", "\U0001F327️", "\U0001F327️"),
    65: ("Heavy rain", "\U0001F327️", "\U0001F327️"),
    66: ("Light freezing rain", "\U0001F328️", "\U0001F328️"),
    67: ("Heavy freezing rain", "\U0001F328️", "\U0001F328️"),
    71: ("Slight snowfall", "\U0001F328️", "\U0001F328️"),
    73: ("Moderate snowfall", "\U0001F328️", "\U0001F328️"),
    75: ("Heavy snowfall", "❄️", "❄️"),
    77: ("Snow grains", "❄️", "❄️"),
    80: ("Slight rain showers", "\U0001F326️", "\U0001F326️"),
    81: ("Moderate rain showers", "\U0001F327️", "\U0001F327️"),
    82: ("Violent rain showers", "⛈️", "⛈️"),
    85: ("Slight snow showers", "\U0001F328️", "\U0001F328️"),
    86: ("Heavy snow showers", "❄️", "❄️"),
    95: ("Thunderstorm", "⛈️", "⛈️"),
    96: ("Thunderstorm with slight hail", "⛈️", "⛈️"),
    99: ("Thunderstorm with heavy hail", "⛈️", "⛈️"),
}

_UNKNOWN = ("Unknown", "\U0001F321️", "\U0001F321️")


def describe(code, is_day=True):
    """Return {"code", "label", "icon"} for a WMO weather code."""
    label, day_icon, night_icon = _CODES.get(code, _UNKNOWN)
    return {
        "code": code,
        "label": label,
        "icon": day_icon if is_day else night_icon,
    }
