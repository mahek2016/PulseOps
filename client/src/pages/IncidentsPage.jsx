import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingState from '../components/LoadingState'

const EMPTY_INCIDENT_FORM = {
  title: '',
  description: '',
  service: '',
  severity: 'P3',
}

export default function IncidentsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [services, setServices] = useState([])
  const [filters, setFilters] = useState({ status: '', severity: '', service: '', page: 1 })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState(EMPTY_INCIDENT_FORM)
  const [createError, setCreateError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ page: String(filters.page), limit: '20' })
    if (filters.status) params.set('status', filters.status)
    if (filters.severity) params.set('severity', filters.severity)
    if (filters.service) params.set('service', filters.service)
    try {
      const [incidentData, serviceData] = await Promise.all([
        apiRequest(`/api/incidents?${params}`),
        apiRequest('/api/services'),
      ])
      setData(incidentData)
      setServices(serviceData.services)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => { load() }, [load])

  function setFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value, page: 1 }))
  }

  function closeCreateForm() {
    if (submitting) return
    setCreateOpen(false)
    setCreateForm(EMPTY_INCIDENT_FORM)
    setCreateError(null)
  }

  async function handleCreateIncident(event) {
    event.preventDefault()
    setSubmitting(true)
    setCreateError(null)

    try {
      const response = await apiRequest('/api/incidents', {
        method: 'POST',
        body: JSON.stringify({
          title: createForm.title.trim(),
          description: createForm.description.trim(),
          service: createForm.service,
          severity: createForm.severity,
        }),
      })

      setCreateOpen(false)
      setCreateForm(EMPTY_INCIDENT_FORM)
      await load()

      if (response.incident?.id) {
        navigate(`/incidents/${response.incident.id}`)
      }
    } catch (requestError) {
      setCreateError(requestError)
    } finally {
      setSubmitting(false)
    }
  }

  const canCreateIncident = ['admin', 'responder'].includes(user?.role)

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">Incident operations</span><h1>Incidents</h1></div>
        {canCreateIncident && (
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setCreateForm(EMPTY_INCIDENT_FORM)
              setCreateError(null)
              setCreateOpen(true)
            }}
          >
            Create incident
          </button>
        )}
      </div>
      <section className="filter-bar" aria-label="Incident filters">
        <label>Status<select value={filters.status} onChange={(event) => setFilter('status', event.target.value)}><option value="">All statuses</option>{['Open','Investigating','Identified','Monitoring','Resolved'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Severity<select value={filters.severity} onChange={(event) => setFilter('severity', event.target.value)}><option value="">All severities</option>{['P1','P2','P3','P4'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Service<select value={filters.service} onChange={(event) => setFilter('service', event.target.value)}><option value="">All services</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
      </section>

      {createOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCreateForm()
          }}
        >
          <section
            className="incident-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-incident-title"
          >
            <div className="dialog-heading">
              <div>
                <span className="eyebrow">Incident operations</span>
                <h2 id="create-incident-title">Create incident</h2>
                <p>Capture the issue and the service it affects.</p>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="Close create incident form"
                onClick={closeCreateForm}
                disabled={submitting}
              >
                ×
              </button>
            </div>

            <form className="incident-form" onSubmit={handleCreateIncident}>
              {createError && (
                <div className="form-error" role="alert">
                  <strong>{createError.message}</strong>
                  {createError.errors?.length > 0 && (
                    <ul>
                      {createError.errors.map((item, index) => (
                        <li key={`${item.field}-${index}`}>
                          {item.field && <strong>{item.field}: </strong>}
                          {item.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <label className="incident-form-field">
                Title
                <input
                  type="text"
                  name="title"
                  value={createForm.title}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, title: event.target.value }))
                  }
                  maxLength={150}
                  required
                  autoFocus
                />
                <small>{createForm.title.length}/150 characters</small>
              </label>

              <label className="incident-form-field">
                Description
                <textarea
                  name="description"
                  value={createForm.description}
                  onChange={(event) =>
                    setCreateForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  maxLength={5000}
                  rows={5}
                  required
                />
                <small>{createForm.description.length}/5000 characters</small>
              </label>

              <div className="incident-form-row">
                <label className="incident-form-field">
                  Service
                  <select
                    name="service"
                    value={createForm.service}
                    onChange={(event) =>
                      setCreateForm((current) => ({ ...current, service: event.target.value }))
                    }
                    required
                  >
                    <option value="">Select a service</option>
                    {services.map((service) => (
                      <option key={service.id} value={service.id}>{service.name}</option>
                    ))}
                  </select>
                </label>

                <label className="incident-form-field">
                  Severity
                  <select
                    name="severity"
                    value={createForm.severity}
                    onChange={(event) =>
                      setCreateForm((current) => ({ ...current, severity: event.target.value }))
                    }
                  >
                    {['P1', 'P2', 'P3', 'P4'].map((severity) => (
                      <option key={severity} value={severity}>{severity}</option>
                    ))}
                  </select>
                </label>
              </div>

              {services.length === 0 && (
                <p className="form-hint" role="status">
                  No services are available. Add a service before creating an incident.
                </p>
              )}

              <div className="incident-form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeCreateForm}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={submitting || services.length === 0}
                >
                  {submitting ? 'Creating incident…' : 'Create incident'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {loading ? <LoadingState label="Loading incidents..." /> : error ? <ErrorState message={error} onRetry={load} /> : !data.incidents.length ? (
        <div className="panel"><EmptyState title="No incidents found" message="Try adjusting the active filters." /></div>
      ) : (
        <div className="panel table-panel">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Incident</th><th>Service</th><th>Severity</th><th>Status</th><th>Assigned to</th><th /></tr></thead>
              <tbody>
                {data.incidents.map((incident) => (
                  <tr key={incident.id}>
                    <td><strong>{incident.title}</strong><span className="cell-subtext">{new Date(incident.createdAt).toLocaleDateString()}</span></td>
                    <td>{incident.service?.name || 'Unavailable'}</td>
                    <td><span className={`severity severity-${incident.severity.toLowerCase()}`}>{incident.severity}</span></td>
                    <td><span className={`status-badge status-${incident.status.toLowerCase()}`}>{incident.status}</span></td>
                    <td>{incident.assignedTo?.name || 'Unassigned'}</td>
                    <td><Link className="text-link" to={`/incidents/${incident.id}`}>Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <span>Page {data.pagination.page} of {data.pagination.totalPages}</span>
            <div>
              <button type="button" className="secondary-button" disabled={data.pagination.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</button>
              <button type="button" className="secondary-button" disabled={data.pagination.page >= data.pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
