import { useEffect, useMemo, useState } from 'react'
import { api } from './api'
import './SearchResults.css'

const icon = (file, className = '') => <img className={`results-icon ${className}`} src={`/figma-${file}.svg`} alt="" aria-hidden="true" />
const numericPrice = (provider) => Number(provider.priceValue ?? provider.priceFrom ?? String(provider.price || '').replace(/[^\d]/g, '')) || Infinity
const reviewCount = (value) => Number.isFinite(Number(value)) ? Number(value) : Number.parseInt(value, 10) || 0

function SearchResults({ services, initialProfessionals, searchParams, onSearch, onLogin, onViewProfile, session }) {
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '')
  const [area, setArea] = useState(searchParams.get('area') || '')
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '')
  const [availability, setAvailability] = useState(searchParams.get('availability') || '')
  const [sort, setSort] = useState('rating')
  const [priceLimit, setPriceLimit] = useState(20000)
  const [providers, setProviders] = useState(initialProfessionals)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [page, setPage] = useState(1)
  const [favourites, setFavourites] = useState(new Set())
  const [favouriteError, setFavouriteError] = useState('')

  useEffect(() => {
    if (session?.user?.role !== 'CUSTOMER') return
    api('/favourites').then((rows) => setFavourites(new Set((Array.isArray(rows) ? rows : []).map((row) => String(row.id))))).catch(() => {})
  }, [session?.accessToken, session?.user?.role])

  useEffect(() => {
    const params = new URLSearchParams()
    if (categoryId) params.set('categoryId', categoryId)
    if (area.trim()) params.set('area', area.trim())
    if (minRating) params.set('minRating', minRating)
    if (availability) params.set('availability', availability)
    let active = true
    const timer = window.setTimeout(() => {
      setLoading(true)
      api(`/providers${params.size ? `?${params}` : ''}`)
        .then((rows) => {
          if (!active) return
          const list = Array.isArray(rows) ? rows : []
          const tones = ['blue', 'purple', 'teal', 'pink']
          setProviders(list.map((provider, index) => ({
            id: provider.id,
            name: provider.businessName || provider.name || 'Home service professional',
            role: provider.category?.name || provider.categoryName || provider.serviceName || 'Verified home service professional',
            price: provider.indicativePriceFromLkr != null
              ? `Rs. ${Number(provider.indicativePriceFromLkr).toLocaleString()}${provider.indicativePriceToLkr != null ? ` – ${Number(provider.indicativePriceToLkr).toLocaleString()}` : '+'}`
              : 'Quote on request',
            priceValue: provider.indicativePriceFromLkr == null ? null : Number(provider.indicativePriceFromLkr),
            rating: Number(provider.ratingAverage || 0),
            reviews: Number(provider.reviewCount || 0),
            area: Array.isArray(provider.serviceAreas) && provider.serviceAreas.length ? provider.serviceAreas.join(', ') : 'Sri Lanka',
            description: provider.description || '',
            yearsExperience: provider.yearsExperience,
            initials: (provider.businessName || provider.name || 'HF').slice(0, 2).toUpperCase(),
            tone: tones[index % tones.length],
          })))
          setMessage('')
        })
        .catch(() => {
          if (!active) return
          setProviders([])
          setMessage('Could not load live providers. Please check the connection and try again.')
        })
        .finally(() => { if (active) setLoading(false) })
    }, area.trim() ? 250 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [categoryId, area, minRating, availability])

  const selectedService = services.find((service) => String(service.id) === String(categoryId))
  const serviceName = selectedService?.name || 'All services'
  const filteredProviders = useMemo(() => {
    const rows = providers.filter((provider) => {
      const rating = Number(provider.rating || 0)
      const price = numericPrice(provider)
      return (!minRating || rating >= Number(minRating)) && (price === Infinity || price <= priceLimit)
    })
    return rows.sort((a, b) => {
      if (sort === 'price') return numericPrice(a) - numericPrice(b)
      if (sort === 'experience') return (b.yearsExperience || 0) - (a.yearsExperience || 0)
      return Number(b.rating || 0) - Number(a.rating || 0)
    })
  }, [providers, minRating, priceLimit, sort])

  const pageSize = 4
  const pageCount = Math.max(1, Math.ceil(filteredProviders.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleProviders = filteredProviders.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  function applySearch(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (categoryId) params.set('categoryId', categoryId)
    if (area.trim()) params.set('area', area.trim())
    if (minRating) params.set('minRating', minRating)
    if (availability) params.set('availability', availability)
    onSearch(params.toString())
    setPage(1)
  }

  function clearFilters() {
    setCategoryId('')
    setArea('')
    setMinRating('')
    setAvailability('')
    setPriceLimit(20000)
    setPage(1)
    onSearch('')
  }

  return (
    <div className="results-page">
      <div className="results-search-band">
        <div className="results-title-row">
          <div><p className="results-eyebrow">HOME SERVICES IN SRI LANKA</p><h1>Find the right professional</h1></div>
          <span className="results-trust">{icon('a2b91')} Admin-verified providers</span>
        </div>
        <form className="results-search-form" onSubmit={applySearch}>
          <label className="results-search-field">{icon('8a1ed')}<select aria-label="Service category" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1) }}><option value="">All services</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select>{icon('4fbca', 'results-chevron')}</label>
          <label className="results-search-field">{icon('ddfe2')}<input aria-label="Area" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Area or city, e.g. Colombo 05" /></label>
          <button className="button results-submit" type="submit">{icon('8a1ed')} Search</button>
        </form>
        <div className="results-breadcrumb"><a href="/">Home</a><span>›</span><span>{serviceName}</span>{area.trim() && <><span>›</span><strong>{area}</strong></>}</div>
      </div>

      <div className="results-layout">
        <aside className="results-filters" aria-label="Search filters">
          <div className="filter-heading"><h2>Filters</h2><button type="button" onClick={clearFilters}>Clear all</button></div>
          <fieldset className="filter-group"><legend>Service category</legend>{services.map((service) => <label className="filter-option" key={service.id}><input type="radio" name="category" checked={String(categoryId) === String(service.id)} onChange={() => { setCategoryId(String(service.id)); setPage(1) }} /><span>{service.name}</span></label>)}<label className="filter-option"><input type="radio" name="category" checked={!categoryId} onChange={() => setCategoryId('')} /><span>All services</span></label></fieldset>
          <fieldset className="filter-group"><legend>Minimum rating</legend>{[['4.5', '4.5 and above'], ['4', '4.0 and above'], ['', 'Any rating']].map(([value, label]) => <label className="filter-option" key={label}><input type="radio" name="rating" checked={minRating === value} onChange={() => { setMinRating(value); setPage(1) }} /><span>{label}</span></label>)}</fieldset>
          <div className="filter-group"><label className="filter-legend" htmlFor="price-limit">Maximum indicative price</label><div className="price-readout">Up to <strong>Rs. {priceLimit.toLocaleString()}</strong></div><input id="price-limit" className="price-range" type="range" min="2000" max="20000" step="1000" value={priceLimit} onChange={(event) => { setPriceLimit(Number(event.target.value)); setPage(1) }} /><div className="range-labels"><span>Rs. 2,000</span><span>Rs. 20,000+</span></div></div>
          <fieldset className="filter-group"><legend>Availability</legend>{[['', 'Any time'], ['today', 'Available today']].map(([value, label]) => <label className="filter-option" key={label}><input type="radio" name="availability" checked={availability === value} onChange={() => { setAvailability(value); setPage(1) }} /><span>{label}</span></label>)}</fieldset>
          <button className="button filter-apply" type="button" onClick={applySearch}>Apply filters</button>
        </aside>

        <section className="results-content" aria-label="Provider search results">
          <div className="results-toolbar"><div><h2>{area.trim() ? `${serviceName} near ${area}` : `${serviceName} professionals`}</h2><p>{loading ? 'Searching verified providers…' : `${filteredProviders.length} verified ${filteredProviders.length === 1 ? 'professional' : 'professionals'} found`}</p></div><label className="sort-control"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="rating">Top rated</option><option value="price">Price: low to high</option><option value="experience">Most experienced</option></select></label></div>
          {(message || favouriteError) && <p className="results-status" role="status">{favouriteError || message}</p>}
          <div className="results-workspace">
            <div className="provider-results-list">
              {visibleProviders.map((provider) => (
                <article className="result-provider-card" key={provider.id}>
                  <div className={`result-avatar ${provider.tone}`}>{provider.initials}</div>
                  <div className="result-provider-main">
                    <div className="result-provider-title"><div><h3>{provider.name}</h3><p>{provider.role}</p></div><span className="result-verified">{icon('e1dbb')} Verified</span></div>
                    <div className="result-meta"><span className="result-rating">{icon('ea607')} <strong>{Number(provider.rating || 0).toFixed(1)}</strong></span><span>{reviewCount(provider.reviews).toLocaleString()} reviews</span><i /><span>{provider.yearsExperience ? `${provider.yearsExperience} years’ experience` : 'Trusted local service'}</span></div>
                    <div className="result-provider-bottom"><span>{icon('ddfe2')} {provider.area}</span><strong className="result-price">{provider.price}</strong></div>
                    <div className="result-actions"><button className="button result-outline" type="button" onClick={() => onViewProfile(provider)}>View profile</button><button className="button result-outline" type="button" onClick={async () => { if (session?.user?.role !== 'CUSTOMER') { onLogin(); return } const id=String(provider.id); const saved=favourites.has(id); try { setFavouriteError(''); await api(`/favourites/${encodeURIComponent(id)}`,{method:saved?'DELETE':'POST'}); setFavourites(current=>{const next=new Set(current);if(saved)next.delete(id);else next.add(id);return next}) } catch(error) { setFavouriteError(error.message) } }}>{favourites.has(String(provider.id))?'♥ Saved':'♡ Save'}</button><button className="button result-primary" type="button" onClick={onLogin}>Request a quote</button></div>
                  </div>
                </article>
              ))}
              {!loading && visibleProviders.length === 0 && <div className="results-empty"><h3>No providers match these filters</h3><p>Try widening your service area, rating or price range.</p><button className="button result-outline" type="button" onClick={clearFilters}>Clear filters</button></div>}
              {pageCount > 1 && <nav className="results-pagination" aria-label="Results pages"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>{Array.from({ length: pageCount }, (_, index) => <button type="button" className={currentPage === index + 1 ? 'current' : ''} aria-current={currentPage === index + 1 ? 'page' : undefined} key={index + 1} onClick={() => setPage(index + 1)}>{index + 1}</button>)}<button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</button></nav>}
            </div>

            <aside className="results-map-panel" aria-label="Map preview">
              <div className="map-preview" role="img" aria-label={`Illustrative map preview for ${area || 'Sri Lanka'}`}>
                <span className="map-road road-one" /><span className="map-road road-two" /><span className="map-road road-three" /><span className="map-road road-four" />
                <span className="map-green green-one" /><span className="map-green green-two" />
                <span className="map-place place-one">{area || 'Colombo'}</span><span className="map-place place-two">Nugegoda</span><span className="map-place place-three">Maharagama</span>
                {visibleProviders.slice(0, 4).map((provider, index) => <span className={`map-pin pin-${index + 1}`} key={provider.id}>{index + 1}</span>)}
                <span className="map-zoom">+<br />−</span>
              </div>
              <div className="map-caption"><div><strong>Provider area preview</strong><span>Illustrative map · provider locations are not geocoded</span></div><span className="map-result-count">{visibleProviders.length} shown</span></div>
            </aside>
          </div>
          <p className="results-footnote">Prices shown are indicative where available. Confirm the final scope and price with your chosen provider before booking.</p>
        </section>
      </div>
    </div>
  )
}

export default SearchResults
