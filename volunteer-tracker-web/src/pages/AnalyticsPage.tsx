import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import './AnalyticsPage.css'

interface AdminStats {
  totalUsers: number; totalProjects: number; activeProjects: number; closedProjects: number
  totalHours: number; totalPoints: number
  activeUsersWeek: number; newUsersMonth: number
  activityByDay: { date: string; count: number }[]
  pointsByWeek:  { week: string; points: number }[]
  categories:    { category: string; count: number }[]
  topStudents:   { userId: number; actions: number; name: string }[]
  insights: string[]
}

interface UserInsights {
  trend: string; trendPct: number
  totalActions: number; recentActions: number; bestDay: string
  topSkills: { name: string; icon?: string; color?: string; experiencePoints: number; level: number }[]
  favoriteCategory?: string
  aiInsight: string
  recommendations: { id: number; title: string; category?: string; endDate: string; maxPoints?: number }[]
  activityByMonth: { month: string; cnt: number; pts: number }[]
}

function BarChart({ data, valueKey, labelKey, color = '#1A73E8', title }: {
  data: any[]; valueKey: string; labelKey: string; color?: string; title?: string
}) {
  const CHART_H  = 130
  const BAR_W    = 32
  const GAP      = 10
  const AXIS_W   = 36
  const totalW   = AXIS_W + data.length * (BAR_W + GAP) + GAP
  const max      = Math.max(...data.map(d => d[valueKey]), 1)
  const gridVals = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(max * f))

  return (
    <div>
      {title && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 13 }}>
          <div style={{ width: 12, height: 12, borderRadius: 3, background: color }} />
          <span style={{ color: '#374151', fontWeight: 600 }}>{title}</span>
        </div>
      )}
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          width={Math.max(totalW, 200)}
          height={CHART_H + 30}
          style={{ display: 'block', overflow: 'visible' }}
        >
          {/* Grid lines + Y-axis labels */}
          {gridVals.map((v, i) => {
            const y = CHART_H - (v / max) * CHART_H
            return (
              <g key={i}>
                <line x1={AXIS_W} y1={y} x2={totalW} y2={y} stroke="#F3F4F6" strokeWidth="1" />
                <text x={AXIS_W - 4} y={y + 4} textAnchor="end" fontSize="9" fill="#9CA3AF">{v}</text>
              </g>
            )
          })}
          {/* Bars */}
          {data.map((d, i) => {
            const barH = Math.max((d[valueKey] / max) * CHART_H, d[valueKey] > 0 ? 3 : 0)
            const x    = AXIS_W + GAP + i * (BAR_W + GAP)
            const showLabel = d[valueKey] > 0
            const labelY   = barH > 18 ? CHART_H - barH + 12 : CHART_H - barH - 4
            const labelFill = barH > 18 ? '#fff' : color
            return (
              <g key={i}>
                <rect x={x} y={CHART_H - barH} width={BAR_W} height={barH} fill={color} rx={4} opacity={0.85} />
                {showLabel && (
                  <text x={x + BAR_W / 2} y={labelY} textAnchor="middle" fontSize="9" fill={labelFill} fontWeight="700">
                    {d[valueKey]}
                  </text>
                )}
                <text x={x + BAR_W / 2} y={CHART_H + 16} textAnchor="middle" fontSize="9" fill="#9CA3AF">
                  {d[labelKey]}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

function DonutChart({ data }: { data: { category: string; count: number }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0)
  if (total === 0) return <div style={{ textAlign: 'center', color: '#9CA3AF' }}>Нет данных</div>

  const colors = ['#1A73E8','#34A853','#FB8C00','#EA4335','#8E24AA','#00ACC1','#F4511E']
  let cumAngle = -90

  const slices = data.slice(0, 7).map((d, i) => {
    const angle = (d.count / total) * 360
    const startRad = (cumAngle * Math.PI) / 180
    cumAngle += angle
    const endRad   = (cumAngle * Math.PI) / 180
    const r = 45
    const cx = 60; const cy = 60
    const x1 = cx + r * Math.cos(startRad); const y1 = cy + r * Math.sin(startRad)
    const x2 = cx + r * Math.cos(endRad);   const y2 = cy + r * Math.sin(endRad)
    const large = angle > 180 ? 1 : 0
    return { path: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} Z`, color: colors[i % colors.length], ...d }
  })

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 120 120" width={140} height={140}>
        {slices.map((s, i) => (
          <path key={i} d={s.path} fill={s.color} stroke="#fff" strokeWidth="1.5" />
        ))}
        <circle cx="60" cy="60" r="28" fill="#fff" />
        <text x="60" y="57" textAnchor="middle" fontSize="10" fill="#1F2937" fontWeight="700">{total}</text>
        <text x="60" y="68" textAnchor="middle" fontSize="8" fill="#9CA3AF">проектов</text>
      </svg>
      <div className="donut-legend">
        {slices.map((s, i) => (
          <div key={i} className="donut-legend-item">
            <div style={{ width: 10, height: 10, borderRadius: 3, background: s.color, flexShrink: 0 }} />
            <span>{s.category} ({s.count})</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AnalyticsPage() {
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null)
  const [userInsights, setUserInsights] = useState<UserInsights | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'admin' | 'personal'>('personal')

  useEffect(() => {
    if (!user) return
    const reqs = [
      api.get(`/analytics/user/${user.id}`).then(r => setUserInsights(r.data)).catch(() => {})
    ]
    if (isAdmin) {
      reqs.push(api.get('/analytics/admin').then(r => setAdminStats(r.data)).catch(() => {}))
    }
    Promise.all(reqs).finally(() => setLoading(false))
  }, [user])

  if (loading) return <div className="loading">⏳ Загрузка аналитики...</div>

  return (
    <div className="analytics-page">
      <div className="analytics-header">
        <h1 className="page-title">📊 Аналитика</h1>
        {isAdmin && (
          <div className="tab-group">
            <button className={`tab-btn ${tab === 'personal' ? 'active' : ''}`} onClick={() => setTab('personal')}>
              👤 Личная
            </button>
            <button className={`tab-btn ${tab === 'admin' ? 'active' : ''}`} onClick={() => setTab('admin')}>
              🔧 Администрация
            </button>
          </div>
        )}
      </div>

      {/* ── Personal tab ── */}
      {tab === 'personal' && userInsights && (
        <div className="analytics-content">
          {/* AI Insight */}
          <div className="card insight-card">
            <div className="insight-icon">🤖</div>
            <div>
              <div className="insight-label">AI-анализ вашей активности</div>
              <div className="insight-text">{userInsights.aiInsight}</div>
            </div>
          </div>

          {/* Key stats */}
          <div className="analytics-stats-grid">
            <div className="a-stat">
              <div className="a-stat-icon" style={{ background: '#E8F0FE' }}>📊</div>
              <div className="a-stat-value" style={{ color: '#1A73E8' }}>{userInsights.totalActions}</div>
              <div className="a-stat-label">Всего действий</div>
            </div>
            <div className="a-stat">
              <div className="a-stat-icon" style={{ background: '#E6F4EA' }}>📈</div>
              <div className="a-stat-value" style={{ color: '#34A853' }}>{userInsights.recentActions}</div>
              <div className="a-stat-label">За последние 30 дней</div>
            </div>
            <div className="a-stat">
              <div className="a-stat-icon" style={{ background: '#FFF3E0' }}>📅</div>
              <div className="a-stat-value" style={{ color: '#FB8C00', fontSize: 14 }}>{userInsights.bestDay}</div>
              <div className="a-stat-label">Лучший день</div>
            </div>
            <div className="a-stat">
              <div className="a-stat-icon" style={{ background: '#F3E5F5' }}>
                {userInsights.trend === 'рост' ? '📈' : userInsights.trend === 'снижение' ? '📉' : '📊'}
              </div>
              <div className="a-stat-value" style={{ color: '#8E24AA' }}>
                {userInsights.trend === 'рост' ? '+' : userInsights.trend === 'снижение' ? '-' : ''}
                {Math.abs(userInsights.trendPct)}%
              </div>
              <div className="a-stat-label">Тренд (vs прошлый мес.)</div>
            </div>
          </div>

          {/* Activity by month chart */}
          <div className="card">
            <h3 className="section-heading">Активность за 6 месяцев</h3>
            <BarChart data={userInsights.activityByMonth} valueKey="cnt" labelKey="month" color="#1A73E8" title="Действий" />
          </div>

          {/* Points by month */}
          <div className="card">
            <h3 className="section-heading">Баллы за 6 месяцев</h3>
            <BarChart data={userInsights.activityByMonth} valueKey="pts" labelKey="month" color="#8E24AA" title="Баллов" />
          </div>

          {/* Top skills */}
          {userInsights.topSkills.length > 0 && (
            <div className="card">
              <h3 className="section-heading">🎯 Ключевые навыки</h3>
              <div className="skills-list">
                {userInsights.topSkills.map((s, i) => (
                  <div key={i} className="skill-row">
                    <div className="skill-icon-wrap" style={{ background: s.color ? `${s.color}22` : '#F3F4F6' }}>
                      {s.icon ?? '⚡'}
                    </div>
                    <div className="skill-info">
                      <div className="skill-name">{s.name}</div>
                      <div className="skill-xp">{s.experiencePoints} XP</div>
                    </div>
                    <div className="skill-level-badge" style={{ background: ['#E8F0FE','#E6F4EA','#FFF3E0','#F3E5F5'][s.level - 1] ?? '#F3F4F6',
                      color: ['#1A73E8','#34A853','#FB8C00','#8E24AA'][s.level - 1] ?? '#374151' }}>
                      {['Новичок','Практик','Специалист','Эксперт'][s.level - 1] ?? 'Новичок'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {userInsights.recommendations.length > 0 && (
            <div className="card">
              <h3 className="section-heading">💡 Рекомендуемые проекты</h3>
              <div className="rec-list">
                {userInsights.recommendations.map(p => (
                  <div key={p.id} className="rec-item" onClick={() => navigate('/exchange')}>
                    <div className="rec-info">
                      <div className="rec-title">{p.title}</div>
                      {p.category && <div className="rec-cat">{p.category}</div>}
                    </div>
                    <div className="rec-meta">
                      {p.maxPoints && <span>⭐ {p.maxPoints} баллов</span>}
                      <span>📅 {p.endDate}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Admin tab ── */}
      {tab === 'admin' && isAdmin && adminStats && (
        <div className="analytics-content">
          {/* Insights */}
          <div className="card">
            <h3 className="section-heading">🤖 Системные инсайты</h3>
            {adminStats.insights.map((ins, i) => (
              <div key={i} className="admin-insight">{ins}</div>
            ))}
          </div>

          {/* Key stats */}
          <div className="admin-stats-grid">
            {[
              { icon: '👥', val: adminStats.totalUsers,      label: 'Пользователей',    bg: '#E8F0FE', clr: '#1A73E8' },
              { icon: '📁', val: adminStats.totalProjects,   label: 'Проектов',          bg: '#E6F4EA', clr: '#34A853' },
              { icon: '🟢', val: adminStats.activeProjects,  label: 'Активных проектов', bg: '#E6F4EA', clr: '#34A853' },
              { icon: '⏰', val: `${adminStats.totalHours}ч`, label: 'Часов волонтёрства',bg:'#E8F0FE', clr: '#1A73E8' },
              { icon: '⭐', val: adminStats.totalPoints,     label: 'Баллов начислено',  bg: '#FFF3E0', clr: '#FB8C00' },
              { icon: '📅', val: adminStats.newUsersMonth,   label: 'Новых за месяц',    bg: '#F3E5F5', clr: '#8E24AA' },
              { icon: '🔥', val: adminStats.activeUsersWeek, label: 'Активных за неделю',bg: '#FBE9E7', clr: '#F4511E' },
              { icon: '🔴', val: adminStats.closedProjects,  label: 'Закрытых проектов', bg: '#FDECEA', clr: '#EA4335' },
            ].map(s => (
              <div key={s.label} className="a-stat">
                <div className="a-stat-icon" style={{ background: s.bg }}>{s.icon}</div>
                <div className="a-stat-value" style={{ color: s.clr }}>{s.val}</div>
                <div className="a-stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Activity by day */}
          <div className="card">
            <h3 className="section-heading">Активность — последние 30 дней</h3>
            <BarChart data={adminStats.activityByDay} valueKey="count" labelKey="date" color="#1A73E8" title="Действий в день" />
          </div>

          {/* Points by week */}
          <div className="card">
            <h3 className="section-heading">Баллы — по неделям (8 нед.)</h3>
            <BarChart data={adminStats.pointsByWeek} valueKey="points" labelKey="week" color="#8E24AA" title="Баллов за неделю" />
          </div>

          {/* Categories + Top students */}
          <div className="admin-two-col">
            <div className="card">
              <h3 className="section-heading">Категории проектов</h3>
              <DonutChart data={adminStats.categories} />
            </div>
            <div className="card">
              <h3 className="section-heading">🏆 Топ студентов (месяц)</h3>
              <div className="top-students">
                {adminStats.topStudents.map((s, i) => (
                  <div key={s.userId} className="top-student-row"
                    onClick={() => navigate(`/profile/${s.userId}`)}>
                    <div className="top-num">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}</div>
                    <div className="top-name">{s.name}</div>
                    <div className="top-actions">{s.actions} действий</div>
                  </div>
                ))}
                {adminStats.topStudents.length === 0 && (
                  <div style={{ color: '#9CA3AF', fontSize: 14, textAlign: 'center', padding: 16 }}>Нет данных</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
