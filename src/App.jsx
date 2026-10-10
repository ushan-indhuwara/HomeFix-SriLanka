import { useEffect, useState } from 'react'
import './App.css'
import {
  authApi,
  categoryApi,
  clearAuthToken,
  requestApi,
  setAuthToken,
  userApi,
} from './services/api'

const defaultAuthForm = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  role: 'customer',
}

const defaultServiceForm = {
  serviceCategory: '',
  description: '',
  district: '',
  city: '',
}

function App() {
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState(defaultAuthForm)
  const [serviceForm, setServiceForm] = useState(defaultServiceForm)
  const [categories, setCategories] = useState([])
  const [providers, setProviders] = useState([])
  const [requests, setRequests] = useState([])
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [statusError, setStatusError] = useState('')

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const categoriesResponse = await categoryApi.list()
        setCategories(categoriesResponse.categories || [])

        const token = localStorage.getItem('homefix_token')
        if (!token) return

        const sessionUser = await authApi.me()
        setUser(sessionUser.user)
        await loadProviders()
        await loadMyRequests()
      } catch (error) {
        clearAuthToken()
      }
    }

    loadInitialData()
  }, [])

  const loadProviders = async () => {
    try {
      const response = await userApi.providers()
      setProviders(response.providers || [])
    } catch (error) {
      setProviders([])
    }
  }

  const loadMyRequests = async () => {
    try {
      const response = await requestApi.mine()
      setRequests(response.requests || [])
    } catch (error) {
      setRequests([])
    }
  }

  const handleAuthInput = (event) => {
    const { name, value } = event.target
    setAuthForm((current) => ({ ...current, [name]: value }))
  }

  const handleServiceInput = (event) => {
    const { name, value } = event.target
    setServiceForm((current) => ({ ...current, [name]: value }))
  }

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setStatusError('')
    setStatusMessage('')

    try {
      const payload = authMode === 'register'
        ? authForm
        : { email: authForm.email, password: authForm.password }

      const response = authMode === 'register'
        ? await authApi.register(payload)
        : await authApi.login(payload)

      setAuthToken(response.token)
      setUser(response.user)
      setStatusMessage(
        authMode === 'register'
          ? 'Registration successful. You are now signed in.'
          : 'Welcome back! You are now signed in.',
      )
      setAuthForm(defaultAuthForm)
      await loadProviders()
      await loadMyRequests()
    } catch (error) {
      setStatusError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    clearAuthToken()
    setUser(null)
    setStatusMessage('Logged out successfully.')
  }

  const handleRequestSubmit = async (event) => {
    event.preventDefault()

    if (!user) {
      setStatusError('Please sign in before creating a service request.')
      return
    }

    if (!serviceForm.serviceCategory || !serviceForm.description) {
      setStatusError('Please choose a service category and add a description.')
      return
    }

    try {
      setLoading(true)
      setStatusError('')
      setStatusMessage('')
      await requestApi.create({
        ...serviceForm,
        preferredDateTime: new Date().toISOString(),
      })
      setStatusMessage('Your request was submitted successfully.')
      setServiceForm({
        ...defaultServiceForm,
        serviceCategory: categories[0]?._id || '',
      })
      await loadMyRequests()
    } catch (error) {
      setStatusError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Trusted home services</p>
          <h1>HomeFix Sri Lanka</h1>
        </div>
        <div className="topbar-actions">
          {user ? (
            <>
              <span className="user-pill">{user.fullName}</span>
              <button type="button" className="secondary-button" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <button type="button" className="secondary-button" onClick={() => setAuthMode('login')}>
              Sign in
            </button>
          )}
        </div>
      </header>

      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Home Services Marketplace</p>
          <h2>Find verified professionals for every repair and improvement need.</h2>
          <p>
            From plumbing and electrical work to cleaning and painting, connect with dependable providers in your city.
          </p>
        </div>
        <div className="hero-stats">
          <div>
            <strong>500+</strong>
            <span>Trusted providers</span>
          </div>
          <div>
            <strong>1200+</strong>
            <span>Completed jobs</span>
          </div>
          <div>
            <strong>4.8/5</strong>
            <span>Average rating</span>
          </div>
        </div>
      </section>

      <main className="content-grid">
        <aside className="panel auth-panel">
          <div className="panel-header">
            <h3>{user ? 'Your account' : authMode === 'register' ? 'Create account' : 'Welcome back'}</h3>
          </div>

          {!user ? (
            <form onSubmit={handleAuthSubmit} className="stacked-form">
              <div className="segmented-control">
                <button
                  type="button"
                  className={authMode === 'login' ? 'active' : ''}
                  onClick={() => setAuthMode('login')}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={authMode === 'register' ? 'active' : ''}
                  onClick={() => setAuthMode('register')}
                >
                  Register
                </button>
              </div>

              {authMode === 'register' && (
                <>
                  <label>
                    Full name
                    <input name="fullName" value={authForm.fullName} onChange={handleAuthInput} />
                  </label>
                  <label>
                    Phone number
                    <input name="phone" value={authForm.phone} onChange={handleAuthInput} />
                  </label>
                  <label>
                    Role
                    <select name="role" value={authForm.role} onChange={handleAuthInput}>
                      <option value="customer">Customer</option>
                      <option value="serviceProvider">Service Provider</option>
                    </select>
                  </label>
                </>
              )}

              <label>
                Email
                <input type="email" name="email" value={authForm.email} onChange={handleAuthInput} />
              </label>
              <label>
                Password
                <input type="password" name="password" value={authForm.password} onChange={handleAuthInput} />
              </label>

              <button type="submit" className="primary-button" disabled={loading}>
                {loading ? 'Working...' : authMode === 'register' ? 'Create account' : 'Login'}
              </button>
            </form>
          ) : (
            <div className="user-card">
              <h4>{user.fullName}</h4>
              <p>{user.email}</p>
              <p>Role: {user.role}</p>
              <p>Status: {user.accountStatus}</p>
            </div>
          )}

          {(statusMessage || statusError) && (
            <div className={`message-box ${statusError ? 'error' : 'success'}`}>
              {statusError || statusMessage}
            </div>
          )}
        </aside>

        <section className="panel main-panel">
          <div className="panel-header">
            <h3>Available categories</h3>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <div key={category._id} className="category-card">
                <span>{category.name}</span>
                <small>{category.description || 'Home services'} </small>
              </div>
            ))}
          </div>

          {user && (
            <form className="request-form" onSubmit={handleRequestSubmit}>
              <div className="panel-header compact">
                <h3>Request a service</h3>
              </div>

              <div className="form-row">
                <label>
                  Service
                  <select name="serviceCategory" value={serviceForm.serviceCategory} onChange={handleServiceInput}>
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category._id} value={category._id}>{category.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  District
                  <input name="district" value={serviceForm.district} onChange={handleServiceInput} />
                </label>
              </div>

              <div className="form-row single">
                <label>
                  City
                  <input name="city" value={serviceForm.city} onChange={handleServiceInput} />
                </label>
              </div>

              <label>
                Project details
                <textarea
                  rows="4"
                  name="description"
                  value={serviceForm.description}
                  onChange={handleServiceInput}
                  placeholder="Describe the service you need..."
                />
              </label>

              <button type="submit" className="primary-button" disabled={loading}>
                Submit request
              </button>
            </form>
          )}

          <div className="info-grid">
            <div className="mini-panel">
              <div className="panel-header compact">
                <h3>Verified providers</h3>
              </div>
              <ul className="list-stack">
                {providers.length ? (
                  providers.slice(0, 4).map((provider) => (
                    <li key={provider._id}>
                      <strong>{provider.fullName}</strong>
                      <span>{provider.averageRating || 0} ★ • {provider.reviewCount || 0} reviews</span>
                    </li>
                  ))
                ) : (
                  <li className="empty-state">No providers available yet.</li>
                )}
              </ul>
            </div>

            <div className="mini-panel">
              <div className="panel-header compact">
                <h3>My requests</h3>
              </div>
              <ul className="list-stack">
                {requests.length ? (
                  requests.slice(0, 4).map((request) => (
                    <li key={request._id}>
                      <strong>{request.serviceCategory?.name || 'Service request'}</strong>
                      <span>{request.status}</span>
                    </li>
                  ))
                ) : (
                  <li className="empty-state">No service requests yet.</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
