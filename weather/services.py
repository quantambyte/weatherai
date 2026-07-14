"""External service clients.

All outbound HTTP lives here so the views stay thin and the WeatherAI API key
is confined to the server. The browser never sees the key — it only ever talks
to this Django app.
"""
import requests
from django.conf import settings

# Reuse a session for connection pooling.
_session = requests.Session()

REQUEST_TIMEOUT = 15  # seconds


class ServiceError(Exception):
    """Raised when an upstream service fails. Carries an HTTP-ish status."""

    def __init__(self, message, status=502):
        super().__init__(message)
        self.message = message
        self.status = status


def fetch_weather(lat, lon, days=7, ai=False, units="metric"):
    """Call the WeatherAI API and return the parsed JSON payload."""
    if not settings.WEATHERAI_API_KEY:
        raise ServiceError(
            "Server is missing WEATHERAI_API_KEY. Set it in the environment.",
            status=500,
        )

    url = f"{settings.WEATHERAI_BASE_URL.rstrip('/')}/v1/weather"
    params = {
        "lat": lat,
        "lon": lon,
        "days": days,
        "units": units,
    }
    if ai:
        params["ai"] = "true"

    headers = {"Authorization": f"Bearer {settings.WEATHERAI_API_KEY}"}

    try:
        resp = _session.get(url, params=params, headers=headers, timeout=REQUEST_TIMEOUT)
    except requests.RequestException as exc:
        raise ServiceError(f"Could not reach WeatherAI: {exc}") from exc

    if resp.status_code == 401:
        raise ServiceError("WeatherAI rejected the API key (401).", status=502)
    if resp.status_code == 429:
        raise ServiceError("WeatherAI quota exceeded (429). Try again later.", status=429)
    if not resp.ok:
        raise ServiceError(
            f"WeatherAI returned {resp.status_code}.", status=502
        )

    # Surface rate-limit info to the caller if present.
    payload = resp.json()
    payload["_rate"] = {
        "limit": resp.headers.get("X-RateLimit-Limit"),
        "remaining": resp.headers.get("X-RateLimit-Remaining"),
    }
    return payload


def geocode(query, count=5):
    """Resolve a place name to coordinates via Open-Meteo's free geocoder.

    Open-Meteo geocoding needs no API key, which keeps the project self
    contained while letting users search by city name instead of raw lat/lon.
    """
    url = "https://geocoding-api.open-meteo.com/v1/search"
    params = {"name": query, "count": count, "language": "en", "format": "json"}
    try:
        resp = _session.get(url, params=params, timeout=REQUEST_TIMEOUT)
        resp.raise_for_status()
    except requests.RequestException as exc:
        raise ServiceError(f"Geocoding failed: {exc}") from exc

    results = resp.json().get("results", []) or []
    return [
        {
            "name": r.get("name"),
            "country": r.get("country"),
            "admin1": r.get("admin1"),
            "lat": r.get("latitude"),
            "lon": r.get("longitude"),
            "timezone": r.get("timezone"),
        }
        for r in results
    ]
