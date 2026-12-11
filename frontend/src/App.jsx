import { useCallback, useEffect, useState } from 'react'
import {
  Bot,
  CloudSun,
  FlaskConical,
  LayoutDashboard,
  RefreshCw,
  Sprout,
  ThermometerSun,
} from 'lucide-react'
import { apiDelete, apiGet, apiPost } from './api/client'
import AiChatbotPanel from './components/AiChatbotPanel'
import ClimatePanel from './components/ClimatePanel'
import CropRecommendationsPanel from './components/CropRecommendationsPanel'
import LocationBar from './components/LocationBar'
import OverviewKpis from './components/OverviewKpis'
import SaveFarmDialog from './components/SaveFarmDialog'
import SoilPanel from './components/SoilPanel'
import WeatherPanel from './components/WeatherPanel'

const DEFAULT_LOCATION = {
  name: 'Fresno Farmland',
  label: 'Central Valley Farmland, Fresno, CA',
  latitude: 36.66,
  longitude: -119.88,
}

const NAV_TABS = [
  { id: 'all', label: 'Full Dashboard', icon: LayoutDashboard },
  { id: 'weather', label: 'Weather', icon: CloudSun },
  { id: 'soil', label: 'Soil Analysis', icon: FlaskConical },
  { id: 'climate', label: 'Climate Charts', icon: ThermometerSun },
  { id: 'crops', label: 'Crop AI', icon: Sprout },
  { id: 'chat', label: 'AI Chatbot', icon: Bot },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('all')
  const [activeLocation, setActiveLocation] = useState(DEFAULT_LOCATION)
  const [climateDays, setClimateDays] = useState(30)

  const [weather, setWeather] = useState(null)
  const [soil, setSoil] = useState(null)
  const [climate, setClimate] = useState(null)
  const [errors, setErrors] = useState({})
  const [globalError, setGlobalError] = useState('')
  const [loading, setLoading] = useState(true)

  const [health, setHealth] = useState(null)
  const [savedFarms, setSavedFarms] = useState([])
  const [farmsError, setFarmsError] = useState('')
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  const [liveStatus, setLiveStatus] = useState('')

  const fetchHealthAndFarms = useCallback(async () => {
    try {
      const h = await apiGet('/api/health')
      setHealth(h)
    } catch {
      setHealth(null)
    }

    try {
      const f = await apiGet('/api/farms')
      setSavedFarms(f.farms || [])
      setFarmsError('')
    } catch (err) {
      setSavedFarms([])
      setFarmsError(err.message || 'MongoDB unavailable for saved farms.')
    }
  }, [])

  const fetchDashboard = useCallback(async (loc, days) => {
    setLoading(true)
    setGlobalError('')
    setErrors({})
    try {
      const data = await apiGet(
        `/api/dashboard?lat=${loc.latitude}&lon=${loc.longitude}&days=${days}`
      )
      setWeather(data.weather)
      setSoil(data.soil)
      setClimate(data.climate)
      setErrors(data.errors || {})
      setLiveStatus(`Loaded agricultural telemetry for ${loc.label}.`)
    } catch (err) {
      setGlobalError(err.message || 'Failed to load farm telemetry from backend.')
      setWeather(null)
      setSoil(null)
      setClimate(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchHealthAndFarms()
  }, [fetchHealthAndFarms])

  useEffect(() => {
    fetchDashboard(activeLocation, 30)
    setClimateDays(30)
  }, [activeLocation, fetchDashboard])

  async function retryWeather() {
    try {
      const data = await apiGet(
        `/api/weather?lat=${activeLocation.latitude}&lon=${activeLocation.longitude}`
      )
      setWeather(data)
      setErrors((prev) => ({ ...prev, weather: undefined }))
    } catch (err) {
      setErrors((prev) => ({ ...prev, weather: err.message }))
    }
  }

  async function retrySoil() {
    try {
      const data = await apiGet(
        `/api/soil?lat=${activeLocation.latitude}&lon=${activeLocation.longitude}`
      )
      setSoil(data)
      setErrors((prev) => ({ ...prev, soil: undefined }))
    } catch (err) {
      setErrors((prev) => ({ ...prev, soil: err.message }))
    }
  }

  async function retryClimate(daysOverride = climateDays) {
    try {
      const data = await apiGet(
        `/api/climate?lat=${activeLocation.latitude}&lon=${activeLocation.longitude}&days=${daysOverride}`
      )
      setClimate(data)
      setErrors((prev) => ({ ...prev, climate: undefined }))
    } catch (err) {
      setErrors((prev) => ({ ...prev, climate: err.message }))
    }
  }

  async function handleSaveFarm(payload) {
    const res = await apiPost('/api/farms', payload)
    if (res.farm) {
      setSavedFarms((prev) => [res.farm, ...prev])
      setFarmsError('')
      setLiveStatus(`Saved field "${res.farm.name}" to MongoDB.`)
    }
  }

  async function handleDeleteFarm(farmId) {
    try {
      await apiDelete(`/api/farms/${farmId}`)
      setSavedFarms((prev) => prev.filter((item) => item.id !== farmId))
      setLiveStatus('Removed saved farm.')
    } catch (err) {
      setFarmsError(err.message || 'Could not delete saved farm.')
    }
  }

  const services = health?.services

  return (
    <div className="min-h-screen bg-[#f4faf6] text-[#0f2417]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-emerald-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
                <Sprout className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-lg font-extrabold tracking-tight text-emerald-950">
                  AgriPulse
                </p>
                <p className="text-xs font-medium text-emerald-700">
                  Smart Agriculture Management Platform
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fetchDashboard(activeLocation, climateDays)}
              disabled={loading}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 lg:hidden"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>

          {/* Primary Navigation Tabs */}
          <nav aria-label="Primary" className="flex flex-wrap gap-1.5">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>

          {/* Desktop Refresh & Service Status */}
          <div className="hidden items-center gap-2 lg:flex">
            {services && (
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    services.mongodb === 'connected' ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-medium text-emerald-950">
                  DB: {services.mongodb === 'connected' ? 'MongoDB' : 'Offline'}
                </span>
                <span className="text-emerald-300">|</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    services.gemini === 'configured' ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-medium text-emerald-950">
                  Gemini: {services.gemini === 'configured' ? 'Ready' : 'Key Needed'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => fetchDashboard(activeLocation, climateDays)}
              disabled={loading}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
              Farmer Telemetry &amp; Advisory Dashboard
            </h1>
            <p className="text-sm text-slate-600">
              Real-time forecasts (Open-Meteo), soil science (SoilGrids), NASA POWER climate trends, and Gemini AI agronomy.
            </p>
          </div>
          <p role="status" aria-live="polite" className="text-xs font-medium text-emerald-800">
            {liveStatus}
          </p>
        </div>

        <LocationBar
          activeLocation={activeLocation}
          onSelectLocation={(loc) => setActiveLocation(loc)}
          savedFarms={savedFarms}
          farmsError={farmsError}
          onOpenSaveDialog={() => setSaveDialogOpen(true)}
          onDeleteFarm={handleDeleteFarm}
        />

        {globalError && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <strong>Backend Connection Error:</strong> {globalError}
          </div>
        )}

        <OverviewKpis weather={weather} soil={soil} climate={climate} loading={loading} />

        {(activeTab === 'all' || activeTab === 'weather') && (
          <WeatherPanel
            weather={weather}
            error={errors.weather}
            loading={loading}
            onRetry={retryWeather}
          />
        )}

        {(activeTab === 'all' || activeTab === 'soil') && (
          <SoilPanel
            soil={soil}
            error={errors.soil}
            loading={loading}
            onRetry={retrySoil}
          />
        )}

        {(activeTab === 'all' || activeTab === 'climate') && (
          <ClimatePanel
            climate={climate}
            days={climateDays}
            onChangeDays={(newDays) => {
              setClimateDays(newDays)
              retryClimate(newDays)
            }}
            error={errors.climate}
            loading={loading}
            onRetry={() => retryClimate(climateDays)}
          />
        )}

        {(activeTab === 'all' || activeTab === 'crops') && (
          <CropRecommendationsPanel
            activeLocation={activeLocation}
            weather={weather}
            soil={soil}
            climate={climate}
          />
        )}

        {(activeTab === 'all' || activeTab === 'chat') && (
          <AiChatbotPanel
            activeLocation={activeLocation}
            weather={weather}
            soil={soil}
            climate={climate}
          />
        )}
      </main>

      <footer className="mt-10 border-t border-emerald-200/70 bg-white py-5 text-center text-xs text-slate-600">
        <p>
          AgriPulse Smart Agriculture Management • Powered by Open-Meteo, ISRIC SoilGrids, NASA POWER, Gemini API &amp; MongoDB
        </p>
      </footer>

      <SaveFarmDialog
        key={saveDialogOpen ? `open-${activeLocation.latitude}-${activeLocation.longitude}` : 'closed'}
        open={saveDialogOpen}
        onClose={() => setSaveDialogOpen(false)}
        onSave={handleSaveFarm}
        activeLocation={activeLocation}
      />
    </div>
  )
}
