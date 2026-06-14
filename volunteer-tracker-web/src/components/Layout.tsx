import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Layout.css'

const navItems = [
  { to: '/dashboard', label: 'Главная',        icon: '🏠' },
  { to: '/projects',  label: 'Мои проекты',    icon: '📁' },
  { to: '/gradebook', label: 'Зачётная книжка',icon: '📋' },
  { to: '/rating',    label: 'Рейтинг',        icon: '🏆' },
  { to: '/exchange',  label: 'Биржа проектов', icon: '🏪' },
  { to: '/hours',     label: 'Мои часы',        icon: '🕐' },
  { to: '/calendar',  label: 'Календарь',      icon: '📅' },
  { to: '/seasons',   label: 'Сезоны',         icon: '🏅' },
  { to: '/analytics', label: 'Аналитика',      icon: '📊' },
  { to: '/thanks',    label: 'Благодарности',  icon: '💌' },
  { to: '/search',    label: 'Поиск людей',    icon: '🔍' },
]

export default function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()

  const roleLabel =
    user?.role === 'admin'          ? 'Администратор' :
    user?.role === 'project_leader' ? 'Руководитель'  : 'Студент'

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase()

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo-wrap">🎓</div>
          <span className="sidebar-brand">StudentHub</span>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section">Меню</div>

          {navItems.map(item => (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}

          <NavLink to={`/profile/${user?.id}`}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            <span className="nav-icon">👤</span>
            Профиль
          </NavLink>

          {isAdmin && (
            <>
              <div className="nav-section">Управление</div>
              <NavLink to="/admin"
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
                <span className="nav-icon">⚙️</span>
                Администрирование
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <NavLink to={`/profile/${user?.id}`} className="user-info">
            <div className="user-avatar">
              {user?.avatarUrl
                ? <img src={user.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                : initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="user-name" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.firstName} {user?.lastName}
                </span>
                {user?.selectedBadgeIcon && (
                  <span title={user.selectedBadgeName ?? ''} style={{
                    background: user.selectedBadgeColor ?? '#E5E7EB',
                    borderRadius: 6, padding: '1px 5px', fontSize: 13, flexShrink: 0
                  }}>{user.selectedBadgeIcon}</span>
                )}
              </div>
              <div className="user-role">{roleLabel}</div>
            </div>
          </NavLink>
          <button onClick={() => { logout(); navigate('/login') }}
            className="logout-btn" title="Выйти">↩️</button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
