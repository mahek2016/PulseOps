import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../api/client'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingState from '../components/LoadingState'

export default function ServicesPage() {
  const [services, setServices] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiRequest('/api/services')
      setServices(data.services)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">Infrastructure catalog</span><h1>Services</h1></div>
      </div>
      {loading ? <LoadingState label="Loading services..." /> : error ? <ErrorState message={error} onRetry={load} /> : !services.length ? (
        <div className="panel"><EmptyState title="No services" message="No services have been registered." /></div>
      ) : (
        <div className="service-card-grid">
          {services.map((service) => (
            <article className="panel service-card" key={service.id}>
              <div className="service-card-heading">
                <span className={`service-status service-status-${service.status}`} />
                <span className={`status-badge status-${service.status}`}>{service.status}</span>
              </div>
              <h2>{service.name}</h2>
              <p>{service.description || 'No description provided.'}</p>
              <dl>
                <div><dt>Environment</dt><dd>{service.environment}</dd></div>
                <div><dt>Owner</dt><dd>{service.owner || 'Unassigned'}</dd></div>
                <div><dt>Created by</dt><dd>{service.createdBy?.name || 'Unavailable'}</dd></div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
