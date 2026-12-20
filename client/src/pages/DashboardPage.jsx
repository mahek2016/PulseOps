import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api/client'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingState from '../components/LoadingState'

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [health, incidentData, serviceData] = await Promise.all([
        apiRequest('/api/health'),
        apiRequest('/api/incidents?page=1&limit=100'),
        apiRequest('/api/services'),
      ])
      setData({ health, incidentData, serviceData })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <LoadingState label="Loading reliability overview..." />
  if (error) return <ErrorState message={error} onRetry={load} />

  const incidents = data.incidentData.incidents
  const services = data.serviceData.services
  const active = incidents.filter((incident) => incident.status !== 'Resolved')
  const p1 = active.filter((incident) => incident.severity === 'P1')
  const recent = incidents.slice(0, 5)

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Operations overview</span>
          <h1>Reliability dashboard</h1>
        </div>
        <Link className="primary-button" to="/incidents">View incidents</Link>
      </div>

      <section className="metric-grid" aria-label="Reliability metrics">
        <article className="metric-card"><span className="metric-label">Active incidents</span><strong>{active.length}</strong><small>Not resolved</small></article>
        <article className="metric-card"><span className="metric-label">P1 incidents</span><strong>{p1.length}</strong><small>Critical priority</small></article>
        <article className="metric-card"><span className="metric-label">Services</span><strong>{services.length}</strong><small>Registered</small></article>
        <article className="metric-card"><span className="metric-label">API health</span><strong className="health-value">{data.health.status}</strong><small>{data.health.service}</small></article>
      </section>

      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-heading"><div><span className="eyebrow">Incident feed</span><h2>Recent incidents</h2></div><Link className="text-link" to="/incidents">View all</Link></div>
          {recent.length ? (
            <div className="incident-list">
              {recent.map((incident) => (
                <Link className="incident-row" to={`/incidents/${incident.id}`} key={incident.id}>
                  <span className={`severity severity-${incident.severity.toLowerCase()}`}>{incident.severity}</span>
                  <div className="incident-row-main"><strong>{incident.title}</strong><span>{incident.service?.name || 'Service unavailable'}</span></div>
                  <span className={`status-badge status-${incident.status.toLowerCase()}`}>{incident.status}</span>
                </Link>
              ))}
            </div>
          ) : <EmptyState title="No incidents" message="No incident records are available." />}
        </article>

        <article className="panel">
          <div className="panel-heading"><div><span className="eyebrow">Catalog</span><h2>Service health</h2></div><Link className="text-link" to="/services">Manage</Link></div>
          {services.length ? (
            <div className="service-list">
              {services.slice(0, 6).map((service) => (
                <div className="service-row" key={service.id}>
                  <span className={`service-status service-status-${service.status}`} />
                  <div><strong>{service.name}</strong><span>{service.environment}</span></div>
                  <span className="service-status-label">{service.status}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState title="No services" message="No services have been registered." />}
        </article>
      </section>
    </>
  )
}
