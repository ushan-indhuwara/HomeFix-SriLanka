const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const TOKEN_KEY = 'homefix_token'

async function apiRequest(path, { body, headers = {}, ...options } = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const requestHeaders = {
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: requestHeaders,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })

  const text = await response.text()
  let payload = {}

  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      if (response.ok) {
        throw new Error('The server returned an invalid response.')
      }
    }
  }

  if (!response.ok) {
    throw new Error(payload.message || 'Request failed.')
  }

  return payload
}

const jsonRequest = (method, body) => ({ method, body })
const idPath = (path, id) => `${path}/${encodeURIComponent(id)}`
const queryPath = (path, filters = {}) => {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value)
    }
  })
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

export const setAuthToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token)
}

export const clearAuthToken = () => {
  localStorage.removeItem(TOKEN_KEY)
}

export const authApi = {
  register: (form) => apiRequest('/auth/register', jsonRequest('POST', form)),
  login: (form) => apiRequest('/auth/login', jsonRequest('POST', form)),
  me: () => apiRequest('/auth/me'),
}

export const categoryApi = {
  list: () => apiRequest('/categories'),
  get: (id) => apiRequest(idPath('/categories', id)),
  create: (data) => apiRequest('/categories', jsonRequest('POST', data)),
  update: (id, data) => apiRequest(idPath('/categories', id), jsonRequest('PATCH', data)),
  deactivate: (id) => apiRequest(idPath('/categories', id), { method: 'DELETE' }),
}

export const userApi = {
  providers: (filters) => apiRequest(queryPath('/users/providers', filters)),
  provider: (id) => apiRequest(idPath('/users/providers', id)),
  me: () => apiRequest('/users/me'),
  updateMe: (data) => apiRequest('/users/me', jsonRequest('PATCH', data)),
  updateProviderProfile: (data) => apiRequest('/users/provider-profile', jsonRequest('PATCH', data)),
  submitProviderVerification: (data) =>
    apiRequest('/users/provider-verification', jsonRequest('POST', data)),
}

export const requestApi = {
  create: (data) => apiRequest('/service-requests', jsonRequest('POST', data)),
  mine: () => apiRequest('/service-requests/mine'),
  open: () => apiRequest('/service-requests/open'),
  get: (id) => apiRequest(idPath('/service-requests', id)),
  update: (id, data) =>
    apiRequest(idPath('/service-requests', id), jsonRequest('PATCH', data)),
  cancel: (id) =>
    apiRequest(`${idPath('/service-requests', id)}/cancel`, jsonRequest('PATCH', {})),
}

export const quotationApi = {
  create: (data) => apiRequest('/quotations', jsonRequest('POST', data)),
  mine: () => apiRequest('/quotations/mine'),
  forRequest: (requestId) =>
    apiRequest(`/quotations/request/${encodeURIComponent(requestId)}`),
  get: (id) => apiRequest(idPath('/quotations', id)),
  update: (id, data) => apiRequest(idPath('/quotations', id), jsonRequest('PATCH', data)),
  withdraw: (id) =>
    apiRequest(`${idPath('/quotations', id)}/withdraw`, jsonRequest('PATCH', {})),
}

export const bookingApi = {
  acceptQuotation: (quotationId) =>
    apiRequest(`/bookings/accept-quotation/${encodeURIComponent(quotationId)}`, jsonRequest('POST', {})),
  mine: () => apiRequest('/bookings/mine'),
  get: (id) => apiRequest(idPath('/bookings', id)),
  updateStatus: (id, data) =>
    apiRequest(`${idPath('/bookings', id)}/status`, jsonRequest('PATCH', data)),
  cancel: (id, reason) =>
    apiRequest(`${idPath('/bookings', id)}/cancel`, jsonRequest('PATCH', { reason })),
  confirmCompletion: (id) =>
    apiRequest(`${idPath('/bookings', id)}/confirm-completion`, jsonRequest('PATCH', {})),
}

export const reviewApi = {
  create: (data) => apiRequest('/reviews', jsonRequest('POST', data)),
  forProvider: (providerId) =>
    apiRequest(`/reviews/provider/${encodeURIComponent(providerId)}`),
  mine: () => apiRequest('/reviews/mine'),
  moderate: (id, data) =>
    apiRequest(`${idPath('/reviews', id)}/moderation`, jsonRequest('PATCH', data)),
}

export const complaintApi = {
  create: (data) => apiRequest('/complaints', jsonRequest('POST', data)),
  mine: () => apiRequest('/complaints/mine'),
}

export const adminApi = {
  dashboard: () => apiRequest('/admin/dashboard'),
  categories: () => apiRequest('/admin/categories'),
  verifications: () => apiRequest('/admin/providers/verifications'),
  reviewVerification: (id, data) =>
    apiRequest(`${idPath('/admin/providers', id)}/verification`, jsonRequest('PATCH', data)),
  complaints: () => apiRequest('/admin/complaints'),
  updateComplaint: (id, data) =>
    apiRequest(`${idPath('/admin/complaints', id)}`, jsonRequest('PATCH', data)),
  manageUser: (id, data) =>
    apiRequest(`${idPath('/admin/users', id)}`, jsonRequest('PATCH', data)),
  users: (filters) => apiRequest(queryPath('/admin/users', filters)),
  reviews: () => apiRequest('/admin/reviews'),
  auditEvents: () => apiRequest('/admin/audit-events'),
}

export default apiRequest
