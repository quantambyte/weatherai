/* WeatherAI Dashboard — front-end logic.
 * Talks only to this Django app's /api endpoints; the WeatherAI key never
 * reaches the browser. */
(function () {
  "use strict";

  const form = document.getElementById("search-form");
  const input = document.getElementById("search-input");
  const suggestions = document.getElementById("suggestions");
  const statusEl = document.getElementById("status");
  const dashboard = document.getElementById("dashboard");
  const locateBtn = document.getElementById("locate");

  let chart = null;
  let debounce = null;
  let activeIndex = -1;
  let currentResults = [];

  function unitsValue() {
    const checked = document.querySelector('input[name="units"]:checked');
    return checked ? checked.value : "metric";
  }

  function setStatus(html, isError) {
    statusEl.hidden = false;
    statusEl.innerHTML = html;
    statusEl.classList.toggle("error", !!isError);
  }

  async function getJSON(url) {
    const resp = await fetch(url, { headers: { Accept: "application/json" } });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `Request failed (${resp.status})`);
    return data;
  }

  // --- Geocode autocomplete ------------------------------------------------
  function hideSuggestions() {
    suggestions.hidden = true;
    suggestions.innerHTML = "";
    activeIndex = -1;
  }

  function renderSuggestions(results) {
    currentResults = results;
    if (!results.length) {
      hideSuggestions();
      return;
    }
    suggestions.innerHTML = results
      .map((r, i) => {
        const region = [r.admin1, r.country].filter(Boolean).join(", ");
        return `<li data-i="${i}" role="option">
                  ${escapeHtml(r.name)}
                  <span class="muted">${escapeHtml(region)}</span>
                </li>`;
      })
      .join("");
    suggestions.hidden = false;
  }

  suggestions.addEventListener("click", (e) => {
    const li = e.target.closest("li");
    if (!li) return;
    chooseResult(currentResults[Number(li.dataset.i)]);
  });

  input.addEventListener("input", () => {
    const q = input.value.trim();
    clearTimeout(debounce);
    if (q.length < 2) {
      hideSuggestions();
      return;
    }
    debounce = setTimeout(async () => {
      try {
        const data = await getJSON(`api/geocode?q=${encodeURIComponent(q)}`);
        renderSuggestions(data.results || []);
      } catch (_) {
        hideSuggestions();
      }
    }, 250);
  });

  input.addEventListener("keydown", (e) => {
    const items = Array.from(suggestions.querySelectorAll("li"));
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % items.length;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + items.length) % items.length;
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      chooseResult(currentResults[activeIndex]);
      return;
    } else {
      return;
    }
    items.forEach((el, i) => el.classList.toggle("active", i === activeIndex));
  });

  document.addEventListener("click", (e) => {
    if (!form.contains(e.target)) hideSuggestions();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    hideSuggestions();
    try {
      setStatus("Searching…");
      const data = await getJSON(`api/geocode?q=${encodeURIComponent(q)}`);
      if (!data.results || !data.results.length) {
        setStatus(`No places found for “${escapeHtml(q)}”.`, true);
        return;
      }
      chooseResult(data.results[0]);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  function chooseResult(place) {
    if (!place) return;
    hideSuggestions();
    const label = [place.name, place.admin1, place.country].filter(Boolean).join(", ");
    input.value = place.name;
    loadWeather(place.lat, place.lon, label);
  }

  // --- Weather -------------------------------------------------------------
  async function loadWeather(lat, lon, label) {
    setStatus("Loading weather…");
    dashboard.hidden = true;
    try {
      const url =
        `api/weather?lat=${lat}&lon=${lon}&days=7&ai=true&units=${unitsValue()}`;
      const data = await getJSON(url);
      render(data, label || `${lat.toFixed?.(2) ?? lat}, ${lon.toFixed?.(2) ?? lon}`);
      statusEl.hidden = true;
    } catch (err) {
      setStatus(err.message, true);
    }
  }

  function render(data, label) {
    const t = data.units.temp;
    const s = data.units.speed;
    const cur = data.current || {};
    const cond = cur.condition || {};

    document.getElementById("cur-icon").textContent = cond.icon || "";
    document.getElementById("cur-place").textContent = label;
    document.getElementById("cur-temp").textContent = fmt(cur.temperature, t);
    document.getElementById("cur-cond").textContent = cond.label || "";
    document.getElementById("cur-wind").textContent = fmt(cur.windspeed, " " + s);
    document.getElementById("cur-dir").textContent =
      cur.winddirection != null ? `${cur.winddirection}° ${compass(cur.winddirection)}` : "—";
    document.getElementById("cur-time").textContent = shortTime(cur.time);
    const rem = data.rate && data.rate.remaining;
    document.getElementById("cur-quota").textContent = rem != null ? rem : "—";

    const aiBox = document.getElementById("ai-summary");
    if (data.ai_summary) {
      document.getElementById("ai-text").textContent = data.ai_summary;
      aiBox.hidden = false;
    } else {
      aiBox.hidden = true;
    }

    renderDaily(data.daily || [], t);
    renderChart(data.hourly || [], t);
    dashboard.hidden = false;
  }

  function renderDaily(daily, t) {
    const grid = document.getElementById("daily");
    grid.innerHTML = daily
      .map((d) => {
        const c = d.condition || {};
        const precip = d.precipitation ? `<div class="precip">💧 ${d.precipitation} mm</div>` : "";
        return `<div class="day">
          <div class="dow">${dayOfWeek(d.date)}</div>
          <div class="date">${monthDay(d.date)}</div>
          <div class="icon">${c.icon || ""}</div>
          <div class="cond">${escapeHtml(c.label || "")}</div>
          <div class="temps"><span class="hi">${fmt(d.temp_max, t)}</span>
            &nbsp;<span class="lo">${fmt(d.temp_min, t)}</span></div>
          ${precip}
        </div>`;
      })
      .join("");
  }

  function renderChart(hourly, t) {
    const ctx = document.getElementById("hourly-chart");
    const next24 = hourly.slice(0, 24);
    const labels = next24.map((h) => (h.time || "").slice(11, 16));
    const temps = next24.map((h) => h.temp);

    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: `Temperature (${t})`,
            data: temps,
            borderColor: "#38bdf8",
            backgroundColor: "rgba(56,189,248,0.15)",
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#94a3b8" } } },
        scales: {
          x: { ticks: { color: "#94a3b8", maxTicksLimit: 12 }, grid: { color: "#33415533" } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "#33415533" } },
        },
      },
    });
  }

  // --- Geolocation ---------------------------------------------------------
  locateBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      setStatus("Geolocation isn't available in this browser.", true);
      return;
    }
    setStatus("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => loadWeather(pos.coords.latitude, pos.coords.longitude, "Your location"),
      () => setStatus("Couldn't get your location. Try searching instead.", true)
    );
  });

  document.querySelectorAll('input[name="units"]').forEach((el) =>
    el.addEventListener("change", () => {
      if (!dashboard.hidden) form.dispatchEvent(new Event("submit"));
    })
  );

  // --- Helpers -------------------------------------------------------------
  function fmt(v, suffix) {
    if (v == null || Number.isNaN(v)) return "—";
    return `${Math.round(v * 10) / 10}${suffix || ""}`;
  }
  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }
  function compass(deg) {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(deg / 45) % 8];
  }
  function parseDate(str) {
    // Treat API dates as local wall-clock; avoid TZ surprises.
    return new Date((str || "").length <= 10 ? `${str}T00:00` : str);
  }
  function dayOfWeek(str) {
    return parseDate(str).toLocaleDateString(undefined, { weekday: "short" });
  }
  function monthDay(str) {
    return parseDate(str).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  function shortTime(str) {
    if (!str) return "—";
    return parseDate(str).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
})();
