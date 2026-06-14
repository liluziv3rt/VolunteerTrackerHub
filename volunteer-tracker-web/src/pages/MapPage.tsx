import { useEffect, useState } from 'react'
import api from '../api/client'
import { PROJECT_CATEGORIES } from '../constants/categories'
import './MapPage.css'

interface Project {
  id: number; title: string; description?: string; category?: string
  status: string; latitude?: number; longitude?: number; address?: string
  maxPoints?: number; endDate?: string; leaderName?: string
}

function yandexUrl(p: Project): string {
  if (p.latitude && p.longitude)
    return `https://yandex.ru/maps/?ll=${p.longitude},${p.latitude}&z=15&pt=${p.longitude},${p.latitude},pm2rdm`
  if (p.address)
    return `https://yandex.ru/maps/?text=${encodeURIComponent(p.address)}`
  return `https://yandex.ru/maps/?text=${encodeURIComponent(p.title)}`
}

const STATUS_LABEL: Record<string, string>      = { open: 'Открыт', closed: 'Закрыт', paused: 'Приостановлен' }
const STATUS_COLOR: Record<string, [string,string]> = {
  open:   ['#E6F4EA', '#34A853'],
  closed: ['#FDECEA', '#EA4335'],
  paused: ['#FFF3E0', '#FB8C00'],
}

export default function MapPage() {
  const [projects,  setProjects]  = useState<Project[]>([])
  const [loading,   setLoading]   = useState(true)
  const [search,    setSearch]    = useState('')
  const [category,  setCategory]  = useState('')
  const [onlyGeo,   setOnlyGeo]   = useState(false)

  useEffect(() => {
    api.get('/projects/exchange')
      .then(r => setProjects(r.data))
      .finally(() => setLoading(false))
  }, [])

  const filtered = projects.filter(p => {
    if (onlyGeo && !p.latitude && !p.address) return false
    if (search && !p.title.toLowerCase().includes(search.toLowerCase()) &&
        !(p.address ?? '').toLowerCase().includes(search.toLowerCase())) return false
    if (category && p.category !== category) return false
    return true
  })

  const withGeo = projects.filter(p => p.latitude || p.address).length

  return (
    <div className="map-page">
      <div className="map-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>🗺️ Карта проектов</h1>
          <p style={{ color: '#6B7280', fontSize: 13, margin: 0 }}>
            Нажмите «Открыть в Яндекс Картах» чтобы увидеть место проведения
          </p>
        </div>
        <div className="map-filters">
          <input className="input map-search" placeholder="Поиск..." value={search}
            onChange={e => setSearch(e.target.value)} />
          <select className="input" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">Все категории</option>
            {PROJECT_CATEGORIES.map(c => (
              <option key={c.value} value={c.value}>{c.icon} {c.value}</option>
            ))}
          </select>
          <label className="geo-toggle">
            <input type="checkbox" checked={onlyGeo} onChange={e => setOnlyGeo(e.target.checked)} />
            Только с адресом
          </label>
        </div>
      </div>

      <div className="map-stats-row">
        <div className="map-stat-chip">📋 Всего проектов: <b>{projects.length}</b></div>
        <div className="map-stat-chip">📍 С адресом: <b>{withGeo}</b></div>
        <div className="map-stat-chip">🔍 Показано: <b>{filtered.length}</b></div>
      </div>

      {loading && <div className="loading">⏳ Загрузка...</div>}

      {!loading && filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: '#9CA3AF' }}>
          📭 Нет проектов по текущему фильтру
        </div>
      )}

      <div className="map-cards-grid">
        {filtered.map(p => {
          const [statBg, statClr] = STATUS_COLOR[p.status] ?? ['#F3F4F6', '#6B7280']
          const catIcon = PROJECT_CATEGORIES.find(c => c.value === p.category)?.icon ?? '📂'
          const hasGeo  = !!(p.latitude || p.address)
          return (
            <div key={p.id} className="map-project-card card">
              <div className="mpc-header">
                <div className="mpc-title">{p.title}</div>
                <span className="mpc-status" style={{ background: statBg, color: statClr }}>
                  {STATUS_LABEL[p.status] ?? p.status}
                </span>
              </div>

              {p.category && (
                <div className="mpc-cat">{catIcon} {p.category}</div>
              )}

              {p.address ? (
                <div className="mpc-address">📍 {p.address}</div>
              ) : (
                <div className="mpc-no-address">📍 Адрес не указан</div>
              )}

              <div className="mpc-meta-row">
                {p.maxPoints && <span>⭐ {p.maxPoints} баллов</span>}
                {p.endDate   && <span>📅 до {p.endDate}</span>}
                {p.leaderName && <span>👤 {p.leaderName}</span>}
              </div>

              <a
                href={yandexUrl(p)}
                target="_blank"
                rel="noreferrer"
                className={`mpc-yandex-btn ${!hasGeo ? 'dim' : ''}`}
              >
                🗺️ Открыть в Яндекс Картах
              </a>
            </div>
          )
        })}
      </div>
    </div>
  )
}
