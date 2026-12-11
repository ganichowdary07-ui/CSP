import { AlertTriangle, CloudSun, RefreshCw } from 'lucide-react'
import {
  Area,
  AreaChart,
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

const WINDOW_OPTIONS = [14, 30, 60]

export default function ClimatePanel({ climate, days, onChangeDays, error, loading, onRetry }) {
  if (loading && !climate) {
    return (
      <section className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-56 rounded bg-emerald-100" />
          <div className="h-72 rounded-xl bg-emerald-50" />
        </div>
      </section>
    )
  }

  if (error && !climate) {
    return (
      <section className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-red-900">NASA POWER Climate Data Unavailable</h2>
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

  if (!climate) return null

  const summary = climate.summary || {}
  const series = (climate.series || []).map((row) => ({
    ...row,
    shortDate: row.date ? row.date.slice(5) : '',
  }))

  return (
    <section
      aria-labelledby="climate-heading"
      className="space-y-6 rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
        <div>
          <h2 id="climate-heading" className="text-xl font-bold text-emerald-950">
            Agroclimate Monitoring Charts
          </h2>
          <p className="text-sm text-slate-600">
            Source: {climate.source} • Window: {summary.start_date} to {summary.end_date}
          </p>
        </div>

        <div
          role="group"
          aria-label="Climate monitoring window"
          className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50/70 p-1"
        >
          {WINDOW_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onChangeDays(opt)}
              aria-pressed={days === opt}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                days === opt
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              {opt}D
            </button>
          ))}
        </div>
      </div>

      {/* Agroclimatic Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <p className="text-xs font-medium text-emerald-900">Avg Temperature</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{summary.avg_temp_c ?? '—'}°C</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <p className="text-xs font-medium text-emerald-900">Cumulative Rainfall</p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {summary.total_precipitation_mm ?? '—'} mm
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <p className="text-xs font-medium text-emerald-900">Avg Solar Irradiance</p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {summary.avg_solar_kwh_m2 ?? '—'} kWh/m²
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <p className="text-xs font-medium text-emerald-900">Avg Relative Humidity</p>
          <p className="mt-1 text-lg font-bold text-slate-900">{summary.avg_humidity_pct ?? '—'}%</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
          <p className="text-xs font-medium text-emerald-900">Growing Degree Days</p>
          <p className="mt-1 text-lg font-bold text-emerald-800">
            {summary.growing_degree_days_base10 ?? '—'} GDD
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/20 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-950">
            <CloudSun className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Daily Temperature Range (°C) &amp; Rainfall (mm)
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis yAxisId="temp" tick={{ fontSize: 11, fill: '#15803d' }} unit="°C" />
                <YAxis yAxisId="rain" orientation="right" tick={{ fontSize: 11, fill: '#0284c7' }} unit="mm" />
                <Tooltip />
                <Legend />
                <Bar
                  yAxisId="rain"
                  dataKey="precipitation_mm"
                  name="Precipitation (mm)"
                  fill="#6ee7b7"
                  radius={[3, 3, 0, 0]}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="t2m_max_c"
                  name="Max Temp (°C)"
                  stroke="#dc2626"
                  strokeWidth={1.75}
                  dot={false}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="t2m_c"
                  name="Mean Temp (°C)"
                  stroke="#15803d"
                  strokeWidth={2.25}
                  dot={false}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="t2m_min_c"
                  name="Min Temp (°C)"
                  stroke="#0284c7"
                  strokeWidth={1.75}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/20 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-950">
            <CloudSun className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Solar Irradiance (kWh/m²) &amp; Relative Humidity (%)
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis yAxisId="solar" tick={{ fontSize: 11, fill: '#d97706' }} />
                <YAxis yAxisId="rh" orientation="right" tick={{ fontSize: 11, fill: '#15803d' }} unit="%" domain={[0, 100]} />
                <Tooltip />
                <Legend />
                <Area
                  yAxisId="solar"
                  type="monotone"
                  dataKey="solar_kwh_m2"
                  name="Solar Radiation (kWh/m²)"
                  stroke="#d97706"
                  fill="#fde68a"
                  fillOpacity={0.55}
                />
                <Area
                  yAxisId="rh"
                  type="monotone"
                  dataKey="humidity_pct"
                  name="Relative Humidity (%)"
                  stroke="#15803d"
                  fill="#bbf7d0"
                  fillOpacity={0.45}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  )
}

