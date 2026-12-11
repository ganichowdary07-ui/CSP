const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function parseError(response) {
  let payload = null
  try {
    payload = await response.json()
  } catch {
    return `Request failed with status ${response.status}`
  }

  if (!payload) return `Request failed with status ${response.status}`
  if (typeof payload.detail === 'string') return payload.detail
  if (payload.detail && typeof payload.detail === 'object') {
    const svc = payload.detail.service ? `${payload.detail.service}: ` : ''
    const msg = payload.detail.message || JSON.stringify(payload.detail)
    return `${svc}${msg}`
  }
  if (payload.message) return payload.message
  return `Request failed with status ${response.status}`
}

export async function apiGet(path) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(await parseError(response))
  }
  return response.json()
}

export async function apiPost(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(await parseError(response))
  }
  return response.json()
}

export async function apiDelete(path) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(await parseError(response))
  }
  return response.json()
}

