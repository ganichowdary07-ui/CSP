import { useState } from 'react'
import { AlertTriangle, FlaskConical, Info, Layers, RefreshCw } from 'lucide-react'

const DEPTH_OPTIONS = ['0-5cm', '5-15cm', '15-30cm']

function evaluatePh(ph) {
  if (ph === null || ph === undefined) return { label: 'N/A', tone: 'bg-slate-100 text-slate-700' }
  if (ph < 5.5) return { label: 'Acidic (Consider Liming)', tone: 'bg-amber-100 text-amber-900' }
  if (ph <= 7.5) return { label: 'Optimal Range', tone: 'bg-emerald-100 text-emerald-900' }
  return { label: 'Alkaline (Consider Gypsum/Sulfur)', tone: 'bg-amber-100 text-amber-900' }
}

function evaluateSoc(soc) {
  if (soc === null || soc === undefined) return { label: 'N/A', tone: 'bg-slate-100 text-slate-700' }
  if (soc < 10) return { label: 'Low Organic Carbon', tone: 'bg-amber-100 text-amber-900' }
  if (soc < 25) return { label: 'Moderate Organic Carbon', tone: 'bg-emerald-100 text-emerald-900' }
  return { label: 'Rich Organic Matter', tone: 'bg-emerald-200 text-emerald-950' }
}

export default function SoilPanel({ soil, error, loading, onRetry }) {
  const [depth, setDepth] = useState('0-5cm')

  if (loading && !soil) {
    return (
      <section className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-48 rounded bg-emerald-100" />
          <div className="h-24 rounded-xl bg-emerald-50" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-emerald-50" />
            ))}
          </div>
        </div>
      </section>
    )
  }

  if (error && !soil) {
    return (
      <section className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-red-900">Soil Analysis Unavailable</h2>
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

  if (!soil) return null

  const depthData = soil.depths?.[depth] || {}
  const sand = depthData.sand
  const silt = depthData.silt
  const clay = depthData.clay
  const totalParticles = (sand || 0) + (silt || 0) + (clay || 0)
  const sandPct = totalParticles > 0 && sand !== null ? ((sand / totalParticles) * 100).toFixed(1) : null
  const siltPct = totalParticles > 0 && silt !== null ? ((silt / totalParticles) * 100).toFixed(1) : null
  const clayPct = totalParticles > 0 && clay !== null ? ((clay / totalParticles) * 100).toFixed(1) : null

  const phBadge = evaluatePh(depthData.phh2o)
  const socBadge = evaluateSoc(depthData.soc)

  const propertyCards = [
    {
      key: 'phh2o',
      title: 'Soil pH (H₂O)',
      value: depthData.phh2o ?? '—',
      unit: 'pH',
      badge: phBadge,
      hint: 'Target 6.0–7.2 for most crops',
    },
    {
      key: 'soc',
      title: 'Soil Organic Carbon',
      value: depthData.soc ?? '—',
      unit: 'g/kg',
      badge: socBadge,
      hint: 'Drives water retention & microbial health',
    },
    {
      key: 'nitrogen',
      title: 'Total Nitrogen',
      value: depthData.nitrogen ?? '—',
      unit: 'g/kg',
      hint: 'Essential for vegetative leaf growth',
    },
    {
      key: 'cec',
      title: 'Cation Exchange (CEC)',
      value: depthData.cec ?? '—',
      unit: 'cmol(c)/kg',
      hint: 'Nutrient holding capacity',
    },
    {
      key: 'bdod',
      title: 'Bulk Density',
      value: depthData.bdod ?? '—',
      unit: 'kg/dm³',
      hint: 'Lower values indicate looser root penetration',
    },
  ]

  return (
    <section
      aria-labelledby="soil-heading"
      className="space-y-6 rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
        <div>
          <h2 id="soil-heading" className="text-xl font-bold text-emerald-950">
            Soil Profile &amp; Nutrient Analysis
          </h2>
          <p className="text-sm text-slate-600">
            Source: {soil.source} • USDA Texture: <strong className="text-emerald-900">{soil.texture_class || 'Unavailable'}</strong>
          </p>
        </div>

        <div role="group" aria-label="Soil depth selector" className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50/70 p-1">
          {DEPTH_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setDepth(opt)}
              aria-pressed={depth === opt}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                depth === opt
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {!soil.available ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>{soil.message}</p>
        </div>
      ) : (
        <>
          {/* Texture Composition Bar */}
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-950">
                <Layers className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Soil Particle Composition ({depth})
              </span>
              <span className="text-xs font-medium text-slate-600">
                Sand {sandPct ?? '—'}% • Silt {siltPct ?? '—'}% • Clay {clayPct ?? '—'}%
              </span>
            </div>

            {totalParticles > 0 ? (
              <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${sandPct}%` }}
                  className="bg-amber-400"
                  title={`Sand: ${sandPct}%`}
                />
                <div
                  style={{ width: `${siltPct}%` }}
                  className="bg-emerald-400"
                  title={`Silt: ${siltPct}%`}
                />
                <div
                  style={{ width: `${clayPct}%` }}
                  className="bg-emerald-800"
                  title={`Clay: ${clayPct}%`}
                />
              </div>
            ) : (
              <p className="text-xs text-slate-500">Particle texture percentages not mapped for this depth.</p>
            )}

            <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" />
                Sand ({sand ?? '—'}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                Silt ({silt ?? '—'}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-800" aria-hidden="true" />
                Clay ({clay ?? '—'}%)
              </span>
            </div>
          </div>

          {/* Soil Metrics Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {propertyCards.map((card) => (
              <article
                key={card.key}
                className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-emerald-900 uppercase">{card.title}</p>
                    <p className="mt-1.5 text-2xl font-bold text-slate-900">
                      {card.value}{' '}
                      <span className="text-sm font-medium text-slate-500">{card.unit}</span>
                    </p>
                  </div>
                  <FlaskConical className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">{card.hint}</p>
                  {card.badge && (
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${card.badge.tone}`}>
                      {card.badge.label}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

