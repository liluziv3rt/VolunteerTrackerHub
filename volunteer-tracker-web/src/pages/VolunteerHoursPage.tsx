import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import './VolunteerHoursPage.css'

interface Stats {
  totalHours: number; monthHours: number
  totalCheckins: number; approvedCheckins: number; pendingCheckins: number
  currentStreak: number; maxStreak: number; totalActiveDays: number
  engagementScore: number; trustScore: number
  hoursByProject: { projectId: number; title: string; hours: number }[]
  heatmap: Record<string, number>
  monthlyChart: { month: string; hours: number }[]
}

interface Checkin {
  id: number; date: string; hours: number; comment?: string
  status: string; approvedHours?: number; projectTitle?: string
  projectId: number; autoApproved?: boolean; createdAt: string
}

const STATUS_COLOR: Record<string, [string,string]> = {
  approved: ['#E6F4EA', '#34A853'],
  pending:  ['#FFF3E0', '#FB8C00'],
  rejected: ['#FDECEA', '#EA4335'],
}
const STATUS_LABEL: Record<string, string> = {
  approved: '✅ Подтверждено',
  pending:  '⏳ На проверке',
  rejected: '❌ Отклонено',
}

function Heatmap({ data }: { data: Record<string, number> }) {
  const today    = new Date()
  const weeks    = 26
  const cols: Date[][] = []
  // Build grid (Sunday-based, 26 weeks back)
  const startDate = new Date(today)
  startDate.setDate(startDate.getDate() - weeks * 7)
  startDate.setDate(startDate.getDate() - startDate.getDay())

  for (let w = 0; w < weeks; w++) {
    const col: Date[] = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(startDate)
      date.setDate(startDate.getDate() + w * 7 + d)
      col.push(date)
    }
    cols.push(col)
  }

  const getColor = (hours: number) => {
    if (hours === 0) return '#E5E7EB'
    if (hours < 2)  return '#BBF7D0'
    if (hours < 4)  return '#4ADE80'
    if (hours < 6)  return '#16A34A'
    return '#14532D'
  }

  const months = cols.map(col => {
    const d = col[0]
    return new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString('ru-RU', { month: 'short' })
  })

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-months">
        {months.filter((m, i, arr) => i === 0 || m !== arr[i-1]).map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>
      <div className="heatmap-grid">
        {cols.map((col, wi) => (
          <div key={wi} className="heatmap-col">
            {col.map((date, di) => {
              const key   = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
              const hours = data[key] ?? 0
              return (
                <div key={di} className="heatmap-cell"
                  style={{ background: getColor(hours) }}
                  title={`${date.toLocaleDateString('ru-RU')}: ${hours} ч.`} />
              )
            })}
          </div>
        ))}
      </div>
      <div className="heatmap-legend">
        <span>меньше</span>
        {[0, 1, 3, 5, 7].map(h => (
          <div key={h} style={{ width: 12, height: 12, borderRadius: 3, background: getColor(h) }} />
        ))}
        <span>больше</span>
      </div>
    </div>
  )
}

function EngagementGauge({ score, label }: { score: number; label: string }) {
  const color = score >= 70 ? '#34A853' : score >= 40 ? '#FB8C00' : '#EA4335'
  const r = 38, circ = 2 * Math.PI * r
  const fill = circ - (score / 100) * circ
  return (
    <div className="gauge-wrap">
      <svg width={100} height={100} viewBox="0 0 100 100">
        <circle cx={50} cy={50} r={r} fill="none" stroke="#E5E7EB" strokeWidth={10} />
        <circle cx={50} cy={50} r={r} fill="none" stroke={color} strokeWidth={10}
          strokeDasharray={circ} strokeDashoffset={fill}
          strokeLinecap="round"
          transform="rotate(-90 50 50)" />
        <text x={50} y={45} textAnchor="middle" fontSize={16} fontWeight={700} fill={color}>{Math.round(score)}</text>
        <text x={50} y={60} textAnchor="middle" fontSize={9} fill="#9CA3AF">/ 100</text>
      </svg>
      <div className="gauge-label">{label}</div>
    </div>
  )
}

export default function VolunteerHoursPage() {
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [stats,    setStats]    = useState<Stats | null>(null)
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [loading,  setLoading]  = useState(true)
  const [tab,      setTab]      = useState<'overview' | 'history'>('overview')

  const load = async () => {
    if (!user) return
    setLoading(true)
    try {
      const [s, c] = await Promise.all([
        api.get(`/checkins/stats/${user.id}`),
        api.get('/checkins/my?page=1')
      ])
      setStats(s.data)
      setCheckins(c.data.items)
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [user])

  if (loading || !stats) return <div className="loading">⏳ Загрузка...</div>

  const trustLabel = stats.trustScore >= 75 ? '🤖 Авто-одобрение' : stats.trustScore >= 50 ? '👍 Хороший' : '⚠️ Требует проверки'
  const engLabel = stats.engagementScore >= 70 ? '🔥 Высокая' : stats.engagementScore >= 40 ? '📈 Средняя' : '📉 Низкая'
  const maxBar = Math.max(...stats.monthlyChart.map(m => m.hours), 1)

  return (
    <div className="hours-page">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>🕐 Волонтёрские часы</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          {isAdmin && (
            <button className="btn btn-outline" onClick={() => navigate('/hours/admin')}>
              🔧 Панель проверки
            </button>
          )}
          <button className="btn btn-primary" onClick={() => navigate('/projects')}>
            + Отметить участие
          </button>
        </div>
      </div>
      <p style={{ color: '#6B7280', fontSize: 13, marginBottom: 24 }}>
        Отмечай участие в проектах ежедневно, чтобы подтвердить часы и повысить рейтинг доверия
      </p>

      {/* Key stats */}
      <div className="hours-stats-grid">
        <div className="h-stat" style={{ background: '#E3F2FD' }}>
          <div className="h-stat-icon">🕐</div>
          <div className="h-stat-value" style={{ color: '#1E88E5' }}>{stats.totalHours.toFixed(1)}</div>
          <div className="h-stat-label">Часов всего</div>
        </div>
        <div className="h-stat" style={{ background: '#E8F5E9' }}>
          <div className="h-stat-icon">📅</div>
          <div className="h-stat-value" style={{ color: '#43A047' }}>{stats.monthHours.toFixed(1)}</div>
          <div className="h-stat-label">Часов за месяц</div>
        </div>
        <div className="h-stat" style={{ background: '#FFF3E0' }}>
          <div className="h-stat-icon">✅</div>
          <div className="h-stat-value" style={{ color: '#FB8C00' }}>{stats.approvedCheckins}</div>
          <div className="h-stat-label">Подтверждено отметок</div>
        </div>
        <div className="h-stat" style={{ background: stats.pendingCheckins > 0 ? '#FFF8E1' : '#F3F4F6' }}>
          <div className="h-stat-icon">⏳</div>
          <div className="h-stat-value" style={{ color: stats.pendingCheckins > 0 ? '#F59E0B' : '#9CA3AF' }}>
            {stats.pendingCheckins}
          </div>
          <div className="h-stat-label">Ожидают проверки</div>
        </div>
        <div className="h-stat" style={{ background: '#FCE4EC' }}>
          <div className="h-stat-icon">🔥</div>
          <div className="h-stat-value" style={{ color: '#E91E63' }}>{stats.currentStreak}</div>
          <div className="h-stat-label">Серия (дн.)</div>
          <div style={{ fontSize: 11, color: '#9CA3AF' }}>Макс: {stats.maxStreak}</div>
        </div>
        <div className="h-stat" style={{ background: '#F3E5F5' }}>
          <div className="h-stat-icon">📊</div>
          <div className="h-stat-value" style={{ color: '#8E24AA' }}>{stats.totalActiveDays}</div>
          <div className="h-stat-label">Активных дней</div>
        </div>
      </div>

      {/* Engagement + Trust */}
      <div className="card engagement-card">
        <h3 className="section-heading">Показатели вовлечённости</h3>
        <div style={{ display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap' }}>
          <EngagementGauge score={stats.engagementScore} label={`Вовлечённость\n${engLabel}`} />
          <EngagementGauge score={stats.trustScore} label={`Рейтинг доверия\n${trustLabel}`} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <p style={{ fontSize: 13, color: '#374151', marginBottom: 8 }}>
              <b>Вовлечённость</b> — комплексный показатель: регулярность отметок, выполнение задач, активность в чате, благодарности и участие в сезонах.
            </p>
            <p style={{ fontSize: 13, color: '#374151' }}>
              <b>Рейтинг доверия</b> — чем выше, тем больше шансов на автоматическое подтверждение часов. При рейтинге <b>≥ 75</b> отметки подтверждаются мгновенно.
            </p>
            {stats.trustScore >= 75 && (
              <div style={{ background: '#E6F4EA', borderRadius: 8, padding: '8px 12px', marginTop: 8, fontSize: 13, color: '#34A853' }}>
                🤖 Ваши отметки подтверждаются автоматически!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
          📊 Обзор
        </button>
        <button className={`tab ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          📋 История отметок ({stats.totalCheckins})
        </button>
      </div>

      {tab === 'overview' && (
        <>
          {/* Activity heatmap */}
          <div className="card">
            <h3 className="section-heading">🗓️ Активность за полгода</h3>
            <Heatmap data={stats.heatmap} />
          </div>

          {/* Monthly chart */}
          <div className="card">
            <h3 className="section-heading">📈 Часы по месяцам</h3>
            <div className="monthly-bars">
              {stats.monthlyChart.map((m, i) => (
                <div key={i} className="monthly-bar-col">
                  <div className="monthly-bar-val">{m.hours > 0 ? m.hours : ''}</div>
                  <div className="monthly-bar-fill"
                    style={{ height: `${Math.round((m.hours / maxBar) * 120)}px` }} />
                  <div className="monthly-bar-label">{m.month}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Hours by project */}
          {stats.hoursByProject.length > 0 && (
            <div className="card">
              <h3 className="section-heading">📁 Часы по проектам</h3>
              <div className="project-hours-list">
                {stats.hoursByProject.map((p, i) => {
                  const maxH = stats.hoursByProject[0].hours
                  return (
                    <div key={p.projectId} className="ph-row">
                      <div className="ph-rank">#{i + 1}</div>
                      <div className="ph-info">
                        <div className="ph-title">{p.title}</div>
                        <div className="ph-bar-wrap">
                          <div className="ph-bar-fill" style={{ width: `${(p.hours / maxH) * 100}%` }} />
                        </div>
                      </div>
                      <div className="ph-hours">{Number(p.hours).toFixed(1)} ч.</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <div className="card">
          {checkins.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 48, color: '#9CA3AF' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
              <p>Отметок ещё нет. Участвуй в проектах и отмечай активность!</p>
            </div>
          ) : (
            <div className="checkins-list">
              {checkins.map(c => {
                const [bg, clr] = STATUS_COLOR[c.status] ?? ['#F3F4F6', '#6B7280']
                return (
                  <div key={c.id} className="checkin-row">
                    <div className="cr-date">{c.date}</div>
                    <div className="cr-info">
                      <div className="cr-project">{c.projectTitle}</div>
                      {c.comment && <div className="cr-comment">{c.comment}</div>}
                    </div>
                    <div className="cr-hours">{c.approvedHours ?? c.hours} ч.</div>
                    <div className="cr-status" style={{ background: bg, color: clr }}>
                      {STATUS_LABEL[c.status]}
                      {c.autoApproved && <span style={{ marginLeft: 4, fontSize: 10 }}>🤖</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
