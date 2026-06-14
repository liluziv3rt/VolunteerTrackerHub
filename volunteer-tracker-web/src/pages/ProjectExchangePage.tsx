import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import { PROJECT_CATEGORIES } from '../constants/categories'
import './ProjectExchangePage.css'

interface ExchangeProject {
  id: number; title: string; shortDescription?: string; endDate: string
  maxPoints: number; category?: string; ratingAvg?: number; ratingCount?: number
  participantsCount: number; maxParticipants?: number; isFull: boolean; isHot: boolean
  canJoin: boolean; requestStatus?: string; leaderId: number; leaderName: string
  isCurrentUserLeader: boolean
}

const sortOptions = [
  { label: 'Новые',    value: 'newest'   },
  { label: 'Дедлайн', value: 'deadline' },
  { label: 'Баллы',   value: 'points'   },
  { label: 'Рейтинг', value: 'rating'   },
]

function StarRating({ value }: { value: number }) {
  return (
    <span style={{ color: '#FB8C00', fontSize: 13 }}>
      {'★'.repeat(Math.round(value))}{'☆'.repeat(5 - Math.round(value))}
      <span style={{ color: '#9CA3AF', marginLeft: 4 }}>({value.toFixed(1)})</span>
    </span>
  )
}

export default function ProjectExchangePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [projects,    setProjects]    = useState<ExchangeProject[]>([])
  const [categories,  setCategories]  = useState<string[]>([])
  const [loading,     setLoading]     = useState(true)
  const [category,    setCategory]    = useState('')
  const [minPoints,   setMinPoints]   = useState('')
  const [maxPoints,   setMaxPoints]   = useState('')
  const [sort,        setSort]        = useState('newest')
  const [searchQ,     setSearchQ]     = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (category)           params.set('category', category)
      if (minPoints)          params.set('minPoints', minPoints)
      if (maxPoints)          params.set('maxPoints', maxPoints)
      if (sort !== 'newest')  params.set('sort', sort)
      const res = await api.get(`/projects/exchange?${params}`)
      setProjects(res.data.projects)
      setCategories(res.data.categories ?? [])
    } finally { setLoading(false) }
  }, [category, minPoints, maxPoints, sort])

  useEffect(() => { load() }, [load])

  const join = async (id: number) => {
    await api.post(`/projects/${id}/join`)
    load()
  }

  const filtered = searchQ
    ? projects.filter(p =>
        p.title.toLowerCase().includes(searchQ.toLowerCase()) ||
        (p.shortDescription?.toLowerCase().includes(searchQ.toLowerCase())) ||
        (p.leaderName.toLowerCase().includes(searchQ.toLowerCase()))
      )
    : projects

  const hot  = filtered.filter(p => p.isHot)
  const rest = filtered.filter(p => !p.isHot)

  return (
    <div className="exchange-page">
      <div className="exchange-header">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>🏪 Биржа проектов</h1>
          <p style={{ color: '#9CA3AF', fontSize: 14 }}>Найди проект, который тебя вдохновит</p>
        </div>
        <div className="exchange-stats">
          <div className="ex-stat"><span className="ex-stat-val">{projects.length}</span><span>доступно</span></div>
          <div className="ex-stat"><span className="ex-stat-val" style={{ color: '#EA4335' }}>{hot.length}</span><span>🔥 горящих</span></div>
        </div>
      </div>

      {/* Filters */}
      <div className="card exchange-filters">
        <input className="input exchange-search" placeholder="🔍 Поиск по названию, описанию..." value={searchQ} onChange={e => setSearchQ(e.target.value)} />
        <div className="exchange-filter-row">
          <div>
            <label className="label">Категория</label>
            <select className="input" style={{ width: 190 }} value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">Все категории</option>
              {PROJECT_CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.icon} {c.value}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Баллы от</label>
            <input className="input" style={{ width: 100 }} type="number" min={0} value={minPoints} onChange={e => setMinPoints(e.target.value)} placeholder="0" />
          </div>
          <div>
            <label className="label">Баллы до</label>
            <input className="input" style={{ width: 100 }} type="number" min={0} value={maxPoints} onChange={e => setMaxPoints(e.target.value)} placeholder="∞" />
          </div>
          <div>
            <label className="label">Сортировка</label>
            <div className="ex-sort-pills">
              {sortOptions.map(s => (
                <button key={s.value} className={`filter-pill${sort === s.value ? ' active' : ''}`}
                  onClick={() => setSort(s.value)}>{s.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading ? <div className="loading">⏳ Загрузка...</div> : (
        <>
          {/* Hot projects */}
          {hot.length > 0 && (
            <div>
              <div className="exchange-section-title">🔥 Горящие дедлайны</div>
              <div className="exchange-grid">
                {hot.map(p => <ProjectCard key={p.id} p={p} onJoin={join} onProfile={() => navigate(`/profile/${p.leaderId}`)} />)}
              </div>
            </div>
          )}

          {/* All projects */}
          {rest.length > 0 && (
            <div>
              {hot.length > 0 && <div className="exchange-section-title">📋 Все проекты</div>}
              <div className="exchange-grid">
                {rest.map(p => <ProjectCard key={p.id} p={p} onJoin={join} onProfile={() => navigate(`/profile/${p.leaderId}`)} />)}
              </div>
            </div>
          )}

          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: 60, color: '#9CA3AF' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🤷</div>
              <p>Нет доступных проектов с такими параметрами</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function ProjectCard({ p, onJoin, onProfile }: { p: ExchangeProject; onJoin: (id: number) => void; onProfile: () => void }) {
  const pct = p.maxParticipants ? (p.participantsCount / p.maxParticipants * 100) : null

  return (
    <div className={`ex-card ${p.isHot ? 'ex-card-hot' : ''}`}>
      <div className="ex-card-header">
        <div style={{ flex: 1 }}>
          <h3 className="ex-card-title">{p.title}</h3>
          {p.category && <span className="ex-category">{p.category}</span>}
        </div>
        {p.isHot && <span className="ex-hot-badge">🔥 Скоро дедлайн</span>}
      </div>

      {p.shortDescription && <p className="ex-desc">{p.shortDescription}</p>}

      <div className="ex-meta">
        <span>📅 до {p.endDate}</span>
        <span>⭐ {p.maxPoints} б.</span>
        {(p.ratingAvg ?? 0) > 0 && <StarRating value={p.ratingAvg!} />}
      </div>

      {pct !== null && (
        <div className="ex-participants">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#6B7280', marginBottom: 4 }}>
            <span>👥 {p.participantsCount} / {p.maxParticipants} участников</span>
            {p.isFull && <span style={{ color: '#EA4335', fontWeight: 600 }}>Мест нет</span>}
          </div>
          <div className="ex-progress-track">
            <div className="ex-progress-fill" style={{ width: `${Math.min(pct, 100)}%`, background: p.isFull ? '#EA4335' : '#1A73E8' }} />
          </div>
        </div>
      )}

      <div className="ex-card-footer">
        <button className="ex-leader" onClick={onProfile}>👤 {p.leaderName}</button>
        <div>
          {p.isCurrentUserLeader && <span className="badge" style={{ background: '#E8F0FE', color: '#1A73E8', marginRight: 8 }}>Ваш проект</span>}
          {p.requestStatus === 'pending' && <span className="badge" style={{ background: '#FFF3E0', color: '#FB8C00' }}>⏳ На рассмотрении</span>}
          {p.requestStatus === 'approved' && <span className="badge" style={{ background: '#E6F4EA', color: '#34A853' }}>✓ Участник</span>}
          {p.canJoin && (
            <button className="btn btn-primary btn-sm" onClick={() => onJoin(p.id)}>Вступить</button>
          )}
        </div>
      </div>
    </div>
  )
}
