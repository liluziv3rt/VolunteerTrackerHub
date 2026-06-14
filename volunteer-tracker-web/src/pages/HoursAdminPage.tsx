import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './HoursAdminPage.css'

interface PendingItem {
  id: number; checkinDate: string; hours: number; comment?: string
  mediaPaths?: string; createdAt: string
  userName: string; userId: number
  projectTitle: string; projectId: number
}

interface Analytics {
  totalHours: number; monthHours: number; pendingCount: number
  autoApprovedRatio: number; avgEngagement: number
  byDay: { date: string; hours: number }[]
  topStudents: { userId: number; name: string; hours: number }[]
  topProjects: { projectId: number; title: string; hours: number }[]
  insights: string[]
}

export default function HoursAdminPage() {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const [pending,    setPending]   = useState<PendingItem[]>([])
  const [analytics,  setAnalytics] = useState<Analytics | null>(null)
  const [loading,    setLoading]   = useState(true)
  const [tab,        setTab]       = useState<'pending' | 'analytics'>('pending')
  const [reviewHours, setReviewHours] = useState<Record<number, number>>({})

  useEffect(() => {
    if (!isAdmin) { navigate('/hours'); return }
    load()
  }, [])

  const load = async () => {
    setLoading(true)
    try {
      const [p, a] = await Promise.all([
        api.get('/checkins/admin/pending'),
        api.get('/checkins/admin/analytics')
      ])
      setPending(p.data)
      setAnalytics(a.data)
    } finally { setLoading(false) }
  }

  const review = async (id: number, action: 'approve' | 'reject') => {
    await api.put(`/checkins/${id}/review`, { action, hours: reviewHours[id] ?? null })
    setPending(ps => ps.filter(p => p.id !== id))
  }

  if (loading) return <div className="loading">⏳ Загрузка...</div>

  const maxBarH = analytics ? Math.max(...analytics.byDay.map(d => d.hours), 1) : 1

  return (
    <div className="hours-admin-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>🔧 Управление часами</h1>
        <button className="btn btn-outline" onClick={() => navigate('/hours')}>← Мои часы</button>
      </div>

      <div className="tabs" style={{ marginBottom: 20 }}>
        <button className={`tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
          ⏳ На проверке ({pending.length})
        </button>
        <button className={`tab ${tab === 'analytics' ? 'active' : ''}`} onClick={() => setTab('analytics')}>
          📊 Аналитика
        </button>
      </div>

      {tab === 'pending' && (
        <>
          {pending.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48, color: '#9CA3AF' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
              <p>Все отметки проверены — очередь пуста!</p>
            </div>
          ) : (
            <div className="pending-list">
              {pending.map(item => {
                const media = item.mediaPaths ? JSON.parse(item.mediaPaths) as string[] : []
                return (
                  <div key={item.id} className="pending-card card">
                    <div className="pc-header">
                      <div>
                        <div className="pc-user">{item.userName}</div>
                        <div className="pc-project">{item.projectTitle}</div>
                        <div className="pc-date">📅 {item.checkinDate}</div>
                      </div>
                      <div className="pc-meta">
                        <span style={{ fontSize: 12, color: '#9CA3AF' }}>
                          {new Date(item.createdAt).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    {item.comment && (
                      <div className="pc-comment">💬 {item.comment}</div>
                    )}

                    {media.length > 0 && (
                      <div className="pc-media">
                        {media.map((m, i) => (
                          <a key={i} href={m} target="_blank" rel="noreferrer" className="pc-file">
                            📎 Файл {i + 1}
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="pc-review-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 14, color: '#374151' }}>Заявлено:</span>
                        <b style={{ fontSize: 18, color: '#1A73E8' }}>{item.hours} ч.</b>
                        <span style={{ fontSize: 14, color: '#9CA3AF' }}>→ Утвердить:</span>
                        <input type="number" min={0.5} max={item.hours} step={0.5}
                          value={reviewHours[item.id] ?? item.hours}
                          onChange={e => setReviewHours(h => ({ ...h, [item.id]: +e.target.value }))}
                          style={{ width: 70, padding: '4px 8px', border: '1.5px solid #E5E7EB', borderRadius: 8, fontSize: 14 }} />
                        <span style={{ fontSize: 13, color: '#9CA3AF' }}>ч.</span>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button className="btn btn-outline" style={{ color: '#EA4335', fontSize: 13 }}
                          onClick={() => review(item.id, 'reject')}>❌ Отклонить</button>
                        <button className="btn btn-success" style={{ fontSize: 13 }}
                          onClick={() => review(item.id, 'approve')}>✅ Подтвердить</button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {tab === 'analytics' && analytics && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* AI Insights */}
          <div className="card" style={{ background: 'linear-gradient(135deg, #1E88E5, #1565C0)', color: '#fff' }}>
            <h3 style={{ marginBottom: 12, fontWeight: 700, fontSize: 16 }}>🤖 AI-инсайты</h3>
            {analytics.insights.map((ins, i) => (
              <div key={i} style={{ padding: '6px 0', fontSize: 14, borderBottom: '1px solid rgba(255,255,255,0.15)' }}>{ins}</div>
            ))}
          </div>

          {/* Key stats */}
          <div className="admin-stats-grid">
            {[
              { icon: '🕐', val: analytics.totalHours.toFixed(1), label: 'Часов всего', bg: '#E3F2FD', clr: '#1E88E5' },
              { icon: '📅', val: analytics.monthHours.toFixed(1), label: 'Часов за месяц', bg: '#E8F5E9', clr: '#43A047' },
              { icon: '⏳', val: analytics.pendingCount, label: 'На проверке', bg: '#FFF3E0', clr: '#FB8C00' },
              { icon: '🤖', val: analytics.autoApprovedRatio + '%', label: 'Авто-одобрено', bg: '#E8F0FE', clr: '#1A73E8' },
              { icon: '📊', val: analytics.avgEngagement.toFixed(1), label: 'Средн. вовлечённость', bg: '#F3E5F5', clr: '#8E24AA' },
            ].map(s => (
              <div key={s.label} className="a-stat" style={{ background: s.bg }}>
                <div style={{ fontSize: 24 }}>{s.icon}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: s.clr }}>{s.val}</div>
                <div style={{ fontSize: 12, color: '#6B7280', textAlign: 'center' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Activity chart */}
          <div className="card">
            <h3 className="section-heading">Часы по дням (30 дней)</h3>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 120 }}>
              {analytics.byDay.map((d, i) => (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, height: '100%', justifyContent: 'flex-end' }}>
                  <div style={{
                    background: '#1A73E8', borderRadius: '4px 4px 0 0',
                    width: '100%', minHeight: d.hours > 0 ? 4 : 0,
                    height: `${(d.hours / maxBarH) * 100}px`,
                    opacity: 0.85
                  }} title={`${d.date}: ${d.hours} ч.`} />
                  {i % 5 === 0 && <span style={{ fontSize: 9, color: '#9CA3AF', transform: 'rotate(-45deg)', marginTop: 2 }}>{d.date}</span>}
                </div>
              ))}
            </div>
          </div>

          {/* Top students + Top projects */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div className="card">
              <h3 className="section-heading">🏆 Топ студентов (месяц)</h3>
              {analytics.topStudents.map((s, i) => (
                <div key={s.userId} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid #F3F4F6', alignItems: 'center' }}>
                  <span style={{ width: 24, fontWeight: 700, color: '#9CA3AF', fontSize: 14 }}>#{i+1}</span>
                  <span style={{ flex: 1, fontSize: 14 }}>{s.name}</span>
                  <b style={{ color: '#1E88E5' }}>{s.hours.toFixed(1)} ч.</b>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 className="section-heading">📁 Топ проектов (месяц)</h3>
              {analytics.topProjects.map((p, i) => (
                <div key={p.projectId} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid #F3F4F6', alignItems: 'center' }}>
                  <span style={{ width: 24, fontWeight: 700, color: '#9CA3AF', fontSize: 14 }}>#{i+1}</span>
                  <span style={{ flex: 1, fontSize: 14 }}>{p.title}</span>
                  <b style={{ color: '#34A853' }}>{p.hours.toFixed(1)} ч.</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
