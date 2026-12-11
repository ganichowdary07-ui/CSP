import { useEffect, useRef, useState } from 'react'
import { BookmarkPlus, X } from 'lucide-react'

export default function SaveFarmDialog({ open, onClose, onSave, activeLocation }) {
  const dialogRef = useRef(null)
  const [name, setName] = useState(() =>
    activeLocation?.name ? `${activeLocation.name} Field` : ''
  )
  const [areaHectares, setAreaHectares] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  async function handleSubmit(e) {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Please enter a name for this farm or field.')
      return
    }
    let parsedArea = null
    if (areaHectares.trim()) {
      parsedArea = Number(areaHectares)
      if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
        setError('Farm area must be a positive number in hectares.')
        return
      }
    }

    setSubmitting(true)
    setError('')
    try {
      await onSave({
        name: trimmedName,
        location_label: activeLocation.label,
        latitude: activeLocation.latitude,
        longitude: activeLocation.longitude,
        area_hectares: parsedArea,
        notes: notes.trim() || null,
      })
      onClose()
    } catch (err) {
      setError(err.message || 'Could not save farm location.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="save-farm-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          const rect = dialogRef.current.getBoundingClientRect()
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          if (outside) onClose()
        }
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-emerald-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/60 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
          </span>
          <h1 id="save-farm-title" className="text-lg font-semibold text-emerald-950">
            Save Farm Location
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close save farm dialog"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-emerald-100 hover:text-emerald-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-3.5 py-2.5 text-sm text-emerald-900">
          <p className="font-medium">{activeLocation?.label}</p>
          <p className="text-xs text-emerald-700">
            Coordinates: {activeLocation?.latitude?.toFixed(4)}, {activeLocation?.longitude?.toFixed(4)}
          </p>
        </div>

        <div>
          <label htmlFor="farm-name-input" className="mb-1.5 block text-sm font-medium text-slate-800">
            Farm or Field Name <span aria-hidden="true" className="text-red-600">*</span>
          </label>
          <input
            id="farm-name-input"
            name="name"
            type="text"
            autoFocus
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (error) setError('')
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'save-farm-error' : undefined}
            placeholder="e.g., North Plot — Wheat"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="farm-area-input" className="mb-1.5 block text-sm font-medium text-slate-800">
            Area (Hectares, optional)
          </label>
          <input
            id="farm-area-input"
            name="area_hectares"
            type="number"
            min="0.1"
            step="0.1"
            value={areaHectares}
            onChange={(e) => setAreaHectares(e.target.value)}
            placeholder="e.g., 4.5"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="farm-notes-input" className="mb-1.5 block text-sm font-medium text-slate-800">
            Notes (optional)
          </label>
          <textarea
            id="farm-notes-input"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Soil drainage notes, current crop, irrigation setup..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400"
          />
        </div>

        {error && (
          <p
            id="save-farm-error"
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save to MongoDB'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

