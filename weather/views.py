"""Views: one page and two thin JSON endpoints that proxy external services."""
from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.http import require_GET

from . import weathercodes
from .services import ServiceError, fetch_weather, geocode


@require_GET
def index(request):
    """Render the dashboard shell. Data is loaded client-side via the API."""
    return render(request, "weather/index.html")


@require_GET
def api_geocode(request):
    query = (request.GET.get("q") or "").strip()
    if not query:
        return JsonResponse({"error": "Missing 'q' parameter."}, status=400)
    try:
        results = geocode(query)
    except ServiceError as exc:
        return JsonResponse({"error": exc.message}, status=exc.status)
    return JsonResponse({"results": results})


@require_GET
def api_weather(request):
    lat = request.GET.get("lat")
    lon = request.GET.get("lon")
    if lat is None or lon is None:
        return JsonResponse({"error": "lat and lon are required."}, status=400)

    try:
        lat_f = float(lat)
        lon_f = float(lon)
    except ValueError:
        return JsonResponse({"error": "lat and lon must be numbers."}, status=400)

    days = _clamp_int(request.GET.get("days"), default=7, low=1, high=16)
    units = "imperial" if request.GET.get("units") == "imperial" else "metric"
    ai = request.GET.get("ai") == "true"

    try:
        data = fetch_weather(lat_f, lon_f, days=days, ai=ai, units=units)
    except ServiceError as exc:
        return JsonResponse({"error": exc.message}, status=exc.status)

    return JsonResponse(_shape(data, units))


def _clamp_int(raw, default, low, high):
    try:
        value = int(raw)
    except (TypeError, ValueError):
        return default
    return max(low, min(high, value))


def _shape(data, units):
    """Enrich the raw WeatherAI payload with decoded weather codes + units."""
    temp_unit = "°C" if units == "metric" else "°F"
    speed_unit = "km/h" if units == "metric" else "mph"

    current = data.get("current") or {}
    is_day = bool(current.get("is_day", 1))
    current_desc = weathercodes.describe(current.get("weathercode"), is_day=is_day)

    daily = []
    for day in data.get("daily") or []:
        daily.append({**day, "condition": weathercodes.describe(day.get("weathercode"))})

    hourly = []
    for hour in data.get("hourly") or []:
        hourly.append({**hour, "condition": weathercodes.describe(hour.get("weathercode"))})

    return {
        "lat": data.get("lat"),
        "lon": data.get("lon"),
        "units": {"temp": temp_unit, "speed": speed_unit},
        "current": {**current, "condition": current_desc},
        "daily": daily,
        "hourly": hourly,
        "ai_summary": data.get("ai_summary"),
        "rate": data.get("_rate"),
    }
