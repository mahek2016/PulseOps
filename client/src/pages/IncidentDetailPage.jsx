import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingState from '../components/LoadingState'

const NEXT_INCIDENT_STATUS = {
  Open: 'Investigating',
  Investigating: 'Identified',
  Identified: 'Monitoring',
  Monitoring: 'Resolved',
  Resolved: 'Investigating',
}

function MutationError({ error }) {
  if (!error) return null

  return (
    <div className="form-error" role="alert">
      <strong>{error.message}</strong>
      {error.errors?.length > 0 && (
        <ul>
          {error.errors.map((item, index) => (
            <li key={`${item.field}-${index}`}>
              {item.field && <strong>{item.field}: </strong>}
              {item.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function IncidentDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [timelineMessage, setTimelineMessage] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [statusError, setStatusError] = useState(null)
  const [timelineError, setTimelineError] = useState(null)
  const [resolveError, setResolveError] = useState(null)
  const [statusSubmitting, setStatusSubmitting] = useState(false)
  const [timelineSubmitting, setTimelineSubmitting] = useState(false)
  const [resolveSubmitting, setResolveSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await apiRequest(`/api/incidents/${id}`))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const busy = statusSubmitting || timelineSubmitting || resolveSubmitting
  const canManage = ['admin', 'responder'].includes(user?.role)

  async function updateStatus(nextStatus) {
    setStatusError(null)
    setStatusSubmitting(true)

    try {
      await apiRequest(`/api/incidents/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      await load()
    } catch (requestError) {
      setStatusError(requestError)
    } finally {
      setStatusSubmitting(false)
    }
  }

  async function addTimelineUpdate(event) {
    event.preventDefault()
    const message = timelineMessage.trim()
    if (!message) {
      setTimelineError(new Error('Update message cannot be empty.'))
      return
    }

    setTimelineError(null)
    setTimelineSubmitting(true)

    try {
      await apiRequest(`/api/incidents/${id}/updates`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      })
      setTimelineMessage('')
      await load()
    } catch (requestError) {
      setTimelineError(requestError)
    } finally {
      setTimelineSubmitting(false)
    }
  }

  async function resolveIncident(event) {
    event.preventDefault()
    if (!window.confirm('Resolve this incident and record the resolution?')) return

    setResolveError(null)
    setResolveSubmitting(true)

    const notes = resolutionNotes.trim()
    const body = notes ? { resolutionNotes: notes } : {}

    try {
      await apiRequest(`/api/incidents/${id}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      setResolutionNotes('')
      await load()
    } catch (requestError) {
      setResolveError(requestError)
    } finally {
      setResolveSubmitting(false)
    }
  }

  if (loading) return <LoadingState label="Loading incident..." />
  if (error) return <ErrorState message={error} onRetry={load} />

  const { incident, updates } = data
  const nextStatus = NEXT_INCIDENT_STATUS[incident.status]

  return (
    <>
      <Link className="back-link" to="/incidents">← All incidents</Link>
      <div className="detail-heading">
        <div><span className={`severity severity-inline severity-${incident.severity.toLowerCase()}`}>{incident.severity}</span><h1>{incident.title}</h1></div>
        <span className={`status-badge status-${incident.status.toLowerCase()}`}>{incident.status}</span>
      </div>
      <section className="detail-grid">
        <article className="panel detail-main">
          <div className="panel-heading"><h2>Summary</h2></div>
          <p className="incident-description">{incident.description}</p>
          {incident.resolutionNotes && <div className="resolution-notes"><strong>Resolution notes</strong><p>{incident.resolutionNotes}</p></div>}
          <section className="incident-operations" aria-labelledby="incident-actions-title">
            <div className="operations-heading">
              <div><span className="eyebrow">Incident controls</span><h2 id="incident-actions-title">Actions</h2></div>
              <span className={`status-badge status-${incident.status.toLowerCase()}`}>{incident.status}</span>
            </div>

            {!canManage ? (
              <p className="read-only-note">You have view-only access to this incident.</p>
            ) : (
              <>
                <MutationError error={statusError} />
                {nextStatus && nextStatus !== 'Resolved' && (
                  <div className="operation-row">
                    <p>
                      {incident.status === 'Resolved'
                        ? 'Reopen this incident to continue the investigation.'
                        : `Next status: ${nextStatus}`}
                    </p>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => updateStatus(nextStatus)}
                      disabled={busy}
                    >
                      {statusSubmitting
                        ? 'Updating status...'
                        : incident.status === 'Resolved'
                          ? 'Reopen incident'
                          : `Move to ${nextStatus}`}
                    </button>
                  </div>
                )}

                {incident.status === 'Monitoring' && (
                  <form className="operation-form" onSubmit={resolveIncident}>
                    <MutationError error={resolveError} />
                    <label className="operation-field">
                      Resolution notes <span>(optional)</span>
                      <textarea
                        value={resolutionNotes}
                        onChange={(event) => setResolutionNotes(event.target.value)}
                        maxLength={2000}
                        rows={3}
                        disabled={busy}
                      />
                      <small>{resolutionNotes.length}/2000 characters</small>
                    </label>
                    <button type="submit" className="primary-button" disabled={busy}>
                      {resolveSubmitting ? 'Resolving incident...' : 'Resolve incident'}
                    </button>
                  </form>
                )}
              </>
            )}
          </section>
          <div className="timeline">
            <div className="panel-heading"><h2>Timeline</h2></div>
            {updates.length ? updates.map((update) => (
              <div className="timeline-entry" key={update.id}>
                <span className="timeline-dot" />
                <div><strong>{update.user?.name || 'System'}</strong><p>{update.message}</p><small>{new Date(update.createdAt).toLocaleString()}</small></div>
              </div>
            )) : <EmptyState title="No updates" message="No timeline updates have been recorded." />}
            {canManage && (
              <form className="timeline-form" onSubmit={addTimelineUpdate}>
                <MutationError error={timelineError} />
                <label className="operation-field">
                  Add a timeline note
                  <textarea
                    value={timelineMessage}
                    onChange={(event) => setTimelineMessage(event.target.value)}
                    maxLength={1000}
                    rows={3}
                    required
                    disabled={busy}
                  />
                  <small>{timelineMessage.length}/1000 characters</small>
                </label>
                <button type="submit" className="primary-button" disabled={busy}>
                  {timelineSubmitting ? 'Adding note...' : 'Add note'}
                </button>
              </form>
            )}
          </div>
        </article>
        <aside className="panel detail-meta">
          <h2>Details</h2>
          <dl>
            <div><dt>Service</dt><dd>{incident.service?.name || 'Unavailable'}</dd></div>
            <div><dt>Severity</dt><dd>{incident.severity}</dd></div>
            <div><dt>Assignee</dt><dd>{incident.assignedTo?.name || 'Unassigned'}</dd></div>
            <div><dt>Created by</dt><dd>{incident.createdBy?.name || 'Unavailable'}</dd></div>
            <div><dt>Created</dt><dd>{new Date(incident.createdAt).toLocaleString()}</dd></div>
            {incident.resolvedAt && <div><dt>Resolved</dt><dd>{new Date(incident.resolvedAt).toLocaleString()}</dd></div>}
          </dl>
        </aside>
      </section>
    </>
  )
}
