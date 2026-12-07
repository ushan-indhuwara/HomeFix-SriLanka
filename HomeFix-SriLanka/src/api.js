const SESSION_KEY = 'homefix.session'
const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

export function readSession() {
  try {
    const storedSession = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY)
    return JSON.parse(storedSession || 'null')
  } catch {
    return null
  }
}

export function saveSession(session, remember = true) {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  if (session) (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session))
}

export async function api(path, options = {}) {
  const session = readSession()
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  let response
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      ...options,
      cache: 'no-store',
      headers: {
        ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('Could not reach HomeFix. Check that the backend is running.', 0)
  }

  let body
  try {
    body = await response.json()
  } catch {
    if (!response.ok) {
      throw new ApiError(`HomeFix API returned HTTP ${response.status}. Check the backend connection.`, response.status)
    }
    throw new ApiError('The server returned an unreadable response.', response.status)
  }
  if (!response.ok || body.success === false) {
    const fields = body.data && typeof body.data === 'object' ? body.data : {}
    throw new ApiError(body.message || 'The request could not be completed.', response.status, fields)
  }
  return body.data
}

export async function fetchPrivateAsset(path) {
  const session = readSession()
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      cache: 'no-store',
      headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
    })
  } catch {
    throw new ApiError('Could not reach HomeFix. Check that the backend is running.', 0)
  }

  if (!response.ok) {
    let body
    try {
      body = await response.json()
    } catch {
      body = null
    }
    throw new ApiError(body?.message || `HomeFix could not load this file (HTTP ${response.status}).`, response.status)
  }

  return response.blob()
}

export function jsonBody(value) {
  return JSON.stringify(value)
}
