import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './SeasonsPage.css'

interface SeasonData {
  id: number; name: string; description?: string
  badgeIcon?: string; badgeColor?: string
  endDate: string; daysLeft: number; progress: number
  myPoints: number
  rankings: {
    rank: number; userId: number; points: number
    fullName: string; initials: string; isCurrentUser: boolean; medal: string
  }[]
}

interface SeasonItem {
  id: number; name: string; isActive: boolean
  badgeIcon?: string; badgeColor?: string
  startDate: string; endDate: string; description?: string
}

export default function SeasonsPage() {
  const { user } = useAuth()
  const [current, setCurrent] = useState<SeasonData | null>(null)
  const [all, setAll]         = useState<SeasonItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/seasons/current').then(r => setCurrent(r.data)),
      api.get('/seasons/all').then(r => setAll(r.data))
    ]).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="loading">⏳ Загрузка...</div>

  return (
    <div className="seasons-page">
      <h1 className="page-title">🏅 Сезонная активность</h1>

      {current ? (
        <div className="season-hero card">
          <div className="season-badge" style={{ background: current.badgeColor ?? '#8E24AA' }}>
            {current.badgeIcon ?? '🏅'}
          </div>
          <div className="season-info">
            <h2 className="season-name">{current.name}</h2>
            {current.description && <p className="season-desc">{current.description}</p>}

            <div className="season-meta-row">
              <span className="season-chip">📅 До {current.endDate}</span>
              <span className="season-chip">⏳ Осталось {current.daysLeft} дн.</span>
              <span className="season-chip highlight">⭐ Мои очки: {current.myPoints}</span>
            </div>

            <div className="season-progress-wrap">
              <div className="season-progress-bar" style={{ width: `${current.progress}%` }} />
            </div>
            <div className="season-progress-label">{current.progress}% сезона прошло</div>
          </div>
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '40px', color: '#6B7280' }}>
          🌙 Активного сезона нет. Ожидайте следующего!
        </div>
      )}

      {current && (
        <div className="card">
          <h3 className="section-heading">🏆 Рейтинг сезона</h3>
          <div className="season-ranking">
            {current.rankings.map(r => (
              <div key={r.userId}
                className={`ranking-row ${r.isCurrentUser ? 'is-me' : ''} ${r.rank <= 3 ? 'top-three' : ''}`}>
                <div className="rank-number">
                  {r.medal ? <span className="medal">{r.medal}</span> : `#${r.rank}`}
                </div>
                <div className="rank-avatar">{r.initials}</div>
                <div className="rank-name">{r.fullName} {r.isCurrentUser && <span className="you-chip">Вы</span>}</div>
                <div className="rank-points">⭐ {r.points}</div>
              </div>
            ))}
            {current.rankings.length === 0 && (
              <div style={{ textAlign: 'center', padding: 24, color: '#9CA3AF' }}>Нет данных</div>
            )}
          </div>
        </div>
      )}

      {all.length > 0 && (
        <div className="card">
          <h3 className="section-heading">📜 Все сезоны</h3>
          <div className="all-seasons">
            {all.map(s => (
              <div key={s.id} className={`season-item ${s.isActive ? 'active' : ''}`}>
                <div className="season-item-badge" style={{ background: s.badgeColor ?? '#E5E7EB' }}>
                  {s.badgeIcon ?? '🏅'}
                </div>
                <div className="season-item-info">
                  <div className="season-item-name">{s.name}</div>
                  <div className="season-item-dates">{s.startDate} — {s.endDate}</div>
                  {s.description && <div className="season-item-desc">{s.description}</div>}
                </div>
                {s.isActive && <span className="active-chip">Активный</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
