import { useEffect, useState } from 'react'
import { adminApi, categoryApi, reviewApi } from '../services/api'

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'verifications', label: 'Provider verification' },
  { id: 'categories', label: 'Categories' },
  { id: 'complaints', label: 'Complaints' },
  { id: 'users', label: 'User access' },
  { id: 'reviews', label: 'Review moderation' },
  { id: 'activity', label: 'Audit activity' },
]

const emptyCategory = { name: '', description: '', displayOrder: 0, isActive: true }

function AdminPage() {
  const [activeTab, setActiveTab] = useState('overview')
  const [summary, setSummary] = useState({})
  const [providers, setProviders] = useState([])
  const [categories, setCategories] = useState([])
  const [complaints, setComplaints] = useState([])
  const [reviews, setReviews] = useState([])
  const [events, setEvents] = useState([])
  const [users, setUsers] = useState([])
  const [verificationDrafts, setVerificationDrafts] = useState({})
  const [complaintDrafts, setComplaintDrafts] = useState({})
  const [reviewDrafts, setReviewDrafts] = useState({})
  const [categoryForm, setCategoryForm] = useState(emptyCategory)
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [userForm, setUserForm] = useState({ id: '', role: 'customer', accountStatus: 'active' })
  const [userSearch, setUserSearch] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = async () => {
    const [dashboardResponse, verificationResponse, categoryResponse, complaintResponse, reviewResponse, eventResponse, userResponse] =
      await Promise.all([
        adminApi.dashboard(),
        adminApi.verifications(),
        adminApi.categories(),
        adminApi.complaints(),
        adminApi.reviews(),
        adminApi.auditEvents(),
        adminApi.users(),
      ])

    setSummary(dashboardResponse.summary || {})
    setProviders(verificationResponse.providers || [])
    setCategories(categoryResponse.categories || [])
    setComplaints(complaintResponse.complaints || [])
    setReviews(reviewResponse.reviews || [])
    setEvents(eventResponse.events || [])
    setUsers(userResponse.users || [])
  }

  useEffect(() => {
    let active = true
    loadData().catch((requestError) => {
      if (active) setError(requestError.message)
    })
    return () => { active = false }
  }, [])

  const runAction = async (key, action, successMessage) => {
    setError('')
    setNotice('')
    setPending(key)
    try {
      await action()
      await loadData()
      setNotice(successMessage)
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setPending('')
    }
  }

  const updateDraft = (setter, id, field, value) => {
    setter((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }))
  }

  const submitVerification = (provider) => {
    const draft = verificationDrafts[provider._id] || {}
    const status = draft.status
    const reason = draft.reason || provider.providerProfile?.verificationDecisionReason || ''
    if (!status || reason.trim().length < 3) {
      setError('Choose a verification decision and provide a reason of at least three characters.')
      return Promise.resolve(false)
    }
    return runAction(
      `provider-${provider._id}`,
      () => adminApi.reviewVerification(provider._id, { status, reason }),
      `Verification updated for ${provider.fullName}.`,
    )
  }

  const saveCategory = async (event) => {
    event.preventDefault()
    const saved = await runAction(
      'category',
      () => editingCategoryId
        ? categoryApi.update(editingCategoryId, {
          ...categoryForm,
          displayOrder: Number(categoryForm.displayOrder),
        })
        : categoryApi.create({
          name: categoryForm.name,
          description: categoryForm.description,
          displayOrder: Number(categoryForm.displayOrder),
        }),
      editingCategoryId ? 'Category updated.' : 'Category created.',
    )
    if (saved) {
      setCategoryForm(emptyCategory)
      setEditingCategoryId('')
    }
  }

  const deactivateCategory = (categoryId) => runAction(
    `category-${categoryId}`,
    () => categoryApi.deactivate(categoryId),
    'Category deactivated.',
  )

  const activateCategory = (categoryId) => runAction(
    `category-${categoryId}`,
    () => categoryApi.update(categoryId, { isActive: true }),
    'Category activated.',
  )

  const updateComplaint = (complaint) => {
    const draft = complaintDrafts[complaint._id] || {}
    return runAction(
      `complaint-${complaint._id}`,
      () => adminApi.updateComplaint(complaint._id, {
        status: draft.status || complaint.status,
        adminNotes: draft.adminNotes ?? complaint.adminNotes ?? '',
        resolutionOutcome: draft.resolutionOutcome ?? complaint.resolutionOutcome ?? '',
      }),
      'Complaint updated.',
    )
  }

  const manageUser = (event) => {
    event.preventDefault()
    return runAction(
      'user',
      () => adminApi.manageUser(userForm.id, {
        role: userForm.role,
        accountStatus: userForm.accountStatus,
      }),
      'User access updated.',
    )
  }

  const searchUsers = async (event) => {
    event.preventDefault()
    setError('')
    setPending('user-search')
    try {
      const response = await adminApi.users({ search: userSearch })
      setUsers(response.users || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending('')
    }
  }

  const moderateReview = (review) => {
    const draft = reviewDrafts[review._id] || {}
    return runAction(
      `review-${review._id}`,
      () => reviewApi.moderate(review._id, {
        moderationStatus: draft.moderationStatus || review.moderationStatus,
        adminNotes: draft.adminNotes ?? review.adminNotes ?? '',
      }),
      'Review moderation saved.',
    )
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">HomeFix operations</p>
          <h1>Administrator workspace</h1>
          <p className="muted">Review activity and keep the marketplace running smoothly.</p>
        </div>
        <button className="button button-secondary" type="button" onClick={() => runAction('refresh', loadData, 'Dashboard refreshed.')}>
          Refresh data
        </button>
      </div>

      {error && <p className="inline-error" role="alert">{error}</p>}
      {notice && <p className="inline-success" role="status">{notice}</p>}

      <nav className="admin-tabs" aria-label="Administrator sections">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.id}
            className={activeTab === tab.id ? 'active' : ''}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <div className="admin-overview">
          <div className="admin-stat-grid">
            {Object.entries(summary).map(([label, value]) => (
              <article className="panel admin-stat" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}
            {!Object.keys(summary).length && <p className="empty-state">Dashboard metrics are loading.</p>}
          </div>
          <div className="panel admin-summary-note">
            <h2>Marketplace health</h2>
            <p>Review provider applications, customer reports, and recent activity from the sections above.</p>
            <button type="button" className="text-button" onClick={() => setActiveTab('verifications')}>
              Review provider applications →
            </button>
          </div>
        </div>
      )}

      {activeTab === 'verifications' && (
        <div className="admin-record-list">
          {providers.map((provider) => {
            const draft = verificationDrafts[provider._id] || {}
            const profile = provider.providerProfile || {}
            return (
              <article className="panel admin-record" key={provider._id}>
                <div className="request-card-heading">
                  <div>
                    <span className={`status-pill status-${profile.verificationStatus || 'pending'}`}>
                      {(profile.verificationStatus || 'pending').replace('_', ' ')}
                    </span>
                    <h2>{provider.fullName}</h2>
                  </div>
                  <small className="muted">{provider.email}</small>
                </div>
                <div className="admin-record-details">
                  <span><strong>Phone:</strong> {provider.phone}</span>
                  <span><strong>Areas:</strong> {profile.serviceAreas?.join(', ') || 'Not provided'}</span>
                  <span><strong>Experience:</strong> {profile.experience || 0} years</span>
                  <span><strong>Description:</strong> {profile.description || 'Not provided'}</span>
                  {profile.verificationDecisionReason && (
                    <span><strong>Previous decision:</strong> {profile.verificationDecisionReason}</span>
                  )}
                </div>
                <div className="admin-record-actions">
                  <label className="field">
                    Decision
                    <select
                      value={draft.status || ''}
                      onChange={(event) => updateDraft(setVerificationDrafts, provider._id, 'status', event.target.value)}
                    >
                      <option value="">Choose a decision</option>
                      <option value="approved">Approve</option>
                      <option value="rejected">Reject</option>
                      <option value="changes_requested">Request changes</option>
                    </select>
                  </label>
                  <label className="field">
                    Decision reason (required)
                    <input
                      value={draft.reason ?? profile.verificationDecisionReason ?? ''}
                      onChange={(event) => updateDraft(setVerificationDrafts, provider._id, 'reason', event.target.value)}
                      minLength="3"
                    />
                  </label>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={pending === `provider-${provider._id}`}
                    onClick={() => submitVerification(provider)}
                  >
                    Save decision
                  </button>
                </div>
              </article>
            )
          })}
          {!providers.length && <p className="empty-state">No provider applications found.</p>}
        </div>
      )}

      {activeTab === 'categories' && (
        <div className="admin-two-column">
          <form className="panel form-panel" onSubmit={saveCategory}>
            <div>
              <p className="eyebrow">{editingCategoryId ? 'Edit service' : 'Add to the catalog'}</p>
              <h2>{editingCategoryId ? 'Update category' : 'Create category'}</h2>
            </div>
            <label className="field">
              Name
              <input
                value={categoryForm.name}
                onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))}
                minLength="2"
                required
              />
            </label>
            <label className="field">
              Description
              <textarea
                value={categoryForm.description}
                onChange={(event) => setCategoryForm((current) => ({ ...current, description: event.target.value }))}
              />
            </label>
            <label className="field">
              Display order
              <input
                type="number"
                value={categoryForm.displayOrder}
                onChange={(event) => setCategoryForm((current) => ({ ...current, displayOrder: event.target.value }))}
              />
            </label>
            {editingCategoryId && (
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={categoryForm.isActive}
                  onChange={(event) => setCategoryForm((current) => ({ ...current, isActive: event.target.checked }))}
                />
                Category is active
              </label>
            )}
            <div className="inline-actions">
              <button className="button button-primary" type="submit" disabled={pending === 'category'}>
                {editingCategoryId ? 'Save category' : 'Create category'}
              </button>
              {editingCategoryId && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => { setEditingCategoryId(''); setCategoryForm(emptyCategory) }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="admin-record-list">
            {categories.map((category) => (
              <article className="panel category-admin-card" key={category._id}>
                <div>
                  <strong>{category.name}</strong>
                  <span className={`status-pill status-${category.isActive ? 'approved' : 'cancelled'}`}>
                    {category.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <p>{category.description || 'No description'}</p>
                  <small>Display order: {category.displayOrder}</small>
                </div>
                <div className="inline-actions">
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    onClick={() => {
                      setEditingCategoryId(category._id)
                      setCategoryForm({
                        name: category.name,
                        description: category.description || '',
                        displayOrder: category.displayOrder || 0,
                        isActive: category.isActive,
                      })
                    }}
                  >
                    Edit
                  </button>
                  {category.isActive ? (
                    <button
                      className="button button-danger button-small"
                      type="button"
                      disabled={pending === `category-${category._id}`}
                      onClick={() => deactivateCategory(category._id)}
                    >
                      Deactivate
                    </button>
                  ) : (
                    <button
                      className="button button-primary button-small"
                      type="button"
                      disabled={pending === `category-${category._id}`}
                      onClick={() => activateCategory(category._id)}
                    >
                      Activate
                    </button>
                  )}
                </div>
              </article>
            ))}
            {!categories.length && <p className="empty-state">No active categories found.</p>}
          </div>
        </div>
      )}

      {activeTab === 'complaints' && (
        <div className="admin-record-list">
          {complaints.map((complaint) => {
            const draft = complaintDrafts[complaint._id] || {}
            return (
              <article className="panel admin-record" key={complaint._id}>
                <div className="request-card-heading">
                  <div>
                    <span className={`status-pill status-${complaint.status}`}>{complaint.status}</span>
                    <h2>{complaint.reason}</h2>
                  </div>
                  <small className="muted">Reported by {complaint.reporter?.fullName || 'customer'}</small>
                </div>
                <p>{complaint.description}</p>
                <div className="admin-record-actions">
                  <label className="field">
                    Status
                    <select
                      value={draft.status || complaint.status}
                      onChange={(event) => updateDraft(setComplaintDrafts, complaint._id, 'status', event.target.value)}
                    >
                      <option value="open">Open</option>
                      <option value="underReview">Under review</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                  </label>
                  <label className="field">
                    Admin notes
                    <textarea
                      value={draft.adminNotes ?? complaint.adminNotes ?? ''}
                      onChange={(event) => updateDraft(setComplaintDrafts, complaint._id, 'adminNotes', event.target.value)}
                    />
                  </label>
                  <label className="field">
                    Resolution outcome
                    <textarea
                      value={draft.resolutionOutcome ?? complaint.resolutionOutcome ?? ''}
                      onChange={(event) => updateDraft(setComplaintDrafts, complaint._id, 'resolutionOutcome', event.target.value)}
                    />
                  </label>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={pending === `complaint-${complaint._id}`}
                    onClick={() => updateComplaint(complaint)}
                  >
                    Save complaint
                  </button>
                </div>
              </article>
            )
          })}
          {!complaints.length && <p className="empty-state">There are no complaints to review.</p>}
        </div>
      )}

      {activeTab === 'users' && (
        <div className="admin-users-layout">
          <section>
            <form className="panel user-search-form" onSubmit={searchUsers}>
              <label className="field">
                Search users
                <input
                  type="search"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                  placeholder="Name or email"
                />
              </label>
              <button className="button button-secondary" type="submit" disabled={pending === 'user-search'}>
                {pending === 'user-search' ? 'Searching…' : 'Search'}
              </button>
            </form>
            <div className="admin-record-list user-results">
              {users.map((listedUser) => (
                <article className="panel user-result-card" key={listedUser._id}>
                  <div>
                    <strong>{listedUser.fullName}</strong>
                    <span>{listedUser.email}</span>
                    <small>{listedUser.role} · {listedUser.accountStatus}</small>
                  </div>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    onClick={() => setUserForm({
                      id: listedUser._id,
                      role: listedUser.role,
                      accountStatus: listedUser.accountStatus,
                    })}
                  >
                    Edit access
                  </button>
                </article>
              ))}
              {!users.length && <p className="empty-state">No users match the search.</p>}
            </div>
          </section>

          <form className="panel form-panel admin-user-form" onSubmit={manageUser}>
            <div>
              <p className="eyebrow">Account access</p>
              <h2>Update a user</h2>
              <p className="muted">Select a user, then change their role or account status.</p>
            </div>
            <label className="field">
              User ID
              <input
                value={userForm.id}
                onChange={(event) => setUserForm((current) => ({ ...current, id: event.target.value }))}
                required
              />
            </label>
            <div className="form-grid form-grid-two">
              <label className="field">
                Role
                <select
                  value={userForm.role}
                  onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value }))}
                >
                  <option value="customer">Customer</option>
                  <option value="serviceProvider">Service provider</option>
                </select>
              </label>
              <label className="field">
                Account status
                <select
                  value={userForm.accountStatus}
                  onChange={(event) => setUserForm((current) => ({ ...current, accountStatus: event.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="deactivated">Deactivated</option>
                </select>
              </label>
            </div>
            <button className="button button-primary" type="submit" disabled={pending === 'user'}>
              {pending === 'user' ? 'Updating…' : 'Update account'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="admin-record-list">
          {reviews.map((review) => {
            const draft = reviewDrafts[review._id] || {}
            return (
              <article className="panel admin-record" key={review._id}>
                <div className="request-card-heading">
                  <div>
                    <span className={`status-pill status-${review.moderationStatus}`}>{review.moderationStatus}</span>
                    <h2>{review.rating} ★ · {review.provider?.fullName || 'Provider'}</h2>
                  </div>
                  <small className="muted">By {review.customer?.fullName || 'customer'}</small>
                </div>
                <p>{review.comment || 'No written comment.'}</p>
                <div className="admin-record-actions">
                  <label className="field">
                    Moderation
                    <select
                      value={draft.moderationStatus || review.moderationStatus}
                      onChange={(event) => updateDraft(setReviewDrafts, review._id, 'moderationStatus', event.target.value)}
                    >
                      <option value="approved">Approved</option>
                      <option value="hidden">Hidden</option>
                      <option value="flagged">Flagged</option>
                    </select>
                  </label>
                  <label className="field">
                    Admin notes
                    <input
                      value={draft.adminNotes ?? review.adminNotes ?? ''}
                      onChange={(event) => updateDraft(setReviewDrafts, review._id, 'adminNotes', event.target.value)}
                    />
                  </label>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={pending === `review-${review._id}`}
                    onClick={() => moderateReview(review)}
                  >
                    Save moderation
                  </button>
                </div>
              </article>
            )
          })}
          {!reviews.length && <p className="empty-state">There are no reviews to moderate.</p>}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="admin-record-list">
          {events.map((event) => (
            <article className="panel audit-card" key={event._id}>
              <div>
                <strong>{event.action}</strong>
                <span>{event.actor?.fullName || 'Administrator'} · {event.actor?.email || ''}</span>
                <small>{new Date(event.createdAt).toLocaleString()}</small>
              </div>
              <span className="muted">
                {event.relatedEntityType ? `${event.relatedEntityType} · ${event.relatedEntityId || ''}` : ''}
              </span>
            </article>
          ))}
          {!events.length && <p className="empty-state">No audit activity has been recorded.</p>}
        </div>
      )}
    </section>
  )
}

export default AdminPage
