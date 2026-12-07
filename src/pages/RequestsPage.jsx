import { useCallback, useEffect, useState } from 'react'
import { bookingApi, categoryApi, quotationApi, requestApi } from '../services/api'

const emptyRequest = {
  serviceCategory: '',
  description: '',
  address: '',
  district: '',
  city: '',
  preferredDateTime: '',
  contactPreference: 'phone',
}

const localDateTime = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function RequestsPage({ user, onNavigate }) {
  const isProvider = user.role === 'serviceProvider'
  const [categories, setCategories] = useState([])
  const [requests, setRequests] = useState([])
  const [form, setForm] = useState(emptyRequest)
  const [editingId, setEditingId] = useState('')
  const [quoteRequestId, setQuoteRequestId] = useState('')
  const [quoteForm, setQuoteForm] = useState({ proposedPrice: '', workScope: '', availableDateTime: '', notes: '' })
  const [requestQuotes, setRequestQuotes] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async (isActive = () => true) => {
    const [requestResponse, categoryResponse] = await Promise.all([
      isProvider ? requestApi.open() : requestApi.mine(),
      categoryApi.list(),
    ])
    if (!isActive()) return
    setRequests(requestResponse.requests || [])
    setCategories(categoryResponse.categories || [])
  }, [isProvider])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        await loadData(() => active)
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    load()
    return () => { active = false }
  }, [loadData])

  const updateForm = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const updateQuoteForm = (event) => {
    const { name, value } = event.target
    setQuoteForm((current) => ({ ...current, [name]: value }))
  }

  const submitRequest = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
    const payload = {
      ...form,
      preferredDateTime: form.preferredDateTime
        ? new Date(form.preferredDateTime).toISOString()
        : undefined,
    }

    try {
      if (editingId) {
        await requestApi.update(editingId, payload)
        setNotice('Your service request was updated.')
      } else {
        await requestApi.create(payload)
        setNotice('Your service request was submitted.')
      }
      setForm(emptyRequest)
      setEditingId('')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const editRequest = (request) => {
    setEditingId(request._id)
    setForm({
      serviceCategory: request.serviceCategory?._id || request.serviceCategory || '',
      description: request.description || '',
      address: request.address || '',
      district: request.district || '',
      city: request.city || '',
      preferredDateTime: localDateTime(request.preferredDateTime),
      contactPreference: request.contactPreference || 'phone',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelRequest = async (requestId) => {
    setError('')
    setNotice('')
    try {
      await requestApi.cancel(requestId)
      setNotice('Your service request was cancelled.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const showQuotes = async (requestId) => {
    setError('')
    try {
      const response = await quotationApi.forRequest(requestId)
      setRequestQuotes((current) => ({ ...current, [requestId]: response.quotations || [] }))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const acceptQuote = async (quotationId) => {
    setError('')
    try {
      await bookingApi.acceptQuotation(quotationId)
      setNotice('Quotation accepted. Your booking is confirmed.')
      await loadData()
      onNavigate('bookings')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const submitQuote = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
    try {
      await quotationApi.create({
        serviceRequest: quoteRequestId,
        proposedPrice: Number(quoteForm.proposedPrice),
        workScope: quoteForm.workScope,
        availableDateTime: quoteForm.availableDateTime
          ? new Date(quoteForm.availableDateTime).toISOString()
          : undefined,
        notes: quoteForm.notes,
      })
      setNotice('Your quotation was sent to the customer.')
      setQuoteRequestId('')
      setQuoteForm({ proposedPrice: '', workScope: '', availableDateTime: '', notes: '' })
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isProvider ? 'Find new work' : 'Your home projects'}</p>
          <h1>{isProvider ? 'Open service requests' : 'Service requests'}</h1>
          <p className="muted">
            {isProvider
              ? 'Browse customer requests and send a clear quotation.'
              : 'Describe the work you need and review provider quotations.'}
          </p>
        </div>
        <span className="count-chip">{requests.length} {isProvider ? 'open' : 'requests'}</span>
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="inline-success" role="status">{notice}</p>}

      {!isProvider && (
        <form className="panel form-panel" onSubmit={submitRequest}>
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">{editingId ? 'Make changes' : 'Start a project'}</p>
              <h2>{editingId ? 'Edit service request' : 'Tell us what you need'}</h2>
            </div>
            {editingId && (
              <button
                type="button"
                className="button button-quiet"
                onClick={() => { setEditingId(''); setForm(emptyRequest) }}
              >
                Cancel editing
              </button>
            )}
          </div>
          <div className="form-grid form-grid-two">
            <label className="field">
              Service category
              <select name="serviceCategory" value={form.serviceCategory} onChange={updateForm} required>
                <option value="">Choose a service</option>
                {categories.map((category) => (
                  <option value={category._id} key={category._id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Preferred contact
              <select name="contactPreference" value={form.contactPreference} onChange={updateForm}>
                <option value="phone">Phone</option>
                <option value="email">Email</option>
                <option value="message">Message</option>
              </select>
            </label>
            <label className="field">
              District
              <input name="district" value={form.district} onChange={updateForm} placeholder="e.g. Colombo" />
            </label>
            <label className="field">
              City
              <input name="city" value={form.city} onChange={updateForm} placeholder="e.g. Nugegoda" />
            </label>
            <label className="field">
              Address
              <input name="address" value={form.address} onChange={updateForm} placeholder="Street or neighborhood" />
            </label>
            <label className="field">
              Preferred date and time
              <input
                type="datetime-local"
                name="preferredDateTime"
                value={form.preferredDateTime}
                onChange={updateForm}
              />
            </label>
          </div>
          <label className="field">
            Project details
            <textarea
              name="description"
              value={form.description}
              onChange={updateForm}
              placeholder="Describe the job, any materials needed, and other helpful details."
              required
            />
          </label>
          <button className="button button-primary" type="submit" disabled={loading}>
            {loading ? 'Saving…' : editingId ? 'Save changes' : 'Submit request'}
          </button>
        </form>
      )}

      {isProvider && quoteRequestId && (
        <form className="panel form-panel" onSubmit={submitQuote}>
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">Respond to customer</p>
              <h2>Prepare a quotation</h2>
            </div>
            <button type="button" className="button button-quiet" onClick={() => setQuoteRequestId('')}>
              Close
            </button>
          </div>
          <div className="form-grid form-grid-two">
            <label className="field">
              Proposed price (LKR)
              <input
                type="number"
                min="0"
                step="0.01"
                name="proposedPrice"
                value={quoteForm.proposedPrice}
                onChange={updateQuoteForm}
                required
              />
            </label>
            <label className="field">
              Available date and time
              <input
                type="datetime-local"
                name="availableDateTime"
                value={quoteForm.availableDateTime}
                onChange={updateQuoteForm}
              />
            </label>
          </div>
          <label className="field">
            Work scope
            <textarea
              name="workScope"
              value={quoteForm.workScope}
              onChange={updateQuoteForm}
              placeholder="Explain what is included in your quotation."
              required
            />
          </label>
          <label className="field">
            Additional notes
            <textarea name="notes" value={quoteForm.notes} onChange={updateQuoteForm} />
          </label>
          <button className="button button-primary" type="submit" disabled={loading}>Send quotation</button>
        </form>
      )}

      <div className="request-list">
        {requests.map((request) => (
          <article className="panel request-card" key={request._id}>
            <div className="request-card-heading">
              <div>
                <span className={`status-pill status-${request.status}`}>{request.status}</span>
                <h2>{request.serviceCategory?.name || 'Service request'}</h2>
              </div>
              <small className="muted">{new Date(request.createdAt).toLocaleDateString()}</small>
            </div>
            <p>{request.description}</p>
            <div className="request-meta">
              {request.city || request.district ? <span>⌖ { [request.city, request.district].filter(Boolean).join(', ') }</span> : null}
              {request.address && <span>{request.address}</span>}
              {request.preferredDateTime && (
                <span>Preferred: {new Date(request.preferredDateTime).toLocaleString()}</span>
              )}
            </div>
            <div className="inline-actions">
              {isProvider ? (
                <button className="button button-primary button-small" type="button" onClick={() => setQuoteRequestId(request._id)}>
                  Send a quote
                </button>
              ) : (
                <>
                  {['draft', 'open'].includes(request.status) && (
                    <button className="button button-secondary button-small" type="button" onClick={() => editRequest(request)}>
                      Edit
                    </button>
                  )}
                  {!['cancelled', 'booked', 'expired'].includes(request.status) && (
                    <button className="button button-danger button-small" type="button" onClick={() => cancelRequest(request._id)}>
                      Cancel request
                    </button>
                  )}
                  {['quoted', 'open'].includes(request.status) && (
                    <button className="button button-secondary button-small" type="button" onClick={() => showQuotes(request._id)}>
                      View quotations
                    </button>
                  )}
                </>
              )}
            </div>

            {requestQuotes[request._id] && (
              <div className="quotation-list">
                <h3>Provider quotations</h3>
                {requestQuotes[request._id].map((quote) => (
                  <div className="quotation-row" key={quote._id}>
                    <div>
                      <strong>{quote.provider?.fullName || 'Service provider'}</strong>
                      <p>{quote.workScope}</p>
                      <small>{quote.currency || 'LKR'} {Number(quote.proposedPrice).toLocaleString()}</small>
                    </div>
                    <div className="quotation-row-actions">
                      <span className={`status-pill status-${quote.status}`}>{quote.status}</span>
                      {['submitted', 'revised'].includes(quote.status) && (
                        <button className="button button-primary button-small" type="button" onClick={() => acceptQuote(quote._id)}>
                          Accept
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {!requestQuotes[request._id].length && <p className="empty-state">No quotations yet.</p>}
              </div>
            )}
          </article>
        ))}
        {!requests.length && (
          <p className="empty-state">
            {isProvider ? 'There are no open service requests right now.' : 'You have not submitted any service requests yet.'}
          </p>
        )}
      </div>
    </section>
  )
}

export default RequestsPage
