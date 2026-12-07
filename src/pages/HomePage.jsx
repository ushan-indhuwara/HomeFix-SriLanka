import { useEffect, useState } from 'react'
import { categoryApi, reviewApi, userApi } from '../services/api'

function HomePage({ user, onNavigate }) {
  const [categories, setCategories] = useState([])
  const [providers, setProviders] = useState([])
  const [filters, setFilters] = useState({ category: '', district: '', city: '', availability: '' })
  const [selectedProvider, setSelectedProvider] = useState(null)
  const [providerReviews, setProviderReviews] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true

    categoryApi.list()
      .then((response) => {
        if (active) setCategories(response.categories || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!user) {
      setProviders([])
      setSelectedProvider(null)
      return
    }

    let active = true
    setLoading(true)
    userApi.providers()
      .then((response) => {
        if (active) setProviders(response.providers || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [user])

  const updateFilter = (event) => {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  const searchProviders = async (event, activeFilters = filters) => {
    event?.preventDefault()
    setError('')
    setSelectedProvider(null)
    setLoading(true)

    try {
      const response = await userApi.providers(activeFilters)
      setProviders(response.providers || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const showProvider = async (providerId) => {
    setError('')
    try {
      const [providerResponse, reviewResponse] = await Promise.all([
        userApi.provider(providerId),
        reviewApi.forProvider(providerId),
      ])
      setSelectedProvider(providerResponse.provider)
      setProviderReviews(reviewResponse.reviews || [])
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <>
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Home services, made simpler</p>
          <h1>Find the right help for your home.</h1>
          <p>Discover local professionals, compare quotations, and keep your service work in one place.</p>
          <div className="hero-actions">
            {user ? (
              <button
                className="button button-primary"
                type="button"
                onClick={() => onNavigate('requests')}
              >
                Request a service
              </button>
            ) : (
              <a className="button button-primary" href="#auth">Get started</a>
            )}
            <a className="button button-secondary" href="#categories">Explore services</a>
          </div>
        </div>
        <div className="hero-note">
          <span className="hero-note-icon" aria-hidden="true">⌂</span>
          <strong>Good work starts with a good connection.</strong>
          <span>Browse service categories and connect with verified professionals in your area.</span>
        </div>
      </section>

      {error && <p className="inline-error" role="alert">{error}</p>}

      <section id="categories" className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Explore by service</p>
            <h2>What does your home need?</h2>
          </div>
          <span className="muted">{categories.length} available categories</span>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => (
            <button
              className="category-card"
              type="button"
              key={category._id}
              onClick={() => {
                const nextFilters = { ...filters, category: category._id }
                setFilters(nextFilters)
                if (user) searchProviders(undefined, nextFilters)
                document.getElementById('providers')?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              <span className={`category-icon category-icon-${index % 5}`} aria-hidden="true">
                {category.name.slice(0, 1)}
              </span>
              <strong>{category.name}</strong>
              <small>{category.description || 'Home service professionals'}</small>
            </button>
          ))}
          {!categories.length && <p className="empty-state">Service categories will appear here when available.</p>}
        </div>
      </section>

      <section id="providers" className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Local professionals</p>
            <h2>Meet service providers</h2>
          </div>
          {!user && <span className="muted">Sign in to browse the provider directory.</span>}
        </div>

        {user ? (
          <>
            <form className="filter-bar" onSubmit={searchProviders}>
              <label className="field">
                Service
                <select name="category" value={filters.category} onChange={updateFilter}>
                  <option value="">All services</option>
                  {categories.map((category) => (
                    <option key={category._id} value={category._id}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                District
                <input name="district" value={filters.district} onChange={updateFilter} placeholder="e.g. Colombo" />
              </label>
              <label className="field">
                City
                <input name="city" value={filters.city} onChange={updateFilter} placeholder="e.g. Kandy" />
              </label>
              <label className="field">
                Availability
                <input name="availability" value={filters.availability} onChange={updateFilter} placeholder="Flexible" />
              </label>
              <button className="button button-primary" type="submit" disabled={loading}>
                {loading ? 'Searching…' : 'Search'}
              </button>
            </form>

            {selectedProvider ? (
              <article className="panel provider-detail">
                <button className="text-button" type="button" onClick={() => setSelectedProvider(null)}>
                  ← Back to providers
                </button>
                <div className="provider-detail-heading">
                  <div className="avatar">{selectedProvider.fullName?.slice(0, 1) || 'P'}</div>
                  <div>
                    <h3>{selectedProvider.fullName}</h3>
                    <p className="muted">
                      {selectedProvider.providerProfile?.serviceAreas?.join(', ') || 'Service areas not listed'}
                    </p>
                  </div>
                  <span className="rating">{selectedProvider.averageRating || 0} ★</span>
                </div>
                <p>{selectedProvider.providerProfile?.description || 'This provider has not added a description yet.'}</p>
                <p><strong>Availability:</strong> {selectedProvider.providerProfile?.availability || 'Flexible'}</p>
                <h4>Recent reviews</h4>
                <div className="review-list">
                  {providerReviews.map((review) => (
                    <div className="review-item" key={review._id}>
                      <strong>{review.rating} ★</strong>
                      <p>{review.comment || 'No written comment.'}</p>
                    </div>
                  ))}
                  {!providerReviews.length && <p className="empty-state">No reviews yet.</p>}
                </div>
              </article>
            ) : (
              <div className="provider-grid">
                {providers.map((provider) => (
                  <article className="provider-card" key={provider._id}>
                    <div className="provider-card-top">
                      <div className="avatar">{provider.fullName?.slice(0, 1) || 'P'}</div>
                      <span className="rating">{provider.averageRating || 0} ★</span>
                    </div>
                    <h3>{provider.fullName}</h3>
                    <p className="muted">
                      {provider.providerProfile?.serviceAreas?.join(', ') || 'Local service provider'}
                    </p>
                    <p className="provider-description">
                      {provider.providerProfile?.description || 'Verified professional ready to help with your home service needs.'}
                    </p>
                    <div className="provider-card-footer">
                      <small>{provider.reviewCount || 0} reviews</small>
                      <button className="text-button" type="button" onClick={() => showProvider(provider._id)}>
                        View profile →
                      </button>
                    </div>
                  </article>
                ))}
                {!providers.length && (
                  <p className="empty-state">
                    {loading ? 'Loading providers…' : 'No providers match your filters yet.'}
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="callout">
            <div>
              <strong>Your next home project starts here.</strong>
              <p>Create an account to browse verified providers and manage requests.</p>
            </div>
            <a className="button button-primary" href="#auth">Sign in or register</a>
          </div>
        )}
      </section>
    </>
  )
}

export default HomePage
