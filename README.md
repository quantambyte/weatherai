# WeatherAI Dashboard

A clean weather dashboard built with **Django** that consumes the
[WeatherAI API](https://weather-ai.co/docs). Search any city and get current
conditions, a 7-day forecast, and an hourly temperature chart.

> **Design note:** the WeatherAI API key lives **only on the server**. The
> browser talks exclusively to this app's own `/api` endpoints, which proxy the
> upstream request and attach the key. The key is never shipped to the client.

## Features

- 🔍 **City search** with autocomplete (Open-Meteo geocoding — no key required)
- 📍 **"Use my location"** via the browser Geolocation API
- 🌡️ **Current conditions** — temperature, wind speed & direction, condition
- 📅 **7-day forecast** cards with highs/lows and precipitation
- 📈 **Hourly temperature chart** (Chart.js)
- 🌗 **°C / °F** toggle
- 🔒 API key kept server-side; WMO weather codes decoded to labels + icons
- 🚦 Graceful handling of upstream errors (401 / 429 / timeouts) and rate-limit display

## Tech stack

| Layer      | Choice                                             |
|------------|----------------------------------------------------|
| Backend    | Django 5, gunicorn, WhiteNoise (static serving)    |
| HTTP       | `requests` (pooled session, timeouts)              |
| Frontend   | Vanilla JS + Chart.js (no build step)              |
| Deployment | Render (`render.yaml` blueprint included)          |

No database is used — the app is a stateless proxy + dashboard.

## Architecture

```
Browser ──► Django (/api/geocode, /api/weather) ──► WeatherAI API  (key attached here)
                                              └───► Open-Meteo geocoding (no key)
```

- `weather/services.py` — outbound HTTP clients + error handling
- `weather/views.py` — thin JSON endpoints + payload shaping
- `weather/weathercodes.py` — WMO code → label/icon mapping
- `weather/templates/` + `weather/static/` — the dashboard UI

## Getting started (local)

Requires Python 3.11+.

```bash
# 1. Clone and enter the project
git clone <your-repo-url> weatherai-dashboard
cd weatherai-dashboard

# 2. Create a virtual environment
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment
cp .env.example .env        # Windows: copy .env.example .env
# then edit .env and set WEATHERAI_API_KEY

# 5. Run
python manage.py runserver
```

Open http://127.0.0.1:8000 and search for a city.

## Environment variables

| Variable              | Required | Description                                        |
|-----------------------|----------|----------------------------------------------------|
| `WEATHERAI_API_KEY`   | ✅       | Your WeatherAI key (`wai_live_…`)                  |
| `WEATHERAI_BASE_URL`  |          | Defaults to `https://api.weather-ai.co`            |
| `DJANGO_SECRET_KEY`   | prod     | Django secret; generate a strong one in production |
| `DJANGO_DEBUG`        |          | `True` locally, `False` in production              |
| `ALLOWED_HOSTS`       | prod     | Comma-separated hostnames                          |

## Deployment (Render)

1. Push this repo to GitHub.
2. On [Render](https://render.com): **New +** → **Blueprint**, select the repo.
   Render reads `render.yaml`.
3. When prompted, set **`WEATHERAI_API_KEY`** (it is intentionally not committed).
4. Deploy. `build.sh` installs deps and runs `collectstatic`; gunicorn serves the app.

`DJANGO_DEBUG=False`, a generated `DJANGO_SECRET_KEY`, and the Render hostname
are wired up automatically by the blueprint.

## API endpoints (this app)

| Method | Path            | Purpose                                        |
|--------|-----------------|------------------------------------------------|
| GET    | `/`             | Dashboard UI                                   |
| GET    | `/api/geocode?q=` | City search → list of `{name, lat, lon, …}`  |
| GET    | `/api/weather?lat=&lon=&days=&units=&ai=` | Proxied WeatherAI weather |

## License

MIT — see below. Provided as an assignment submission.
