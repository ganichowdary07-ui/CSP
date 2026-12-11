import {
  AlertTriangle,
  CloudRain,
  Droplets,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function WeatherPanel({ weather, error, loading, onRetry }) {
  if (loading && !weather) {
    return (
      <section className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-52 rounded bg-emerald-100" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-emerald-50" />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-emerald-50" />
        </div>
      </section>
    )
  }

  if (error && !weather) {
    return (
      <section className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-red-900">Weather Forecast Unavailable</h2>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-sm font-medium text-red-900 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      </section>
    )
  }

  if (!weather) return null

  const current = weather.current || {}
  const hourly = (weather.hourly_24h || []).map((item) => ({
    ...item,
    hourLabel: item.time ? item.time.slice(11, 16) : '',
  }))
  const daily = weather.daily_7d || []

  return (
    <section
      aria-labelledby="weather-heading"
      className="space-y-6 rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
        <div>
          <h2 id="weather-heading" className="text-xl font-bold text-emerald-950">
            Weather Monitoring &amp; 7-Day Forecast
          </h2>
          <p className="text-sm text-slate-600">
            Source: {weather.source} • Timezone: {weather.timezone || 'Auto'}
            {weather.elevation_m !== null && weather.elevation_m !== undefined
              ? ` • Elevation: ${weather.elevation_m} m`
              : ''}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
          <Sun className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          {current.condition || 'Live'}
        </span>
      </div>

      {/* Live field conditions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <Thermometer className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Air Temp
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">{current.temperature_c ?? '—'}°C</p>
          <p className="text-xs text-slate-600">Feels {current.apparent_temperature_c ?? '—'}°C</p>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <Droplets className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Humidity
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">{current.relative_humidity_pct ?? '—'}%</p>
          <p className="text-xs text-slate-600">Relative humidity</p>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <Wind className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Wind Speed
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">{current.wind_speed_kmh ?? '—'} km/h</p>
          <p className="text-xs text-slate-600">Dir {current.wind_direction_deg ?? '—'}°</p>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <CloudRain className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Precipitation
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">{current.precipitation_mm ?? '—'} mm</p>
          <p className="text-xs text-slate-600">Rain {current.rain_mm ?? '—'} mm</p>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <Thermometer className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Soil Temp (0cm)
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">{current.soil_temperature_0cm_c ?? '—'}°C</p>
          <p className="text-xs text-slate-600">Root zone surface</p>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <Droplets className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Soil Moisture
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {current.soil_moisture_0_1cm !== null && current.soil_moisture_0_1cm !== undefined
              ? `${(current.soil_moisture_0_1cm * 100).toFixed(1)}%`
              : '—'}
          </p>
          <p className="text-xs text-slate-600">0–1 cm volumetric</p>
        </div>
      </div>

      {/* 24-Hour Temperature & Rain Probability Chart */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-emerald-950">
          24-Hour Temperature &amp; Precipitation Probability
        </h3>
        <div className="h-64 w-full rounded-xl border border-emerald-100 bg-emerald-50/20 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={hourly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
              <XAxis dataKey="hourLabel" tick={{ fontSize: 12, fill: '#334155' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#15803d' }} unit="°C" />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#0284c7' }} unit="%" domain={[0, 100]} />
              <Tooltip />
              <Legend />
              <Bar
                yAxisId="right"
                dataKey="precipitation_probability_pct"
                name="Rain Probability (%)"
                fill="#86efac"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="temperature_c"
                name="Temperature (°C)"
                stroke="#15803d"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 7-Day Forecast Table */}
      <div className="overflow-x-auto rounded-xl border border-emerald-100">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="bg-emerald-50/60 px-4 py-2.5 text-left text-xs font-semibold tracking-wide text-emerald-900 uppercase">
            7-Day Agricultural Forecast (including FAO Reference Evapotranspiration ET₀)
          </caption>
          <thead className="border-b border-emerald-100 bg-emerald-50/40 text-xs font-semibold text-emerald-950">
            <tr>
              <th scope="col" className="px-4 py-3">Date</th>
              <th scope="col" className="px-4 py-3">Condition</th>
              <th scope="col" className="px-4 py-3">Temp (Min / Max)</th>
              <th scope="col" className="px-4 py-3">Rain Sum</th>
              <th scope="col" className="px-4 py-3">Rain Prob</th>
              <th scope="col" className="px-4 py-3">ET₀ (mm)</th>
              <th scope="col" className="px-4 py-3">Max Wind</th>
              <th scope="col" className="px-4 py-3">Max UV</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-100 bg-white">
            {daily.map((day) => (
              <tr key={day.date} className="hover:bg-emerald-50/30">
                <td className="px-4 py-3 font-medium text-slate-900">{day.date}</td>
                <td className="px-4 py-3 text-slate-700">{day.condition}</td>
                <td className="px-4 py-3 font-medium text-slate-800">
                  {day.temp_min_c ?? '—'}°C / {day.temp_max_c ?? '—'}°C
                </td>
                <td className="px-4 py-3 text-slate-700">{day.precipitation_sum_mm ?? '—'} mm</td>
                <td className="px-4 py-3 text-slate-700">{day.precipitation_probability_max_pct ?? '—'}%</td>
                <td className="px-4 py-3 font-medium text-emerald-800">{day.et0_mm ?? '—'} mm</td>
                <td className="px-4 py-3 text-slate-700">{day.wind_speed_max_kmh ?? '—'} km/h</td>
                <td className="px-4 py-3 text-slate-700">{day.uv_index_max ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

