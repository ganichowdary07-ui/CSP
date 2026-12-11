import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Bot, Send, Trash2, User } from 'lucide-react'
import { apiDelete, apiGet, apiPost } from '../api/client'

const STARTER_PROMPTS = [
  'Should I irrigate in the next 48 hours based on ET₀ and rain forecast?',
  'How can I optimize my soil pH and organic carbon before sowing?',
  'What weather or disease risks should I scout for this week?',
  'Suggest a crop rotation plan suited to this soil texture and solar radiation.',
]

function getOrCreateSessionId() {
  const key = 'agripulse_chat_session_id'
  try {
    let existing = localStorage.getItem(key)
    if (!existing) {
      existing = `farm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      localStorage.setItem(key, existing)
    }
    return existing
  } catch {
    return 'default-farm-session'
  }
}

export default function AiChatbotPanel({ activeLocation, weather, soil, climate }) {
  const sessionId = useMemo(() => getOrCreateSessionId(), [])
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const listEndRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    async function loadHistory() {
      try {
        const data = await apiGet(`/api/chat/history?session_id=${encodeURIComponent(sessionId)}`)
        if (!cancelled && Array.isArray(data.messages)) {
          setMessages(data.messages)
        }
      } catch {
        // Non-blocking if MongoDB/backend not yet available
      }
    }
    loadHistory()
    return () => {
      cancelled = true
    }
  }, [sessionId])

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  async function sendMessage(textToSend) {
    const trimmed = textToSend.trim()
    if (!trimmed || sending) return

    setError('')
    setStatusNote('')
    const userMsg = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    const contextSnapshot = {
      weather_current: weather?.current || null,
      weather_daily_7d: weather?.daily_7d?.slice(0, 4) || null,
      soil_texture: soil?.texture_class || null,
      soil_surface_0_5cm: soil?.surface_0_5cm || null,
      climate_summary: climate?.summary || null,
    }

    try {
      const data = await apiPost('/api/chat', {
        session_id: sessionId,
        message: trimmed,
        latitude: activeLocation.latitude,
        longitude: activeLocation.longitude,
        location_name: activeLocation.label,
        context_snapshot: contextSnapshot,
      })
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          created_at: data.timestamp,
        },
      ])
      setStatusNote(
        data.persisted
          ? 'Saved to MongoDB chat history.'
          : 'Live reply received (MongoDB offline — not persisted).'
      )
    } catch (err) {
      setError(err.message || 'AI Assistant could not respond.')
    } finally {
      setSending(false)
    }
  }

  async function handleClear() {
    setError('')
    try {
      await apiDelete(`/api/chat/history?session_id=${encodeURIComponent(sessionId)}`)
      setMessages([])
      setStatusNote('Conversation cleared.')
    } catch (err) {
      setError(err.message || 'Could not clear conversation.')
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  return (
    <section
      aria-labelledby="chatbot-heading"
      className="flex flex-col rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="chatbot-heading" className="text-xl font-bold text-emerald-950">
              AI Farming Assistant
            </h2>
            <p className="text-xs text-slate-600">
              Context-aware Gemini chatbot synced with {activeLocation.label}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClear}
          disabled={messages.length === 0 || sending}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-emerald-50 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          Clear Chat
        </button>
      </div>

      {/* Starter Prompt Chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            disabled={sending}
            className="min-h-9 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-left text-xs font-medium text-emerald-950 transition hover:bg-emerald-100 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Messages Area */}
      <div
        aria-live="polite"
        className="mt-4 h-88 space-y-3 overflow-y-auto rounded-xl border border-emerald-100 bg-emerald-50/25 p-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-500">
            <Bot className="mb-2 h-8 w-8 text-emerald-600" aria-hidden="true" />
            <p className="font-medium text-slate-700">Ask AgriPulse AI anything about your farm</p>
            <p className="mt-1 max-w-md text-xs">
              Questions automatically include your active location&apos;s Open-Meteo forecast, SoilGrids
              profile, and NASA POWER climate summary.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user'
            return (
              <div key={msg.id} className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                    isUser
                      ? 'bg-emerald-700 text-white'
                      : 'border border-emerald-200 bg-white text-slate-800 shadow-xs'
                  }`}
                >
                  {msg.content}
                </div>
                {isUser && (
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-900">
                    <User className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </div>
            )
          })
        )}

        {sending && (
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-white">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm text-slate-500">
              Analyzing weather, soil &amp; climate context...
            </div>
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {error && (
        <div role="alert" className="mt-3 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendMessage(input)
        }}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="chat-message-input" className="visually-hidden">
          Ask a farming question
        </label>
        <textarea
          id="chat-message-input"
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about irrigation timing, fertilizer rates, pest risk, or crop selection..."
          className="min-h-12 flex-1 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send
        </button>
      </form>

      {statusNote && (
        <p role="status" className="mt-2 text-xs text-emerald-800">
          {statusNote}
        </p>
      )}
    </section>
  )
}

