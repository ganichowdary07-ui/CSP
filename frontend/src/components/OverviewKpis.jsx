import { Droplets, FlaskConical, Sun, Thermometer } from 'lucide-react'

function formatVal(val, suffix = '') {
  if (val === null || val === undefined) return '—'
  return `${val}${suffix}`
}

export default function OverviewKpis({ weather, soil, climate, loading }) {
  const current = weather?.current
  const todayForecast = weather?.daily_7d?.[0]
  const surface = soil?.surface_0_5cm
  const climateSummary = climate?.summary

  const cards = [
    {
      label: 'Current Weather',
      value: loading ? 'Loading...' : formatVal(current?.temperature_c, '°C'),
      subtext: loading
        ? 'Fetching Open-Meteo...'
        : `${current?.condition || '—'} • Humidity ${formatVal(current?.relative_humidity_pct, '%')}`,
      icon: Thermometer,
      badge: 'Open-Meteo',
    },
    {
      label: 'Surface Soil Moisture',
      value: loading
        ? 'Loading...'
        : current?.soil_moisture_0_1cm !== null && current?.soil_moisture_0_1cm !== undefined
          ? `${(current.soil_moisture_0_1cm * 100).toFixed(1)}%`
          : '—',
      subtext: loading
        ? 'Calculating ET₀...'
        : `Today ET₀: ${formatVal(todayForecast?.et0_mm, ' mm')} • Rain ${formatVal(current?.precipitation_mm, ' mm')}`,
      icon: Droplets,
      badge: 'Moisture & ET₀',
    },
    {
      label: 'Soil pH & Texture (0–5cm)',
      value: loading
        ? 'Loading...'
        : soil?.available === false
          ? 'Unmapped'
          : formatVal(surface?.phh2o, ' pH'),
      subtext: loading
        ? 'Fetching SoilGrids...'
        : soil?.available === false
          ? 'Try nearby farmland'
          : `${soil?.texture_class || 'Texture N/A'} • SOC ${formatVal(surface?.soc, ' g/kg')}`,
      icon: FlaskConical,
      badge: 'SoilGrids',
    },
    {
      label: `${climateSummary?.days_count || 30}-Day Solar & Rain`,
      value: loading ? 'Loading...' : formatVal(climateSummary?.avg_solar_kwh_m2, ' kWh/m²'),
      subtext: loading
        ? 'Fetching NASA POWER...'
        : `Total Rain: ${formatVal(climateSummary?.total_precipitation_mm, ' mm')} • GDD ${formatVal(climateSummary?.growing_degree_days_base10, '')}`,
      icon: Sun,
      badge: 'NASA POWER',
    },
  ]

  return (
    <section aria-label="Farm telemetry overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <article
            key={card.label}
            className="flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-300"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-emerald-800 uppercase">{card.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
              </div>
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-emerald-50 pt-2.5">
              <p className="truncate text-xs text-slate-600">{card.subtext}</p>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                {card.badge}
              </span>
            </div>
          </article>
        )
      })}
    </section>
  )
}

