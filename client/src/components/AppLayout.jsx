import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: '⌂' },
  { to: '/incidents', label: 'Incidents', icon: '!' },
  { to: '/services', label: 'Services', icon: '◫' },
]

export default function AppLayout() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)

  return (
    <div className="app-shell">
      <aside className={open ? 'sidebar is-open' : 'sidebar'}>
        <button className="sidebar-close" type="button" onClick={() => setOpen(false)} aria-label="Close navigation">×</button>
        <div className="brand">
          <span className="brand-mark">P</span>
          <span>PulseOps</span>
        </div>
        <nav className="side-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)}>
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-status">
          <span className="status-dot" />
          Platform operational
        </div>
      </aside>
      {open && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <div className="main-shell">
        <header className="topbar">
          <button className="menu-button" type="button" onClick={() => setOpen(true)} aria-label="Open navigation">☰</button>
          <div className="topbar-search" aria-hidden="true">Cloud reliability workspace</div>
          <div className="topbar-user">
            <div className="avatar">{user?.name?.charAt(0)?.toUpperCase() || 'U'}</div>
            <div>
              <strong>{user?.name}</strong>
              <span>{user?.role}</span>
            </div>
            <button type="button" className="text-button" onClick={logout}>Log out</button>
          </div>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
