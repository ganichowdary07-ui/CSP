import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, History, Leaf, Sparkles, Sprout } from 'lucide-react'
import { apiGet, apiPost } from '../api/client'

export default function CropRecommendationsPanel({ activeLocation, weather, soil, climate }) {
  const [farmSizeHa, setFarmSizeHa] = useState('')
  const [waterSource, setWaterSource] = useState('mixed')
  const [farmingGoal, setFarmingGoal] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])

  useEffect(() => {
    let cancelled = false
    async function loadHistory() {
      try {
        const data = await apiGet(
          `/api/recommendations/history?lat=${activeLocation.latitude}&lon=${activeLocation.longitude}`
        )
        if (!cancelled) {
          setHistory(data.history || [])
        }
      } catch {
        // Ignore history load errors if backend/MongoDB isn't ready
      }
    }
    loadHistory()
    return () => {
      cancelled = true
    }
  }, [activeLocation.latitude, activeLocation.longitude])

  async function handleGenerate(e) {
    e.preventDefault()
    setError('')
    let parsedSize = null
    if (farmSizeHa.trim()) {
      parsedSize = Number(farmSizeHa)
      if (!Number.isFinite(parsedSize) || parsedSize <= 0) {
        setError('Farm size must be a positive number in hectares.')
        return
      }
    }

    setLoading(true)
    try {
      const data = await apiPost('/api/recommendations', {
        latitude: activeLocation.latitude,
        longitude: activeLocation.longitude,
        location_name: activeLocation.label,
        farm_size_ha: parsedSize,
        water_source: waterSource,
        farming_goal: farmingGoal.trim() || null,
        weather_summary: weather || null,
        soil_summary: soil || null,
        climate_summary: climate || null,
      })
      setResult(data.recommendation)
      if (data.persisted) {
        const refreshed = await apiGet(
          `/api/recommendations/history?lat=${activeLocation.latitude}&lon=${activeLocation.longitude}`
        )
        setHistory(refreshed.history || [])
      }
    } catch (err) {
      setError(err.message || 'Failed to generate crop recommendations.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      aria-labelledby="crop-ai-heading"
      className="space-y-6 rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
        <div>
          <h2 id="crop-ai-heading" className="text-xl font-bold text-emerald-950">
            AI Crop Recommendations
          </h2>
          <p className="text-sm text-slate-600">
            Powered by Gemini API using live Open-Meteo, SoilGrids, and NASA POWER telemetry for{' '}
            <strong className="text-emerald-900">{activeLocation.label}</strong>
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
          <Sparkles className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          Gemini Agronomy Engine
        </span>
      </div>

      {/* Parameters Form */}
      <form
        onSubmit={handleGenerate}
        className="grid grid-cols-1 gap-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 md:grid-cols-4 md:items-end"
      >
        <div>
          <label htmlFor="rec-farm-size" className="mb-1.5 block text-sm font-medium text-slate-800">
            Farm Size (Hectares)
          </label>
          <input
            id="rec-farm-size"
            name="farm_size_ha"
            type="number"
            min="0.1"
            step="0.1"
            value={farmSizeHa}
            onChange={(e) => setFarmSizeHa(e.target.value)}
            placeholder="e.g., 5"
            className="min-h-12 w-full rounded-xl border border-emerald-200 bg-white px-3.5 text-base text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="rec-water-source" className="mb-1.5 block text-sm font-medium text-slate-800">
            Water &amp; Irrigation
          </label>
          <select
            id="rec-water-source"
            name="water_source"
            value={waterSource}
            onChange={(e) => setWaterSource(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-emerald-200 bg-white px-3.5 text-base text-slate-900"
          >
            <option value="mixed">Mixed (Rain + Supplemental)</option>
            <option value="rainfed">Rainfed Only</option>
            <option value="irrigated">Full Canal / Borewell Irrigation</option>
            <option value="drip">Precision Drip Irrigation</option>
          </select>
        </div>

        <div>
          <label htmlFor="rec-goal" className="mb-1.5 block text-sm font-medium text-slate-800">
            Farming Goal (Optional)
          </label>
          <input
            id="rec-goal"
            name="farming_goal"
            type="text"
            value={farmingGoal}
            onChange={(e) => setFarmingGoal(e.target.value)}
            placeholder="e.g., High-value vegetables, drought tolerant"
            className="min-h-12 w-full rounded-xl border border-emerald-200 bg-white px-3.5 text-base text-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
        >
          <Sprout className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Analyzing Farm Data...' : 'Generate Recommendations'}
        </button>
      </form>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to generate recommendations</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <article className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <h3 className="text-xs font-semibold tracking-wide text-emerald-900 uppercase">
                Agronomic Summary
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800">{result.agronomic_summary}</p>
            </article>
            <article className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <h3 className="text-xs font-semibold tracking-wide text-emerald-900 uppercase">
                Soil Health Assessment
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800">{result.soil_health_assessment}</p>
            </article>
            <article className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <h3 className="text-xs font-semibold tracking-wide text-emerald-900 uppercase">
                Irrigation Strategy
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800">{result.irrigation_strategy}</p>
            </article>
          </div>

          {result.risk_alerts?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                <AlertCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                Risk Alerts &amp; Field Precautions
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900">
                {result.risk_alerts.map((alert, idx) => (
                  <li key={idx}>{alert}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(result.recommended_crops || []).map((crop) => (
              <article
                key={crop.crop_name}
                className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                        <Leaf className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-emerald-950">{crop.crop_name}</h3>
                        <p className="text-xs font-medium text-emerald-800">
                          Planting: {crop.planting_window}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {crop.suitability_score}/100
                    </span>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${Math.min(100, Math.max(0, crop.suitability_score))}%` }}
                    />
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-700">{crop.rationale}</p>
                </div>

                <dl className="mt-4 space-y-1.5 border-t border-emerald-100 pt-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="font-semibold text-slate-600">Water Need:</dt>
                    <dd className="text-right text-slate-800">{crop.water_requirement}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="font-semibold text-slate-600">Yield Outlook:</dt>
                    <dd className="text-right text-slate-800">{crop.expected_yield_note}</dd>
                  </div>
                  <div className="pt-1">
                    <dt className="font-semibold text-slate-600">Soil Amendment Advice:</dt>
                    <dd className="mt-0.5 text-slate-800">{crop.soil_amendment_advice}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Saved Recommendation History from MongoDB */}
      {history.length > 0 && (
        <div className="border-t border-emerald-100 pt-4">
          <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-900 uppercase">
            <History className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Previous Saved Reports for This Region
          </h3>
          <div className="flex flex-wrap gap-2">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setResult(item.recommendation)}
                className="min-h-10 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-left text-xs font-medium text-emerald-950 hover:bg-emerald-100"
              >
                {item.location_name} • {item.water_source} •{' '}
                {item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

