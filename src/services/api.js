const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('homefix_token')
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  const text = await response.text()
  const payload = text ? JSON.parse(text) : {}

  if (!response.ok) {
    throw new Error(payload.message || 'Request failed')
  }

  return payload
}

export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('homefix_token', token)
  }
}

export const clearAuthToken = () => {
  localStorage.removeItem('homefix_token')
}

export const authApi = {
  register: (form) => apiRequest('/auth/register', { method: 'POST', body: form }),
  login: (form) => apiRequest('/auth/login', { method: 'POST', body: form }),
  me: () => apiRequest('/auth/me'),
}

export const categoryApi = {
  list: () => apiRequest('/categories'),
}

export const userApi = {
  providers: () => apiRequest('/users/providers'),
  me: () => apiRequest('/users/me'),
}

export const requestApi = {
  create: (payload) => apiRequest('/service-requests', { method: 'POST', body: payload }),
  mine: () => apiRequest('/service-requests/mine'),
  open: () => apiRequest('/service-requests/open'),
}

export default apiRequest
