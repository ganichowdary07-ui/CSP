import { useEffect, useState } from 'react'
import { Bookmark, BookmarkPlus, Compass, MapPin, Search, Trash2 } from 'lucide-react'
import { apiGet } from '../api/client'

export default function LocationBar({
  activeLocation,
  onSelectLocation,
  savedFarms,
  farmsError,
  onOpenSaveDialog,
  onDeleteFarm,
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [geoBusy, setGeoBusy] = useState(false)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      setSearching(true)
      setSearchError('')
      try {
        const data = await apiGet(`/api/locations/search?q=${encodeURIComponent(trimmed)}`)
        if (active) {
          setResults(data.results || [])
          setDropdownOpen(true)
        }
      } catch (err) {
        if (active) {
          setSearchError(err.message || 'Location search failed.')
          setResults([])
        }
      } finally {
        if (active) setSearching(false)
      }
    }, 320)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query])

  function handleQueryChange(val) {
    setQuery(val)
    if (val.trim().length < 2) {
      setResults([])
      setSearchError('')
      setDropdownOpen(false)
    }
  }

  async function handleSearchSubmit(e) {
    e.preventDefault()
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setSearchError('Enter at least 2 characters to search a location.')
      return
    }
    setSearching(true)
    setSearchError('')
    try {
      const data = await apiGet(`/api/locations/search?q=${encodeURIComponent(trimmed)}`)
      const list = data.results || []
      setResults(list)
      setDropdownOpen(true)
    } catch (err) {
      setSearchError(err.message || 'Location search failed.')
    } finally {
      setSearching(false)
    }
  }

  function handleSelectResult(item) {
    const parts = [item.name, item.admin1, item.country].filter(Boolean)
    onSelectLocation({
      name: item.name,
      label: parts.join(', '),
      latitude: item.latitude,
      longitude: item.longitude,
    })
    setDropdownOpen(false)
    setQuery('')
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setSearchError('Geolocation is not supported by your browser.')
      return
    }
    setGeoBusy(true)
    setSearchError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4))
        const lon = Number(pos.coords.longitude.toFixed(4))
        onSelectLocation({
          name: 'Current GPS Location',
          label: `GPS (${lat}, ${lon})`,
          latitude: lat,
          longitude: lon,
        })
        setGeoBusy(false)
      },
      (err) => {
        setSearchError(`Unable to access GPS location: ${err.message}`)
        setGeoBusy(false)
      },
      { timeout: 10000 }
    )
  }

  return (
    <section
      aria-label="Location and saved farms"
      className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <search>
            <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <label htmlFor="location-search-input" className="visually-hidden">
                  Search city, district, or agricultural region
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-emerald-700"
                  aria-hidden="true"
                />
                <input
                  id="location-search-input"
                  name="q"
                  type="search"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  onFocus={() => {
                    if (results.length > 0) setDropdownOpen(true)
                  }}
                  placeholder="Search city or farming region (e.g., Fresno, Ludhiana, Iowa City, Nairobi)..."
                  autoCorrect="off"
                  spellCheck={false}
                  className="min-h-12 w-full rounded-xl border border-emerald-200 bg-emerald-50/30 pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={searching}
                  className="min-h-12 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {searching ? 'Searching...' : 'Search'}
                </button>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={geoBusy}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 text-sm font-medium text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-60"
                >
                  <Compass className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>{geoBusy ? 'Locating...' : 'GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSaveDialog}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-700 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100"
                >
                  <BookmarkPlus className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span className="hidden sm:inline">Save Field</span>
                </button>
              </div>
            </form>
          </search>

          {searchError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {searchError}
            </p>
          )}

          {dropdownOpen && results.length > 0 && (
            <ul
              aria-label="Location search results"
              className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-emerald-200 bg-white p-1.5 shadow-xl"
            >
              {results.map((item) => {
                const region = [item.admin1, item.country].filter(Boolean).join(', ')
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectResult(item)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm hover:bg-emerald-50"
                    >
                      <span className="flex items-center gap-2.5">
                        <MapPin className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                        <span>
                          <span className="font-semibold text-slate-900">{item.name}</span>
                          {region && <span className="text-slate-600"> — {region}</span>}
                        </span>
                      </span>
                      <span className="text-xs text-slate-500">
                        {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
          <MapPin className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-emerald-950">{activeLocation.label}</p>
            <p className="text-xs text-emerald-800">
              Lat {activeLocation.latitude.toFixed(4)} • Lon {activeLocation.longitude.toFixed(4)}
            </p>
          </div>
        </div>
      </div>

      {/* Saved Farms from MongoDB */}
      <div className="mt-4 border-t border-emerald-100 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-900 uppercase">
            <Bookmark className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Saved Farms:
          </span>

          {farmsError ? (
            <span className="text-xs text-amber-800">{farmsError}</span>
          ) : savedFarms.length === 0 ? (
            <span className="text-xs text-slate-500">
              No saved fields yet. Click “Save Field” to store this location in MongoDB.
            </span>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {savedFarms.map((farm) => {
                const isSelected =
                  Math.abs(farm.latitude - activeLocation.latitude) < 0.001 &&
                  Math.abs(farm.longitude - activeLocation.longitude) < 0.001
                return (
                  <li key={farm.id} className="inline-flex items-center">
                    <div
                      className={`inline-flex items-center rounded-lg border text-xs font-medium transition ${
                        isSelected
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelectLocation({
                            name: farm.name,
                            label: `${farm.name} (${farm.location_label})`,
                            latitude: farm.latitude,
                            longitude: farm.longitude,
                          })
                        }
                        className="min-h-8 px-2.5 py-1 text-left"
                      >
                        {farm.name}
                        {farm.area_hectares ? ` • ${farm.area_hectares} ha` : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFarm(farm.id)}
                        aria-label={`Delete saved farm ${farm.name}`}
                        className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-r-lg px-1.5 ${
                          isSelected
                            ? 'text-emerald-100 hover:bg-emerald-800 hover:text-white'
                            : 'text-emerald-700 hover:bg-emerald-200'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}

