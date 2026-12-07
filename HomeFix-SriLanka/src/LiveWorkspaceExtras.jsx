import { useCallback, useEffect, useState } from 'react'
import { api, fetchPrivateAsset, jsonBody } from './api'

const titleCase = (value = '') => String(value).replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
const when = (value) => value ? new Date(value).toLocaleString() : '—'
const label = (row) => row?.businessName || row?.name || row?.title || row?.description?.split?.('\n')[0] || row?.email || row?.id || 'HomeFix record'

function Title({ eyebrow, title, text, action }) { return <div className="ws-page-title"><div><span className="ws-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div>{action}</div> }
function Button({ children, secondary = false, className = '', ...props }) {
  const classes = ['ws-button', secondary ? 'secondary' : '', className].filter(Boolean).join(' ')
  return <button className={classes} {...props}>{children}</button>
}
function Notice({ error, info }) { return error ? <p className="ws-live-error" role="alert">{error}</p> : info ? <p className="ws-live-hint" role="status">{info}</p> : null }
function useLoad(path) {
  const [data, setData] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(true)
  const reload = useCallback(() => { setBusy(true); setError(''); return api(path).then(setData).catch((e) => setError(e.message)).finally(() => setBusy(false)) }, [path])
  useEffect(() => {
    let active = true
    api(path).then((result) => { if (active) setData(result) }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [path])
  return { data, error, busy, reload, setData, setError }
}
function Records({ rows, busy, error, columns, empty = 'Nothing to show yet.' }) {
  if (busy) return <section className="ws-card">Loading from HomeFix…</section>
  if (error) return <section className="ws-card" role="alert">{error}</section>
  if (!rows?.length) return <section className="ws-card ws-live-empty">{empty}</section>
  return <section className="ws-card"><div className="ws-table-wrap"><table className="ws-table"><thead><tr>{columns.map((column) => <th key={column.key}>{column.name}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id || row._id || index}>{columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : String(row[column.key] ?? '—')}</td>)}</tr>)}</tbody></table></div></section>
}

export function LiveWorkspaceExtras({ route, onNavigate, search = '', user }) {
  if (route === '/customer/favourites' || route === '/customer/favorites') return <Favourites onNavigate={onNavigate}/>
  if (route.endsWith('/notifications')) return <Notifications/>
  if (route === '/customer/settings') return <CustomerSettings/>
  if (route === '/customer/report') return <ComplaintForm/>
  if (route === '/customer/dashboard') return <CustomerHome/>
  if (route === '/customer/history') return <CustomerHistory/>
  if (route === '/customer/review') return <CustomerReviews search={search}/>
  if (route === '/provider/dashboard') return <ProviderHome onNavigate={onNavigate} user={user}/>
  if (route === '/customer/messages' || route === '/provider/messages') return <BookingMessages search={search}/>
  if (route === '/provider/profile') return <ProviderProfileEditor route={route}/>
  if (route === '/provider/verification') return <ProviderVerification onNavigate={onNavigate}/>
  if (route === '/provider/availability') return <ProviderAvailability/>
  if (route === '/provider/account') return <ProviderAccount/>
  if (route === '/provider/job-status') return <JobStatus/>
  if (route === '/provider/reviews') return <ProviderReviews/>
  if (route === '/admin/dashboard') return <AdminDashboard onNavigate={onNavigate}/>
  if (route === '/admin/complaints/detail') return <AdminComplaintDetail search={search} onNavigate={onNavigate}/>
  if (route.startsWith('/admin/')) return <AdminScreen key={route} route={route} onNavigate={onNavigate} search={search}/>
  return null
}

function ProviderHome({onNavigate,user}){
  const [jobQuery,setJobQuery]=useState('')
  const bookings=useLoad('/bookings/mine')
  const quotes=useLoad('/provider/quotations')
  const jobs=useLoad('/provider/requests')
  const profile=useLoad('/providers/profile/me')
  useEffect(()=>{const timer=window.setInterval(()=>profile.reload(),30000);return()=>window.clearInterval(timer)},[profile.reload])
  const bs=Array.isArray(bookings.data)?bookings.data:[]
  const qs=Array.isArray(quotes.data)?quotes.data:[]
  const jobRows=Array.isArray(jobs.data)?jobs.data:[]
  const visibleJobs=jobRows.filter(request=>`${label(request)} ${request.area||''}`.toLowerCase().includes(jobQuery.trim().toLowerCase()))
  const activeBookings=bs.filter(item=>!['COMPLETED','CANCELLED','DISPUTED'].includes(item.status))
  const waitingQuotes=qs.filter(item=>item.status==='ACTIVE')
  const nextBooking=[...activeBookings].sort((a,b)=>new Date(a.quotation?.proposedDateTime||a.preferredDateTime||0)-new Date(b.quotation?.proposedDateTime||b.preferredDateTime||0))[0]
  const firstName=user?.displayName?.split(/\s+/)[0]||'there'
  const appointment=nextBooking?.quotation?.proposedDateTime||nextBooking?.preferredDateTime
  const hour=new Date().getHours()
  const greeting=hour<12?'morning':hour<17?'afternoon':'evening'
  const profileStatus=profile.data?.verificationStatus
  const verificationLabel=profileStatus==='APPROVED'?'Approved':profileStatus==='PENDING'?'In review':profileStatus==='CHANGES_REQUESTED'?'Update needed':profileStatus==='REJECTED'?'Rejected':'Not set up'
  const heroStatus=profile.busy?'Checking status':verificationLabel
  const heroStatusClass=profileStatus==='APPROVED'?'is-approved':profileStatus==='PENDING'?'is-pending':profileStatus==='REJECTED'?'is-attention':'is-setup'
  const profileId=profile.data?.id||profile.data?._id
  const submitJobSearch=(event)=>{event.preventDefault();onNavigate(`/provider/jobs${jobQuery.trim()?`?q=${encodeURIComponent(jobQuery.trim())}`:''}`)}
  return <div className="ws-customer-dashboard ws-provider-dashboard">
    <section className="ws-customer-hero ws-provider-dashboard-heading" aria-labelledby="provider-dashboard-title"><div className="ws-customer-hero-copy"><span className="ws-customer-hero-eyebrow"><i/> YOUR PROVIDER DASHBOARD</span><h1 id="provider-dashboard-title">Good {greeting}, {firstName}</h1><p>Find the right local jobs, manage your schedule, and keep your customers up to date.</p><div className="ws-customer-hero-actions"><button className="ws-button" onClick={()=>profileStatus==='APPROVED'&&profileId?onNavigate(`/providers/${encodeURIComponent(profileId)}`):onNavigate('/provider/profile')}>{profileStatus==='APPROVED'?'View public profile':'Complete your profile'} <span aria-hidden="true">→</span></button><button type="button" onClick={()=>onNavigate('/provider/availability')}>Manage availability <span aria-hidden="true">→</span></button></div></div><div className="ws-customer-hero-art"><img className="ws-customer-hero-photo ws-provider-hero-photo" src="/images/provider-dashboard-engineer.png" alt=""/><button type="button" className={`ws-customer-hero-glass-tag ws-provider-hero-status ${heroStatusClass}`} onClick={()=>onNavigate('/provider/verification')} aria-label={`Profile verification: ${heroStatus}. View verification details.`}><span aria-hidden="true">{profileStatus==='APPROVED'?'✓':'•'}</span><div><b>{heroStatus}</b><small>{profileStatus==='APPROVED'?'Visible to customers':'View verification details'}</small></div></button></div></section>
    <Notice error={bookings.error||quotes.error||(profileStatus==='APPROVED'?jobs.error:'')}/>
    {!profile.busy&&profile.data&&profileStatus==='APPROVED'&&<section className="ws-provider-profile-notice is-approved"><span aria-hidden="true">✓</span><div><b>Your service provider profile has been approved</b><p>Your profile is active and visible to customers. You can now receive matching service requests.</p></div><button className="ws-link" onClick={()=>onNavigate('/provider/verification')}>View approval details →</button></section>}
    {!profile.busy&&(!profile.data||profileStatus!=='APPROVED')&&<section className={`ws-provider-profile-notice ${profileStatus==='REJECTED'?'is-error':''}`}><span aria-hidden="true">{profile.data?profileStatus==='PENDING'?'◷':'!':'→'}</span><div><b>{profile.data?profileStatus==='PENDING'?'Your profile was submitted and is under review':profileStatus==='CHANGES_REQUESTED'?'A review decision needs your attention':profileStatus==='REJECTED'?'Your profile was rejected':'Your profile needs attention':'Finish setting up your provider profile'}</b><p>{profile.data?profileStatus==='PENDING'?'Your application details are saved. HomeFix will notify you when a decision is made.':profileStatus==='CHANGES_REQUESTED'?'Review the decision details. You can submit another application only if the current request is rejected.':profileStatus==='REJECTED'?'Review the rejection reason and update your application before resubmitting.':'Open your profile and add your services, service areas and verification evidence.':'Add your business details, services and service areas so HomeFix can match you with jobs.'}</p></div><button className="ws-link" onClick={()=>onNavigate(profile.data?'/provider/verification':'/provider/profile')}>{profileStatus==='PENDING'?'View submission':'View details'} →</button></section>}
    <section className="ws-provider-search-panel ws-customer-search-panel" aria-labelledby="provider-search-title"><div className="ws-provider-search-intro"><span className="ws-provider-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4 4"/></svg></span><div><span className="ws-eyebrow">FIND YOUR NEXT JOB</span><h2 id="provider-search-title">Search customer requests</h2><p>Find open jobs by service, job details, or location.</p></div></div><form className="ws-provider-search-form" onSubmit={submitJobSearch}><label className="ws-provider-search-input"><span className="ws-sr-only">Search by service, job details, or location</span><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4 4"/></svg><input type="search" placeholder="e.g. plumbing, leaking tap, or Colombo" value={jobQuery} onChange={event=>setJobQuery(event.target.value)}/>{jobQuery&&<button type="button" aria-label="Clear search" onClick={()=>setJobQuery('')}>×</button>}</label><button className="ws-button" type="submit">Search requests <span aria-hidden="true">→</span></button></form><div className="ws-provider-search-foot"><span><i aria-hidden="true"/>{jobs.busy?'Checking your matches':jobQuery.trim()?`${visibleJobs.length} ${visibleJobs.length===1?'request':'requests'} match your search`: `${jobRows.length} open ${jobRows.length===1?'request':'requests'} matched to your services and areas`}</span><span>Customer contact details stay private until booking.</span></div></section>
    <div className="ws-provider-stats"><button onClick={()=>onNavigate('/provider/jobs')}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg></span><span>Open job requests</span><b>{jobs.busy?'—':jobRows.length}</b><small>Matched to your services and area</small><i>↗</i></button><button onClick={()=>onNavigate('/provider/quotations')}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM15 3v5h5M9 12h7M9 16h7"/></svg></span><span>Quotes awaiting reply</span><b>{quotes.busy?'—':waitingQuotes.length}</b><small>Waiting for customers</small><i>↗</i></button><button onClick={()=>onNavigate('/provider/bookings')}><span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h6"/></svg></span><span>Active bookings</span><b>{bookings.busy?'—':activeBookings.length}</b><small>{appointment?`Next visit ${when(appointment)}`:'No upcoming visits'}</small><i>↗</i></button><button onClick={()=>onNavigate('/provider/verification')}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 19 6v5c0 4.5-2.8 7.7-7 10-4.2-2.3-7-5.5-7-10V6zM9 12l2 2 4-4"/></svg></span><span>Profile verification</span><b className="ws-provider-stat-value-text">{profile.busy?'Checking':verificationLabel}</b><small>{profileStatus==='APPROVED'?'Visible to customers':profileStatus==='PENDING'?'Awaiting HomeFix review':'Required to receive matched jobs'}</small><i>&#8599;</i></button></div>
    <div className="ws-provider-dashboard-grid"><section className="ws-card ws-provider-jobs"><div className="ws-card-head"><div><span className="ws-eyebrow">OPPORTUNITIES</span><h2>New job requests</h2><p>Requests matching your services and service areas.</p></div><button className="ws-link" onClick={()=>onNavigate('/provider/jobs')}>View all →</button></div>
      {jobs.busy?<div className="ws-provider-job-loading" role="status"><span>Finding matching requests…</span><i/><i/><i/></div>:jobRows.length?visibleJobs.length?visibleJobs.slice(0,5).map(request=><article className="ws-provider-job-row" key={request.id}><span className="ws-provider-job-icon" aria-hidden="true">⌂</span><div><b>{label(request)}</b><small><span className="ws-provider-open-badge">Open</span>{request.area?` · ${request.area}`:''} · {request.preferredDateTime?when(request.preferredDateTime):'Flexible schedule'}</small></div><button className="ws-link" onClick={()=>onNavigate(`/provider/request-details?requestId=${encodeURIComponent(request.id)}`)}>Review request</button></article>):<div className="ws-provider-empty"><b>No requests match “{jobQuery}”</b><p>Try another service name or area.</p><button className="ws-button secondary" onClick={()=>setJobQuery('')}>Clear search</button></div>:<div className="ws-provider-empty"><b>No matching jobs right now</b><p>New requests will appear when customers need a service in your listed areas.</p><button className="ws-button secondary" onClick={()=>onNavigate('/provider/profile')}>Review services and areas</button></div>}
      {jobRows.length>0&&<p className="ws-provider-privacy-note">Customer names, contact details and exact addresses stay private while a request is open.</p>}
    </section><section className="ws-card ws-provider-next-booking"><div className="ws-card-head"><div><span className="ws-eyebrow">UP NEXT</span><h2>{nextBooking?'Upcoming booking':'Your schedule'}</h2></div><button className="ws-link" onClick={()=>onNavigate('/provider/bookings')}>All bookings →</button></div>{nextBooking?<><div className="ws-provider-appointment-date"><b>{appointment?new Date(appointment).toLocaleDateString('en-LK',{weekday:'short',day:'numeric',month:'short'}):'Date not set'}</b><span>{appointment?new Date(appointment).toLocaleTimeString('en-LK',{hour:'numeric',minute:'2-digit'}):'Time not set'}</span></div><div className="ws-provider-appointment-detail"><b>{label(nextBooking)}</b><p>{nextBooking.area||'Service area unavailable'}</p><span className={`ws-pill ${nextBooking.status==='IN_PROGRESS'?'gold':'blue'}`}>{titleCase(nextBooking.status)}</span></div><button className="ws-button" onClick={()=>onNavigate(`/provider/bookings?bookingId=${encodeURIComponent(nextBooking.id)}`)}>View booking &amp; customer details</button></>:<div className="ws-provider-empty"><p>Confirmed customer visits will show here. Keep your availability current to receive suitable requests.</p><button className="ws-button secondary" onClick={()=>onNavigate('/provider/availability')}>Set availability</button></div>}</section></div>
  </div>
}
function CustomerHome(){const requests=useLoad('/requests/mine');const bookings=useLoad('/bookings/mine');const list=Array.isArray(requests.data)?requests.data:[];const confirmed=Array.isArray(bookings.data)?bookings.data:[];const open=list.filter(r=>['OPEN','QUOTED'].includes(r.status));return <><Title eyebrow="CUSTOMER PORTAL" title="Your HomeFix activity" text="Current requests and confirmed appointments from your account."/><Notice error={requests.error||bookings.error}/><div className="ws-stats"><article className="ws-stat"><strong>{open.length}</strong><small>Open requests</small></article><article className="ws-stat"><strong>{list.filter(r=>r.status==='QUOTED').length}</strong><small>Requests with quotations</small></article><article className="ws-stat"><strong>{confirmed.filter(b=>!['COMPLETED','CANCELLED'].includes(b.status)).length}</strong><small>Active bookings</small></article><article className="ws-stat"><strong>{confirmed.filter(b=>b.status==='COMPLETED').length}</strong><small>Completed bookings</small></article></div><div className="ws-grid-two"><section className="ws-card"><h2>Recent requests</h2><Records rows={list.slice(0,5)} busy={requests.busy} error="" columns={[{key:'description',name:'REQUEST',render:label},{key:'area',name:'AREA'},{key:'status',name:'STATUS',render:r=>titleCase(r.status)}]} empty="No requests yet."/></section><section className="ws-card"><h2>Recent bookings</h2><Records rows={confirmed.slice(0,5)} busy={bookings.busy} error="" columns={[{key:'description',name:'SERVICE',render:label},{key:'status',name:'STATUS',render:r=>titleCase(r.status)},{key:'preferredDateTime',name:'VISIT',render:r=>when(r.preferredDateTime)}]} empty="No bookings yet."/></section></div></>}
function CustomerHistory(){const state=useLoad('/bookings/mine');const rows=(Array.isArray(state.data)?state.data:[]).filter(r=>r.status==='COMPLETED');return <><Title eyebrow="PAST HOME SERVICES" title="Service history" text="Completed bookings from your HomeFix account."/><Records rows={rows} busy={state.busy} error={state.error} empty="Completed bookings will appear here." columns={[{key:'description',name:'SERVICE',render:label},{key:'area',name:'AREA'},{key:'completedAt',name:'COMPLETED',render:r=>when(r.completedAt)},{key:'status',name:'STATUS',render:r=>titleCase(r.status)}]}/></>}
function CustomerReviews({search=''}) {
  const state=useLoad('/bookings/mine')
  const [selected,setSelected]=useState(()=>new URLSearchParams(search).get('bookingId')||'')
  const [error,setError]=useState('')
  const [done,setDone]=useState('')
  useEffect(()=>{const id=new URLSearchParams(search).get('bookingId');if(id)setSelected(id)},[search])
  const eligible=(Array.isArray(state.data)?state.data:[]).filter(row=>row.status==='COMPLETED')
  const booking=eligible.find(row=>String(row.id)===selected)||eligible[0]
  return <><Title eyebrow="SHARE YOUR EXPERIENCE" title="Leave a review" text="Your feedback helps other customers choose a service provider with confidence."/><Notice error={state.error||error} info={done}/>{state.busy?<section className="ws-card">Loading completed bookings…</section>:eligible.length===0?<section className="ws-card ws-live-empty"><h2>No completed services to review</h2><p>You can leave a review after a booking is marked complete.</p></section>:<><label className="ws-card ws-review-booking">Completed service<select value={booking?.id||''} onChange={event=>{setSelected(event.target.value);setDone('')}}>{eligible.map(row=><option key={row.id} value={row.id}>{label(row)} · {row.area} · {when(row.completedAt||row.updatedAt)}</option>)}</select></label>{booking&&<ReviewForm key={booking.id} booking={booking} onError={setError} onDone={setDone}/>}</>}</>
}
function ReviewForm({booking,onError,onDone}) {
  const [rating,setRating]=useState(5)
  const [comment,setComment]=useState('')
  const [highlights,setHighlights]=useState([])
  const [busy,setBusy]=useState(false)
  const [submitted,setSubmitted]=useState(false)
  const options=['Quality work','On time','Friendly','Good value']
  const submit=async event=>{event.preventDefault();onError('');setBusy(true);const note=[highlights.length?`Highlights: ${highlights.join(', ')}.`:'',comment.trim()].filter(Boolean).join('\n\n');try{await api('/reviews',{method:'POST',body:jsonBody({bookingId:booking.id,rating,comment:note})});setSubmitted(true);onDone('Your review was submitted. Thank you for sharing your experience.')}catch(error){onError(error.message)}finally{setBusy(false)}}
  return <form className="ws-card ws-form ws-live-form ws-review-card" onSubmit={submit}><div className="ws-summary-provider"><span className="ws-avatar">{label(booking).slice(0,2).toUpperCase()}</span><div><b>{label(booking)}</b><small>{booking.area} · Completed {when(booking.completedAt||booking.updatedAt)}</small></div></div><h2>Rate your experience</h2><div className="ws-stars" role="group" aria-label="Rating out of five">{[1,2,3,4,5].map(value=><button key={value} type="button" className={value<=rating?'on':''} aria-label={`${value} star${value===1?'':'s'}`} aria-pressed={rating===value} onClick={()=>setRating(value)}>★</button>)}</div><fieldset className="ws-review-highlights"><legend>What stood out?</legend>{options.map(option=><button key={option} type="button" className={highlights.includes(option)?'selected':''} aria-pressed={highlights.includes(option)} onClick={()=>setHighlights(current=>current.includes(option)?current.filter(item=>item!==option):[...current,option])}>{option}</button>)}</fieldset><label>Write a review<textarea rows="4" maxLength="2000" value={comment} onChange={event=>setComment(event.target.value)} placeholder="Share details that may help another customer…"/></label><div className="ws-form-actions"><Button type="submit" disabled={busy||submitted}>{submitted?'Review submitted':busy?'Submitting…':'Submit review'}</Button></div></form>
}
function BookingMessages({search=''}){const bookings=useLoad('/bookings/mine');const [selected,setSelected]=useState(()=>new URLSearchParams(search).get('bookingId')||'');useEffect(()=>{const id=new URLSearchParams(search).get('bookingId');if(id)setSelected(id)},[search]);const rows=Array.isArray(bookings.data)?bookings.data:[];const bookingId=selected||rows[0]?.id||'';return <><Title eyebrow="BOOKING CONVERSATIONS" title="Messages" text="Messages are stored with the selected booking."/><Notice error={bookings.error}/>{rows.length>0&&<label className="ws-card">Booking<select value={bookingId} onChange={e=>setSelected(e.target.value)}>{rows.map(r=><option key={r.id} value={r.id}>{label(r)} · {titleCase(r.status)}</option>)}</select></label>}{bookings.busy?'Loading bookings…':bookingId?<BookingChat key={bookingId} bookingId={bookingId}/>:<section className="ws-card ws-live-empty">Messages become available when you have a confirmed booking.</section>}</>}
function BookingChat({bookingId}){const [messages,setMessages]=useState([]);const [error,setError]=useState('');const [draft,setDraft]=useState('');const [busy,setBusy]=useState(true);const reload=useCallback(()=>api(`/bookings/${bookingId}/messages?limit=100`).then(page=>setMessages(page.messages||[])).catch(e=>setError(e.message)).finally(()=>setBusy(false)),[bookingId]);useEffect(()=>{reload()},[reload]);const send=async e=>{e.preventDefault();if(!draft.trim())return;try{await api(`/bookings/${bookingId}/messages`,{method:'POST',body:jsonBody({content:draft.trim()})});setDraft('');await reload()}catch(e){setError(e.message)}};return <><Notice error={error}/><section className="ws-card"><div className="ws-chat-messages">{busy?'Loading messages…':messages.length?messages.map(m=><article key={m.id} className="ws-chat-bubble"><p>{m.content}</p><time>{when(m.createdAt)} · {titleCase(m.senderRole)}</time></article>):<p>No messages on this booking yet.</p>}</div><form className="ws-chat-compose" onSubmit={send}><input maxLength="2000" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Type a message…"/><Button type="submit">Send</Button></form></section></>}

function Favourites({onNavigate}) {
  const state=useLoad('/favourites'); const [error,setError]=useState(''); const rows=Array.isArray(state.data)?state.data:[]
  return <><Title eyebrow="YOUR SHORTLIST" title="Favourite providers" text="Your saved providers, loaded from your HomeFix account."/><Notice error={state.error||error}/><div className="ws-live-list">{state.busy?'Loading…':rows.length?rows.map(row=>{const provider=row.provider||row;const id=provider.id||row.providerId;return <article className="ws-card ws-live-quote" key={id}><h2>{label(provider)}</h2><p>{provider.description||provider.category?.name||''}</p><span>{(provider.serviceAreas||[]).join(', ')}</span><div className="ws-form-actions"><Button onClick={()=>onNavigate(`/providers/${id}`)}>View provider</Button><Button className="ws-button secondary" onClick={async()=>{try{await api(`/favourites/${encodeURIComponent(id)}`,{method:'DELETE'});await state.reload()}catch(e){setError(e.message)}}}>Remove</Button></div></article>}):<section className="ws-card ws-live-empty">No saved providers yet.</section>}</div></>
}
function Notifications(){
  const state=useLoad('/notifications')
  const [error,setError]=useState('')
  const [readIds,setReadIds]=useState(()=>new Set())
  const rows=state.data?.notifications||[]
  useEffect(()=>{
    if(state.busy||!state.data)return undefined
    const unread=rows.filter(row=>!row.readAt&&!readIds.has(row.id))
    if(!unread.length)return undefined
    let active=true
    Promise.allSettled(unread.map(row=>api(`/notifications/${row.id}/read`,{method:'PATCH',body:jsonBody({})}))).then(results=>{
      if(!active)return
      const read=unread.filter((_,index)=>results[index].status==='fulfilled').map(row=>row.id)
      const failed=unread.length-read.length
      if(read.length){setReadIds(current=>new Set([...current,...read]));window.dispatchEvent(new Event('homefix:notifications-changed'))}
      if(failed)setError('Some notifications could not be marked as read. Please refresh to try again.')
    })
    return ()=>{active=false}
  },[state.busy,state.data,readIds])
  return <><Title eyebrow="ACCOUNT UPDATES" title="Notifications" text="Unread notifications are marked as read when you open this page."/><Notice error={state.error||error}/><div className="ws-live-list">{state.busy?'Loading notifications...':rows.length?rows.map(row=>{const isRead=Boolean(row.readAt)||readIds.has(row.id);return <article className="ws-card ws-live-quote" key={row.id}><div className="ws-live-quote-head"><h2>{row.title}</h2><span className={`ws-pill ${isRead?'':'blue'}`}>{isRead?'Read':'New'}</span></div><p>{row.message}</p><small>{when(row.createdAt)}</small></article>}):<section className="ws-card ws-live-empty">You are all caught up.</section>}</div></>
}
function CustomerSettings(){const state=useLoad('/auth/me');const [error,setError]=useState('');const [notice,setNotice]=useState('');return <><Title eyebrow="CUSTOMER ACCOUNT" title="Profile & settings" text="Manage your contact details and the saved service addresses used for future requests."/><Notice error={state.error||error} info={notice}/>{state.busy||!state.data?<section className="ws-card">Loading account…</section>:<CustomerSettingsForm key={state.data.id} user={state.data} reload={state.reload} setError={setError} setNotice={setNotice}/>}</>}
function CustomerSettingsForm({user,reload,setError,setNotice}) {
  const [saving,setSaving]=useState(false)
  const [form,setForm]=useState({displayName:user.displayName||'',phoneNumber:user.phoneNumber||'',savedLocations:Array.isArray(user.savedLocations)?user.savedLocations.map(location=>({...location})):[]})
  const updateLocation=(index,key,value)=>setForm(current=>({...current,savedLocations:current.savedLocations.map((location,i)=>i===index?{...location,[key]:value}:location)}))
  const save=async event=>{event.preventDefault();setError('');setNotice('');setSaving(true);try{await api('/auth/me',{method:'PUT',body:jsonBody(form)});await reload();setNotice('Your profile and saved addresses were updated.')}catch(error){setError(error.message)}finally{setSaving(false)}}
  return <form className="ws-card ws-form ws-live-form" onSubmit={save}><h2>Personal information</h2><label>Full name<input required maxLength="120" value={form.displayName} onChange={event=>setForm({...form,displayName:event.target.value})}/></label><label>Email address<input value={user.email||''} readOnly/></label><label>Mobile number<input maxLength="40" value={form.phoneNumber} onChange={event=>setForm({...form,phoneNumber:event.target.value})}/></label><div className="ws-settings-addresses"><div className="ws-card-head"><div><h2>Saved service addresses</h2><p>Reuse these locations when creating a request.</p></div><Button type="button" secondary onClick={()=>setForm(current=>({...current,savedLocations:[...current.savedLocations,{label:'',area:'',address:''}]}))}>Add address</Button></div>{form.savedLocations.length===0?<p className="ws-live-hint">No saved addresses. Add one to speed up future requests.</p>:form.savedLocations.map((location,index)=><fieldset className="ws-card ws-settings-address" key={`${index}-${location.label}`}><legend>Address {index+1}</legend><label>Label<input maxLength="40" value={location.label||''} onChange={event=>updateLocation(index,'label',event.target.value)} placeholder="Home, Apartment…"/></label><label>Area<input maxLength="100" value={location.area||''} onChange={event=>updateLocation(index,'area',event.target.value)} placeholder="Colombo 05"/></label><label>Street address<input maxLength="300" value={location.address||''} onChange={event=>updateLocation(index,'address',event.target.value)} placeholder="House number and street"/></label><button type="button" className="ws-link" onClick={()=>setForm(current=>({...current,savedLocations:current.savedLocations.filter((_,i)=>i!==index)}))}>Remove address</button></fieldset>)}</div><Button type="submit" disabled={saving}>{saving?'Saving…':'Save customer profile'}</Button></form>
}
function ComplaintForm() {
  const bookings=useLoad('/bookings/mine')
  const complaints=useLoad('/complaints/mine')
  const [form,setForm]=useState({targetType:'BOOKING',targetId:'',reason:''})
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const rows=Array.isArray(complaints.data)?complaints.data:[]
  const bookingRows=Array.isArray(bookings.data)?bookings.data:[]
  const chooseType=type=>setForm(current=>({...current,targetType:type,targetId:type==='ACCOUNT'?'customer-account':'',reason:current.reason}))
  const submit=async event=>{event.preventDefault();setError('');setNotice('');setBusy(true);try{await api('/complaints',{method:'POST',body:jsonBody(form)});setNotice('Your report was sent to HomeFix support.');setForm(current=>({...current,targetId:current.targetType==='ACCOUNT'?'customer-account':'',reason:''}));await complaints.reload()}catch(requestError){setError(requestError.message)}finally{setBusy(false)}}
  return <><Title eyebrow="CUSTOMER SUPPORT" title="Report a problem" text="Tell the HomeFix team what happened. Include the booking, provider or account reference so we can review it."/><Notice error={error||bookings.error||complaints.error} info={notice}/><form className="ws-card ws-form ws-live-form" onSubmit={submit}><label>What does this issue relate to?<select value={form.targetType} onChange={event=>chooseType(event.target.value)}>{['BOOKING','REVIEW','PROVIDER','ACCOUNT'].map(type=><option key={type} value={type}>{titleCase(type)}</option>)}</select></label>{form.targetType==='BOOKING'&&bookingRows.length>0?<label>Booking<select required value={form.targetId} onChange={event=>setForm({...form,targetId:event.target.value})}><option value="">Choose a booking</option>{bookingRows.map(booking=><option key={booking.id} value={booking.id}>{label(booking)} · {booking.id}</option>)}</select></label>:form.targetType==='ACCOUNT'?<label>Account reference<input readOnly value="Your HomeFix customer account"/></label>:<label>{form.targetType==='PROVIDER'?'Provider reference':'Review reference'}<input required maxLength="100" value={form.targetId} onChange={event=>setForm({...form,targetId:event.target.value})} placeholder="Paste the reference ID"/></label>}<label>Describe the problem<textarea required maxLength="2000" rows="5" value={form.reason} onChange={event=>setForm({...form,reason:event.target.value})} placeholder="Include dates, what happened and how you would like us to help."/></label><Button type="submit" disabled={busy||bookings.busy}>{busy?'Submitting…':'Submit report'}</Button></form><section className="ws-live-list"><div className="ws-card-head"><div><h2>Your previous reports</h2><p>Track the status of issues you sent to HomeFix.</p></div></div>{complaints.busy?<section className="ws-card">Loading reports…</section>:rows.length?rows.map(row=><article className="ws-card ws-live-quote" key={row.id}><div className="ws-live-quote-head"><div><span className="ws-eyebrow">{titleCase(row.targetType)} · {row.targetId}</span><h2>{row.reason}</h2></div><span className={`ws-pill ${row.status==='RESOLVED'?'green':row.status==='DISMISSED'?'red':'gold'}`}>{titleCase(row.status)}</span></div><small>Submitted {when(row.createdAt)}</small>{row.outcome&&<p className="ws-live-hint">{row.outcome}</p>}</article>):<section className="ws-card ws-live-empty">Reports you submit will be listed here.</section>}</section></>
}
function ProviderProfileEditor() {
  const profile = useLoad('/providers/profile/me')
  const services = useLoad('/services')
  const locations = useLoad('/locations/districts')
  const create = profile.error?.toLowerCase().includes('not found')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resubmitting, setResubmitting] = useState(false)
  const status = profile.data?.verificationStatus || ''
  return <>
    <Title eyebrow="PROVIDER ACCOUNT" title="Profile & portfolio" text="This is what customers see before they request a quote."/>
    <Notice error={profile.error && !create ? profile.error : error || locations.error} info={notice}/>
    {profile.busy && !profile.data
      ? <section className="ws-card">Loading provider profile…</section>
      : !profile.data && !create
        ? <section className="ws-card">{profile.error}</section>
        : (!profile.data || status === 'REJECTED' && resubmitting)
          ? <ProviderProfileForm key={profile.data?.id || 'new-profile'} initial={profile.data || {}} create={create} services={services.data || []} districts={locations.data?.districts || []} reload={profile.reload} setError={setError} onSubmitted={()=>{setNotice('Your application was submitted for review. The details below show what HomeFix received.');setResubmitting(false)}}/>
          : <ProviderApplicationSummary profile={profile.data} services={services.data || []} onRefresh={profile.reload} onResubmit={()=>{setNotice('');setError('');setResubmitting(true)}} />}
  </>
}

function ProviderApplicationSummary({profile,services,onRefresh,onResubmit}) {
  const status=profile.verificationStatus||'PENDING'
  const serviceNames=(profile.categoryIds||[]).map(id=>services.find(item=>String(item.id)===String(id))?.name).filter(Boolean)
  const statusCopy={PENDING:['Application submitted','Your application and portfolio are saved and waiting for HomeFix review. You cannot submit another request while this one is under review.'],APPROVED:['Service provider approved','Your profile has been approved by HomeFix and is visible to customers. You can now receive matching service requests.'],REJECTED:['Application rejected','HomeFix rejected this application. Review the decision below, update your details, and submit again when ready.'],CHANGES_REQUESTED:['Changes requested','HomeFix reviewed your application and left a decision below. A new submission is available only if the application is rejected.']}[status]||['Application status',`Current status: ${titleCase(status)}.`]
  return <section className="ws-card ws-provider-application-summary">
    <div className="ws-live-quote-head"><div><span className="ws-eyebrow">PROFILE REVIEW</span><h2>{statusCopy[0]}</h2></div><span className={`ws-pill ${status==='APPROVED'?'green':status==='REJECTED'?'red':'gold'}`}>{titleCase(status)}</span></div>
    <p>{statusCopy[1]}</p>
    <div className="ws-provider-application-details">
      <div><span>Business</span><b>{profile.businessName||'—'}</b></div>
      <div><span>Service categories</span><b>{serviceNames.join(', ')||'Not provided'}</b></div>
      <div><span>Service areas</span><b>{(profile.serviceAreas||[]).join(', ')||'Not provided'}</b></div>
      <div><span>Business location</span><b>{[profile.location?.city,profile.location?.district].filter(Boolean).join(', ')||'Not provided'}</b></div>
      <div><span>Portfolio items</span><b>{(profile.portfolioUrls||[]).length}</b></div>
      <div><span>Submitted</span><b>{when(profile.createdAt)}</b></div>
      {profile.verifiedAt&&<div><span>Decision date</span><b>{when(profile.verifiedAt)}</b></div>}
      {profile.verificationDecisionReason&&<div className="ws-provider-decision-reason"><span>HomeFix decision details</span><b>{profile.verificationDecisionReason}</b></div>}
      {(profile.portfolioUrls||[]).length>0&&<div className="ws-provider-portfolio-summary"><span>Submitted portfolio</span><div>{profile.portfolioUrls.map((url,index)=><a key={`${url}-${index}`} href={url} target="_blank" rel="noreferrer">Portfolio item {index+1} ↗</a>)}</div></div>}
    </div>
    <div className="ws-form-actions"><button type="button" className="ws-button secondary" onClick={onRefresh}>Refresh status</button>{status==='REJECTED'&&<button type="button" className="ws-button" onClick={onResubmit}>Update and resubmit</button>}</div>
  </section>
}

const providerDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const defaultAvailability=providerDays.map((day,index)=>({day,enabled:index<6,start:'08:00',end:index===5?'13:00':'18:00'}))
function ProviderAvailability(){
  const profile=useLoad('/providers/profile/me')
  const [days,setDays]=useState(()=>{try{const saved=JSON.parse(localStorage.getItem('homefix.provider.availability')||'null');return Array.isArray(saved)&&saved.length===7?saved:defaultAvailability}catch{return defaultAvailability}})
  const [saving,setSaving]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const canEdit=profile.data?.verificationStatus==='APPROVED'
  useEffect(()=>{if(Array.isArray(profile.data?.weeklyAvailability)&&profile.data.weeklyAvailability.length===7){setDays(profile.data.weeklyAvailability);localStorage.setItem('homefix.provider.availability',JSON.stringify(profile.data.weeklyAvailability))}},[profile.data])
  const update=(index,key,value)=>setDays(current=>current.map((item,i)=>i===index?{...item,[key]:value}:item))
  const save=async event=>{event.preventDefault();setSaving(true);setError('');setNotice('');try{localStorage.setItem('homefix.provider.availability',JSON.stringify(days));const note=days.filter(item=>item.enabled).map(item=>`${item.day.slice(0,3)} ${item.start}–${item.end}`).join(' · ').slice(0,300);if(profile.data){const {id,userId,verificationStatus,ratingAverage,reviewCount,createdAt,updatedAt,...payload}=profile.data;await api('/providers/profile',{method:'PUT',body:jsonBody({...payload,weeklyAvailability:days,availabilityNote:note})});await profile.reload()}setNotice('Availability saved for your provider profile. Customers can now see these hours.')}catch(e){setError(e.message)}finally{setSaving(false)}}
  return <><Title eyebrow="PROVIDER WORKSPACE" title="Availability" text="Set the days and hours customers can request a visit."/><Notice error={profile.error||error} info={notice}/>{!profile.busy&&!canEdit&&<section className="ws-provider-profile-notice"><span aria-hidden="true">i</span><div><b>Availability editing is available after approval</b><p>Your current application status is {titleCase(profile.data?.verificationStatus||'NOT SUBMITTED')}.</p></div></section>}<form className="ws-card ws-provider-availability" onSubmit={save}><div className="ws-card-head"><div><h2>Weekly schedule</h2><p>Times use Sri Lanka Standard Time (UTC+5:30).</p></div><span className="ws-pill green">{days.filter(item=>item.enabled).length} days available</span></div><div className="ws-availability-days">{days.map((item,index)=><div className={`ws-availability-day ${item.enabled?'':'off'}`} key={item.day}><label><input type="checkbox" checked={item.enabled} disabled={!canEdit} onChange={event=>update(index,'enabled',event.target.checked)}/><b>{item.day}</b></label>{item.enabled?<div><input type="time" disabled={!canEdit} aria-label={`${item.day} start time`} value={item.start} onChange={event=>update(index,'start',event.target.value)}/><span>to</span><input type="time" disabled={!canEdit} aria-label={`${item.day} end time`} value={item.end} onChange={event=>update(index,'end',event.target.value)}/></div>:<span className="ws-availability-off-label">Unavailable</span>}</div>)}</div><Notice error={error} info={notice}/><div className="ws-form-actions"><button type="submit" className="ws-button" disabled={saving||profile.busy||!canEdit}>{saving?'Saving…':'Save availability'}</button></div></form><section className="ws-card ws-tip"><h2>Availability helps customers plan</h2><p>Keep your working hours up to date. Confirm the exact visit time when you send a quotation.</p></section></>
}

function ProviderVerification({onNavigate}){
  const profile=useLoad('/providers/profile/me')
  return <><Title eyebrow="PROVIDER TRUST & SAFETY" title="Verification" text="Check the review status and decision details for your service provider profile."/><Notice error={profile.error}/>{profile.busy?<section className="ws-card">Loading verification status…</section>:!profile.data?<section className="ws-card ws-live-empty"><h2>Complete your business profile first</h2><p>We need your business name, services and service areas before you can submit your application.</p><button className="ws-button" onClick={()=>onNavigate('/provider/profile')}>Open profile & portfolio</button></section>:<ProviderApplicationSummary profile={profile.data} services={[]} onRefresh={profile.reload} onResubmit={()=>onNavigate('/provider/profile')}/>}</>
}

function ProviderAccount(){
  const account=useLoad('/auth/me')
  const [form,setForm]=useState({displayName:'',phoneNumber:''})
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  useEffect(()=>{if(account.data)setForm({displayName:account.data.displayName||'',phoneNumber:account.data.phoneNumber||''})},[account.data])
  const save=async event=>{event.preventDefault();setSaving(true);setError('');setNotice('');try{await api('/auth/me',{method:'PUT',body:jsonBody(form)});await account.reload();setNotice('Profile details saved.')}catch(e){setError(e.message)}finally{setSaving(false)}}
  return <><Title eyebrow="PROVIDER ACCOUNT" title="Profile settings" text="Manage your account contact details."/><Notice error={account.error||error} info={notice}/><form className="ws-card ws-form ws-live-form" onSubmit={save}><label>Full name<input required maxLength="120" value={form.displayName} onChange={event=>setForm({...form,displayName:event.target.value})}/></label><label>Email address<input type="email" value={account.data?.email||''} readOnly/></label><label>Mobile number<input maxLength="40" value={form.phoneNumber} onChange={event=>setForm({...form,phoneNumber:event.target.value})}/></label><button className="ws-button" type="submit" disabled={saving||account.busy}>{saving?'Saving…':'Save account details'}</button></form></>
}
function ProviderProfileForm({initial,create,services,districts,reload,setError,onSubmitted}) {
  const [form,setForm]=useState({
    businessName:initial.businessName||'',
    description:initial.description||'',
    categoryIds:initial.categoryIds||[],
    serviceAreas:(initial.serviceAreas||[]).join(', '),
    location:{district:initial.location?.district||'',city:initial.location?.city||''},
    yearsExperience:initial.yearsExperience||0,
    indicativePriceFromLkr:initial.indicativePriceFromLkr??'',
    indicativePriceToLkr:initial.indicativePriceToLkr??'',
    verificationEvidenceUrls:(initial.verificationEvidenceUrls||[]).join('\n'),
    portfolioUrls:(initial.portfolioUrls||[]).join('\n'),
  })
  const [notice,setNotice]=useState('')
  const [saving,setSaving]=useState(false)
  const change=(key,value)=>setForm(current=>({...current,[key]:value}))
  const selectedDistrict=districts.find(item=>item.name===form.location.district)
  const save=async e=>{
    e.preventDefault()
    setError('')
    setNotice('')
    if(!form.location.district||!form.location.city){setError('Choose your business district and city before saving.');return}
    const payload={...form,categoryIds:form.categoryIds,serviceAreas:form.serviceAreas.split(',').map(x=>x.trim()).filter(Boolean),yearsExperience:Number(form.yearsExperience),indicativePriceFromLkr:form.indicativePriceFromLkr===''?null:Number(form.indicativePriceFromLkr),indicativePriceToLkr:form.indicativePriceToLkr===''?null:Number(form.indicativePriceToLkr),verificationEvidenceUrls:form.verificationEvidenceUrls.split('\n').map(x=>x.trim()).filter(Boolean),portfolioUrls:form.portfolioUrls.split('\n').map(x=>x.trim()).filter(Boolean)}
    setSaving(true)
    try{await api('/providers/profile',{method:create?'POST':'PUT',body:jsonBody(payload)});await reload();onSubmitted?.();setNotice('Application submitted for review. Requests are matched by service and district.')}
    catch(err){setError(err.message)}finally{setSaving(false)}
  }
  return <form className="ws-card ws-form ws-live-form" onSubmit={save}>
    <label>Business name<input required maxLength="160" value={form.businessName} onChange={e=>change('businessName',e.target.value)}/></label>
    <label>Business description<textarea required maxLength="3000" rows="4" value={form.description} onChange={e=>change('description',e.target.value)}/></label>
    <label>Service categories<select multiple value={form.categoryIds.map(String)} onChange={e=>change('categoryIds',[...e.target.selectedOptions].map(o=>o.value))}>{services.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Service areas, comma separated<input value={form.serviceAreas} onChange={e=>change('serviceAreas',e.target.value)} placeholder="Colombo, Dehiwala"/></label>
    <section className="ws-provider-map-location location-picker-field full-field" aria-labelledby="provider-map-location-title">
      <div><strong id="provider-map-location-title">Your service district</strong><p>Customers’ requests are matched to approved providers in the same district and service category.</p></div>
      <label>District<select required value={form.location.district} onChange={e=>{setError('');change('location',{district:e.target.value,city:''})}}><option value="">Choose a district</option>{districts.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
      <label>City or town<select required disabled={!selectedDistrict} value={form.location.city} onChange={e=>{setError('');change('location',{...form.location,city:e.target.value})}}><option value="">Choose a city or town</option>{selectedDistrict?.cities.map(city=><option key={city} value={city}>{city}</option>)}{form.location.city&&!selectedDistrict?.cities.includes(form.location.city)&&<option value={form.location.city}>{form.location.city}</option>}{!selectedDistrict?.cities.includes('Other')&&<option value="Other">Other / not listed</option>}</select></label>
    </section>
    <label>Years of experience<input type="number" min="0" max="100" value={form.yearsExperience} onChange={e=>change('yearsExperience',e.target.value)}/></label>
    <div className="ws-form-two"><label>Price from (LKR)<input type="number" min="0" value={form.indicativePriceFromLkr} onChange={e=>change('indicativePriceFromLkr',e.target.value)}/></label><label>Price to (LKR)<input type="number" min="0" value={form.indicativePriceToLkr} onChange={e=>change('indicativePriceToLkr',e.target.value)}/></label></div>
    <label>Verification evidence URLs (one per line)<textarea rows="3" value={form.verificationEvidenceUrls} onChange={e=>change('verificationEvidenceUrls',e.target.value)}/></label>
    <UploadInput endpoint="/uploads/verification-evidence" accept="image/jpeg,image/png,application/pdf" label="Upload identity or experience evidence" onUploaded={url=>change('verificationEvidenceUrls',[...new Set([...form.verificationEvidenceUrls.split(/\r?\n/).map(value=>value.trim()).filter(Boolean),url])].join('\n'))}/>
    <label>Portfolio image URLs (one per line)<textarea rows="3" value={form.portfolioUrls} onChange={e=>change('portfolioUrls',e.target.value)}/></label>
    <UploadInput endpoint="/uploads/portfolio" accept="image/jpeg,image/png" label="Upload portfolio image" onUploaded={url=>change('portfolioUrls',[...new Set([...form.portfolioUrls.split(/\r?\n/).map(value=>value.trim()).filter(Boolean),url])].join('\n'))}/>
    <p className="ws-live-hint">Your application and portfolio details will be sent to HomeFix for review. Evidence files are private and visible only to your account and administrators.</p>
    <Notice info={notice}/>
    <Button type="submit" disabled={saving||!districts.length}>{saving?'Submitting…':create?'Submit application':'Update and resubmit'}</Button>
  </form>
}
function UploadInput({endpoint,accept,label,onUploaded}){
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [uploadedName,setUploadedName]=useState('')
  const upload=async event=>{
    const input=event.currentTarget
    const file=input.files?.[0]
    if(!file)return
    setError('')
    setUploadedName('')
    if(file.size>5*1024*1024){setError('This file is over the 5 MB limit. Choose a smaller file.');input.value='';return}
    setBusy(true)
    try{
      const body=new FormData()
      body.append('file',file)
      const result=await api(endpoint,{method:'POST',body})
      onUploaded(result.url)
      setUploadedName(file.name)
    }catch(err){setError(err.message||'Upload failed. Choose the file again to retry.')}
    finally{input.value='';setBusy(false)}
  }
  return <label>{label}<input type="file" accept={accept} disabled={busy} onChange={upload}/><small>JPG, PNG{accept.includes('application/pdf')?', or PDF':''} · up to 5 MB</small>{busy&&<small role="status">Uploading…</small>}{uploadedName&&<small role="status">Uploaded: {uploadedName}</small>}{error&&<small role="alert">{error}</small>}</label>
}

function JobStatus() {
  const state = useLoad('/bookings/mine'); const rows = Array.isArray(state.data) ? state.data : []
  const [error,setError]=useState('');const [notice,setNotice]=useState('')
  const update=async(path,options)=>{try{await api(path,options);setNotice('Booking status updated.');await state.reload()}catch(e){setError(e.message)}}
  const choices = { CONFIRMED: ['SCHEDULED','CANCELLED'], SCHEDULED: ['IN_PROGRESS','CANCELLED'], IN_PROGRESS: ['AWAITING_CUSTOMER_CONFIRMATION','CANCELLED'] }
  return <><Title eyebrow="PROVIDER WORKSPACE" title="Update job status" text="Move a confirmed booking through its allowed job stages."/><Notice error={state.error || error} info={notice}/><Records rows={rows.filter((row) => choices[row.status])} busy={state.busy} error="" empty="No jobs are ready for a status update." columns={[{key:'description',name:'REQUEST',render:(r)=>label(r)},{key:'area',name:'AREA'},{key:'status',name:'STATUS',render:(r)=>titleCase(r.status)},{key:'actions',name:'UPDATE',render:(r)=><select defaultValue="" onChange={(e)=>{if(e.target.value)update(`/bookings/${r.id}/status`,{method:'PATCH',body:jsonBody({status:e.target.value,reason:'Updated by provider from job tracking'})})}}><option value="">Choose status</option>{choices[r.status].map((s)=><option key={s} value={s}>{titleCase(s)}</option>)}</select>} ]}/></>
}

function ProviderReviews() {
  const profile = useLoad('/providers/profile/me'); const [reviews,setReviews]=useState([]); const [error,setError]=useState('')
  useEffect(()=>{const id=profile.data?.id;if(!id)return;api(`/providers/${id}/reviews`).then((items)=>setReviews(Array.isArray(items)?items:[])).catch((e)=>setError(e.message))},[profile.data?.id])
  return <><Title eyebrow="CUSTOMER FEEDBACK" title="Reviews" text="Customer reviews from completed service bookings."/><Notice error={profile.error || error}/>{profile.busy?'Loading…':<div className="ws-live-list">{reviews.length?reviews.map((r)=><article className="ws-card ws-live-quote" key={r.id}><div className="ws-live-quote-head"><h2>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</h2><small>{when(r.createdAt)}</small></div><p>{r.comment || 'No written comment.'}</p></article>):<section className="ws-card ws-live-empty">No public reviews yet.</section>}</div>}</>
}

function AdminComplaintDetail({search,onNavigate}){
  const state=useLoad('/admin/complaints')
  const [status,setStatus]=useState('')
  const [notes,setNotes]=useState('')
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const id=new URLSearchParams(search).get('id')
  const rows=Array.isArray(state.data)?state.data:[]
  const complaint=rows.find(row=>String(row.id)===String(id))||(!id?rows[0]:null)
  useEffect(()=>{if(complaint)setStatus(complaint.status==='OPEN'?'INVESTIGATING':complaint.status||'INVESTIGATING')},[complaint?.id,complaint?.status])
  const save=async event=>{event.preventDefault();setError('');setNotice('');try{await api(`/admin/complaints/${encodeURIComponent(complaint.id)}`,{method:'PUT',body:jsonBody({status,notes})});await state.reload();setNotice('Complaint status and resolution notes saved.')}catch(e){setError(e.message)}}
  return <><Title eyebrow="ADMINISTRATION · CUSTOMER SUPPORT" title="Complaint details" text="Review the report, related reference and investigation history." action={<button className="ws-button secondary" onClick={()=>onNavigate('/admin/complaints')}>Back to complaints</button>}/><Notice error={state.error||error} info={notice}/>{state.busy?<section className="ws-card">Loading complaint…</section>:!complaint?<section className="ws-card ws-live-empty">This complaint could not be found. Return to the complaints list and choose a report.</section>:<div className="ws-admin-complaint-detail"><section className="ws-card"><div className="ws-live-quote-head"><div><span className="ws-eyebrow">{String(complaint.id).slice(-8).toUpperCase()}</span><h2>{titleCase(complaint.targetType)} report</h2></div><span className={`ws-pill ${complaint.status==='RESOLVED'?'green':complaint.status==='DISMISSED'?'red':'gold'}`}>{titleCase(complaint.status)}</span></div><div className="ws-summary-line"><span>Submitted</span><b>{when(complaint.createdAt)}</b></div><div className="ws-summary-line"><span>Reporter</span><b>{complaint.reporterId||'Account reference unavailable'}</b></div><div className="ws-summary-line"><span>Related record</span><b>{complaint.targetId}</b></div><div className="ws-complaint-reason"><span className="ws-eyebrow">CUSTOMER REPORT</span><p>{complaint.reason}</p></div>{complaint.outcome&&<div className="ws-complaint-reason"><span className="ws-eyebrow">PREVIOUS OUTCOME</span><p>{complaint.outcome}</p></div>}{Array.isArray(complaint.history)&&complaint.history.length>0&&<div className="ws-complaint-history"><h3>Investigation history</h3>{complaint.history.map((entry,index)=><article key={`${entry.changedAt}-${index}`}><b>{titleCase(entry.status)}</b><span>{entry.reason}</span><time>{when(entry.changedAt)}</time></article>)}</div>}</section><form className="ws-card ws-form ws-live-form" onSubmit={save}><h2>Update complaint</h2><label>Case status<select value={status} onChange={event=>setStatus(event.target.value)}>{['INVESTIGATING','RESOLVED','DISMISSED'].map(value=><option key={value} value={value}>{titleCase(value)}</option>)}</select></label><label>Investigation or resolution notes<textarea required maxLength="1000" rows="5" value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Record what was reviewed and any outcome for the customer."/></label><button className="ws-button" type="submit" disabled={!notes.trim()}>Save case update</button></form></div>}</>
}

function AdminScreen({ route, onNavigate, search = '' }) {
  const configs = {
    '/admin/dashboard': { path:'/admin/dashboard', title:'Platform overview' }, '/admin/providers': {path:'/admin/providers',title:'Provider verification'}, '/admin/users':{path:'/admin/users',title:'Users'}, '/admin/complaints':{path:'/admin/complaints',title:'Complaints'}, '/admin/reviews':{path:'/admin/reviews',title:'Review moderation'}, '/admin/services':{path:'/admin/services',title:'Service categories'}, '/admin/audit':{path:'/admin/audit',title:'Audit log'}, '/admin/bookings':{path:'/admin/bookings',title:'Requests & bookings'}
  }
  const viewRoute=route==='/admin/complaints/detail'?'/admin/complaints':route
  const config = configs[viewRoute] || configs['/admin/dashboard']
  const state = useLoad(config.path); const data = state.data
  const serviceCatalog = useLoad('/services')
  const [error,setError]=useState('');const [notice,setNotice]=useState('')
  const [selectedProviderId,setSelectedProviderId]=useState('')
  if (viewRoute === '/admin/dashboard') return <><Title eyebrow="ADMINISTRATION" title="Platform overview" text="Live HomeFix marketplace totals."/><Notice error={state.error}/>{data ? <div className="ws-stats">{Object.entries(data).map(([key,value])=><article className="ws-stat" key={key}><strong>{value}</strong><small>{titleCase(key)}</small></article>)}</div>:state.busy?'Loading…':null}</>
  const rows = Array.isArray(data) ? data : []
  const query = new URLSearchParams(search).get('search')?.trim().toLowerCase() || ''
  const visibleRows = query && viewRoute === '/admin/users' ? rows.filter((row) => JSON.stringify(row).toLowerCase().includes(query)) : rows
  const mutate = async(row, suffix, body, method='PATCH')=>{try{await api(`${config.path}/${row.id}${suffix||''}`,{method,body:jsonBody(body)});setNotice('Saved');await state.reload()}catch(e){setError(e.message)}}
  let columns
  if(viewRoute==='/admin/providers') columns=[{key:'businessName',name:'PROVIDER'},{key:'verificationStatus',name:'STATUS',render:r=>titleCase(r.verificationStatus)},{key:'location',name:'DISTRICT',render:r=>r.location?.district||'—'},{key:'details',name:'SUBMISSION',render:r=><><button className="ws-link" onClick={()=>setSelectedProviderId(selectedProviderId===String(r.id||r._id)?'':String(r.id||r._id))}>{selectedProviderId===String(r.id||r._id)?'Hide submitted details':'Review submitted details'}</button>{selectedProviderId===String(r.id||r._id)&&<AdminProviderReviewDetails profile={r} services={serviceCatalog.data||[]} onClose={()=>setSelectedProviderId('')}/>}</>},{key:'actions',name:'DECISION',render:r=><div className="ws-admin-provider-decisions" role="group" aria-label={`Review decision for ${r.businessName}`}><button type="button" className="ws-button ws-admin-approve" onClick={()=>mutate(r,'/verification',{status:'APPROVED'},'PUT')}>Approve</button><button type="button" className="ws-button secondary ws-admin-reject" onClick={()=>mutate(r,'/verification',{status:'REJECTED'},'PUT')}>Reject</button><button type="button" className="ws-link ws-admin-request-changes" onClick={()=>mutate(r,'/verification',{status:'CHANGES_REQUESTED'},'PUT')}>Request changes</button></div>}]
  else if(viewRoute==='/admin/users') columns=[{key:'displayName',name:'USER',render:r=>r.displayName||r.email},{key:'email',name:'EMAIL'},{key:'role',name:'ROLE'},{key:'active',name:'STATUS',render:r=>r.active?'Active':'Disabled'},{key:'actions',name:'ACTION',render:r=><button className="ws-link" onClick={()=>{const reason=window.prompt('Reason for changing account access');if(reason)mutate(r,'',{active:!r.active,reason})}}>{r.active?'Disable':'Enable'} account</button>}]
  else if(viewRoute==='/admin/complaints') columns=[{key:'targetType',name:'TYPE',render:r=>titleCase(r.targetType)},{key:'reason',name:'REASON'},{key:'status',name:'STATUS',render:r=>titleCase(r.status)},{key:'createdAt',name:'OPENED',render:r=>when(r.createdAt)},{key:'details',name:'DETAILS',render:r=><button className="ws-link" onClick={()=>onNavigate(`/admin/complaints/detail?id=${encodeURIComponent(r.id)}`)}>View complaint</button>},{key:'actions',name:'RESOLVE',render:r=><select defaultValue="" onChange={e=>{if(e.target.value){const notes=window.prompt('Resolution notes');if(notes)mutate(r,'',{status:e.target.value,notes},'PUT')}}}><option value="">Choose outcome</option>{['INVESTIGATING','RESOLVED','DISMISSED'].map(x=><option key={x} value={x}>{titleCase(x)}</option>)}</select>}]
  else if(viewRoute==='/admin/reviews') columns=[{key:'rating',name:'RATING',render:r=>'★'.repeat(r.rating)},{key:'comment',name:'COMMENT'},{key:'visible',name:'VISIBILITY',render:r=>r.visible?'Visible':'Hidden'},{key:'actions',name:'ACTION',render:r=><button className="ws-link" onClick={()=>{const reason=window.prompt('Reason for moderation');if(reason)mutate(r,'/visibility',{visible:!r.visible,reason})}}>{r.visible?'Hide':'Restore'}</button>}]
  else if(viewRoute==='/admin/services') columns=[{key:'name',name:'SERVICE'},{key:'slug',name:'SLUG'},{key:'active',name:'STATUS',render:r=>r.active?'Active':'Inactive'},{key:'actions',name:'ACTION',render:r=><button className="ws-link" onClick={()=>mutate(r,'/active',{active:!r.active},'PATCH')}>{r.active?'Deactivate':'Activate'}</button>}]
  else if(viewRoute==='/admin/bookings') columns=[{key:'id',name:'BOOKING'},{key:'description',name:'REQUEST'},{key:'area',name:'AREA'},{key:'status',name:'STATUS',render:r=>titleCase(r.status)},{key:'createdAt',name:'CREATED',render:r=>when(r.createdAt)}]
  else columns=[{key:'action',name:'ACTION'},{key:'entityType',name:'ENTITY'},{key:'entityId',name:'REFERENCE'},{key:'reason',name:'DETAILS'},{key:'createdAt',name:'TIME',render:r=>when(r.createdAt)}]
  return <><Title eyebrow="ADMINISTRATION" title={config.title} text={query&&viewRoute==='/admin/users'?`User accounts matching “${query}”.`:"Live records and role-protected moderation actions."} action={query&&viewRoute==='/admin/users'?<button className="ws-button secondary" onClick={()=>onNavigate('/admin/users')}>Clear search</button>:null}/>{viewRoute==='/admin/services'&&<ServiceCreate reload={state.reload} setError={setError}/>}<Notice error={state.error||error} info={notice}/><Records rows={visibleRows} busy={state.busy} error="" columns={columns} empty={query&&viewRoute==='/admin/users'?`No users match “${query}”.`:"No records found."}/></>
}

function AdminProviderReviewDetails({profile,services,onClose}){
  const categories=(profile.categoryIds||[]).map(id=>services.find(item=>String(item.id)===String(id))?.name||id)
  const portfolio=Array.isArray(profile.portfolioUrls)?profile.portfolioUrls:[]
  const evidence=Array.isArray(profile.verificationEvidenceUrls)?profile.verificationEvidenceUrls:[]
  return <section className="ws-card ws-admin-provider-review"><div className="ws-live-quote-head"><div><span className="ws-eyebrow">PROVIDER APPLICATION</span><h2>{profile.businessName}</h2></div><button className="ws-button secondary" onClick={onClose}>Close details</button></div>
    <div className="ws-admin-provider-details"><div><span>Status</span><b>{titleCase(profile.verificationStatus)}</b></div><div><span>Submitted</span><b>{when(profile.createdAt)}</b></div><div><span>Service district</span><b>{[profile.location?.city,profile.location?.district].filter(Boolean).join(', ')||'Not provided'}</b></div><div><span>Service areas</span><b>{(profile.serviceAreas||[]).join(', ')||'Not provided'}</b></div><div><span>Services</span><b>{categories.join(', ')||'Not provided'}</b></div><div><span>Experience</span><b>{profile.yearsExperience??0} years</b></div><div><span>Indicative price</span><b>{profile.indicativePriceFromLkr||profile.indicativePriceToLkr?`LKR ${profile.indicativePriceFromLkr||0}–${profile.indicativePriceToLkr||'open'}`:'Not provided'}</b></div><div className="ws-admin-provider-description"><span>Business description</span><p>{profile.description||'Not provided'}</p></div>
      <div className="ws-admin-provider-assets"><span>Portfolio ({portfolio.length})</span>{portfolio.length?portfolio.map((url,index)=><AdminProviderAsset key={`${url}-${index}`} url={url} index={index} kind="Portfolio"/>):<p>No portfolio files submitted.</p>}</div>
      <div className="ws-admin-provider-assets"><span>Verification evidence ({evidence.length})</span>{evidence.length?evidence.map((url,index)=><AdminProviderAsset key={`${url}-${index}`} url={url} index={index} kind="Evidence"/>):<p>No verification evidence submitted.</p>}</div>
      {profile.verificationDecisionReason&&<div className="ws-admin-provider-description"><span>Previous review details</span><p>{profile.verificationDecisionReason}</p></div>}
    </div>
  </section>
}

function AdminProviderAsset({url,index,kind}){
  const [asset,setAsset]=useState(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    let objectUrl=''
    if(!url.startsWith('/api/uploads/'))return undefined
    fetchPrivateAsset(url).then(blob=>{objectUrl=URL.createObjectURL(blob);if(active)setAsset({url:objectUrl,type:blob.type});else URL.revokeObjectURL(objectUrl)}).catch(err=>{if(active)setError(err.message)})
    return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}
  },[url])
  if(error)return <p className="ws-live-error">{kind} {index+1} could not be loaded: {error}</p>
  if(url.startsWith('/api/uploads/')&&!asset)return <p className="ws-live-hint">Loading {kind.toLowerCase()} {index+1}…</p>
  const href=url.startsWith('/api/uploads/')?asset.url:url
  return <article className="ws-admin-provider-asset">{asset?.type.startsWith('image/')&&<img src={href} alt={`${kind} ${index+1}`}/>}<a href={href} target="_blank" rel="noreferrer" download={asset?.type==='application/pdf'?`${kind.toLowerCase()}-${index+1}.pdf`:undefined}>{asset?.type==='application/pdf'?`Download ${kind.toLowerCase()} ${index+1}`:`Open ${kind.toLowerCase()} ${index+1}`}</a></article>
}

function AdminDashboard({onNavigate}) {
  const dashboard=useLoad('/admin/dashboard')
  const requests=useLoad('/admin/requests')
  const providers=useLoad('/admin/providers?status=PENDING')
  const complaints=useLoad('/admin/complaints')
  const reviews=useLoad('/admin/reviews')
  const stats=dashboard.data||{}
  const requestRows=Array.isArray(requests.data)?requests.data:[]
  const providerRows=Array.isArray(providers.data)?providers.data:[]
  const complaintRows=Array.isArray(complaints.data)?complaints.data:[]
  const reviewRows=Array.isArray(reviews.data)?reviews.data:[]
  const openComplaints=complaintRows.filter(row=>!['RESOLVED','DISMISSED','CLOSED'].includes(String(row.status||'').toUpperCase()))
  const reportedReviews=reviewRows.filter(row=>row.reported===true||row.isReported===true||row.moderationStatus==='PENDING')
  const statuses=[['Open','OPEN','#207987'],['Quoted','QUOTED','#2456d8'],['Booked','BOOKED','#f59e0b'],['Completed','COMPLETED','#188b48'],['Cancelled','CANCELLED','#bd2626']]
  const counts=statuses.map(([name,status,color])=>({name,count:requestRows.filter(row=>String(row.status||'').toUpperCase()===status).length,color}))
  const max=Math.max(1,...counts.map(item=>item.count))
  const busy=dashboard.busy||requests.busy||providers.busy||complaints.busy||reviews.busy
  const error=dashboard.error||requests.error||providers.error||complaints.error||reviews.error
  return <div className="ws-admin-dashboard"><Title eyebrow="ADMIN CONSOLE" title="Admin dashboard" text="Platform health at a glance."/><Notice error={error}/>
    <div className="ws-admin-dashboard-stats"><article><span>Total users</span><b>{dashboard.busy?'—':Number(stats.userCount||0).toLocaleString()}</b><small>Customers and providers</small></article><article><span>Pending verifications</span><b>{providers.busy?'—':providerRows.length}</b><small>Provider applications waiting</small></article><article><span>Open complaints</span><b>{complaints.busy?'—':openComplaints.length}</b><small>Needs review</small></article><article><span>Completed jobs</span><b>{dashboard.busy?'—':Number(stats.completedJobs||0).toLocaleString()}</b><small>Across the marketplace</small></article></div>
    <div className="ws-admin-dashboard-grid"><section className="ws-card ws-admin-status-card"><h2>Requests by status</h2>{requests.busy?<p className="ws-live-hint">Loading request activity…</p>:counts.map(item=><div className="ws-admin-status-row" key={item.name}><span>{item.name}</span><i><b style={{width:`${item.count/max*100}%`,background:item.color}}/></i><strong>{item.count}</strong></div>)}</section><section className="ws-card ws-admin-attention"><h2>Needs attention</h2><button onClick={()=>onNavigate('/admin/providers')}><i className="amber">{providers.busy?'—':providerRows.length}</i><span>Provider applications waiting</span><b>Review</b></button><button onClick={()=>onNavigate('/admin/complaints')}><i className="red">{complaints.busy?'—':openComplaints.length}</i><span>Open complaints</span><b>Open</b></button><button onClick={()=>onNavigate('/admin/reviews')}><i className="blue">{reviews.busy?'—':reportedReviews.length}</i><span>Reported reviews to moderate</span><b>Moderate</b></button></section></div>
  </div>
}
function ServiceCreate({reload,setError}) { const [form,setForm]=useState({slug:'',name:'',description:''}); return <form className="ws-card ws-form ws-live-form" onSubmit={async e=>{e.preventDefault();setError('');try{await api('/admin/services',{method:'POST',body:jsonBody(form)});setForm({slug:'',name:'',description:''});await reload()}catch(err){setError(err.message)}}}><h2>Add a service category</h2><div className="ws-form-two"><label>Name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Slug<input required value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})}/></label></div><label>Description<input value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><button className="ws-button">Create service</button></form> }
