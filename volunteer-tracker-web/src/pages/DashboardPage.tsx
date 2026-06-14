import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './DashboardPage.css'

interface DailyTaskItem {
  id: number; title: string; taskType: string; bonusPoints: number
  completed: boolean; completedAt?: string
}
interface DailyData {
  tasks: DailyTaskItem[]; completedCount: number; totalCount: number
  earnedBonus: number; totalBonus: number; progress: number
}

interface DashboardData {
  totalPoints: number
  totalHours: number
  completedProjects: number
  weeklyPoints: number
  nextAchievementText: string
  achievementProgress: number
  recentActivities: {
    title: string
    activityType: string
    pointsChange: string | null
    createdAt: string
  }[]
}

const activityConfig: Record<string, { icon: string; color: string; bg: string; label: string }> = {
  project_completed: { icon: '✓',  color: '#34A853', bg: '#E6F4EA', label: 'Проект завершён'       },
  project_joined:    { icon: '📁', color: '#1A73E8', bg: '#E8F0FE', label: 'Присоединился к проекту' },
  volunteer_hours:   { icon: '🕐', color: '#1A73E8', bg: '#E8F0FE', label: 'Волонтёрские часы'      },
  achievement:       { icon: '★',  color: '#FB8C00', bg: '#FFF3E0', label: 'Достижение получено'    },
  rating_up:         { icon: '↑',  color: '#8E24AA', bg: '#F3E5F5', label: 'Рейтинг вырос'          },
  points_earned:     { icon: '⭐', color: '#FB8C00', bg: '#FFF3E0', label: 'Баллы начислены'        },
}

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000
  if (diff < 60)     return 'только что'
  if (diff < 3600)   return `${Math.floor(diff / 60)} мин назад`
  if (diff < 86400)  return `${Math.floor(diff / 3600)} ч назад`
  if (diff < 604800) return `${Math.floor(diff / 86400)} дн назад`
  return new Date(date).toLocaleDateString('ru-RU')
}

const dateStr = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data,  setData]  = useState<DashboardData | null>(null)
  const [daily, setDaily] = useState<DailyData | null>(null)

  useEffect(() => {
    api.get('/dashboard').then(r => setData(r.data)).catch(() => {})
    api.get('/dailytasks').then(r => setDaily(r.data)).catch(() => {})
  }, [])

  if (!data) return <div className="loading">⏳ Загрузка...</div>

  return (
    <div className="dash">

      {/* ── Header ── */}
      <div className="dash-header">
        <div>
          <h1 className="dash-title">Добро пожаловать, {user?.firstName}!</h1>
          <p className="dash-date">{dateStr}</p>
        </div>
      </div>

      {/* ── Action cards ── */}
      <div className="action-cards">
        <button className="action-card action-green" onClick={() => navigate('/projects')}>
          <div className="action-icon-wrap action-icon-green">▶</div>
          <div>
            <div className="action-card-title">Начать волонтёрство</div>
            <div className="action-card-sub">Присоединиться к новому проекту</div>
          </div>
        </button>
        <button className="action-card action-blue" onClick={() => navigate('/projects?tab=my')}>
          <div className="action-icon-wrap action-icon-blue">📁</div>
          <div>
            <div className="action-card-title">Мои проекты</div>
            <div className="action-card-sub">Управление активными проектами</div>
          </div>
        </button>
        <button className="action-card action-orange" onClick={() => navigate('/rating')}>
          <div className="action-icon-wrap action-icon-orange">🏆</div>
          <div>
            <div className="action-card-title">Мой рейтинг</div>
            <div className="action-card-sub">Посмотреть достижения</div>
          </div>
        </button>
      </div>

      {/* ── Stats ── */}
      <div className="stat-row">
        <div className="stat-box">
          <div className="stat-box-label">Волонтёрские часы</div>
          <div className="stat-box-value">{Number(data.totalHours).toFixed(1)}</div>
          <div className="stat-box-sub">за семестр</div>
          <div className="stat-box-icon" style={{ background: '#E6F4EA', color: '#34A853' }}>🕐</div>
        </div>
        <div className="stat-box">
          <div className="stat-box-label">Полученные баллы</div>
          <div className="stat-box-value">{data.totalPoints}</div>
          {data.weeklyPoints > 0 && (
            <div className="stat-box-sub" style={{ color: '#34A853' }}>+{data.weeklyPoints} за неделю</div>
          )}
          <div className="stat-box-icon" style={{ background: '#E8F0FE', color: '#1A73E8' }}>📊</div>
        </div>
        <div className="stat-box">
          <div className="stat-box-label">Завершённые проекты</div>
          <div className="stat-box-value">{data.completedProjects}</div>
          <div className="stat-box-sub">в этом семестре</div>
          <div className="stat-box-icon" style={{ background: '#FDECEA', color: '#EA4335' }}>✅</div>
        </div>
      </div>

      {/* ── Progress ── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="progress-header">
          <span className="section-title">Прогресс достижений</span>
          <span className="progress-pct">{Math.round(data.achievementProgress)}%</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.min(data.achievementProgress, 100)}%` }} />
        </div>
        <div className="progress-labels">
          <span>{data.nextAchievementText}</span>
        </div>
      </div>

      {/* ── Daily tasks ── */}
      {daily && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="section-title">🎯 Ежедневные задания</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, color: '#9CA3AF' }}>{daily.completedCount}/{daily.totalCount} выполнено</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#34A853' }}>+{daily.earnedBonus}/{daily.totalBonus} баллов</span>
            </div>
          </div>
          <div style={{ height: 6, background: '#F3F4F6', borderRadius: 4, overflow: 'hidden', marginBottom: 14 }}>
            <div style={{ height: '100%', background: 'linear-gradient(90deg,#34A853,#1A73E8)', width: `${daily.progress}%`, borderRadius: 4, transition: 'width 0.5s' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
            {daily.tasks.map(t => (
              <div key={t.id} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
                background: t.completed ? '#F0FDF4' : '#F9FAFB',
                borderRadius: 10, border: `1.5px solid ${t.completed ? '#86EFAC' : '#E5E7EB'}`
              }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: t.completed ? '#34A853' : '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>
                  {t.completed ? '✓' : '○'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: t.completed ? '#15803D' : '#374151' }}>{t.title}</div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>+{t.bonusPoints} баллов</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Recent activity ── */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: 16 }}>Недавняя активность</div>

        {data.recentActivities.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 0', color: '#9CA3AF' }}>
            Активности пока нет. Начни волонтёрство!
          </div>
        ) : (
          <div className="activity-list">
            {data.recentActivities.map((a, i) => {
              const cfg = activityConfig[a.activityType] ?? { icon: '📌', color: '#6B7280', bg: '#F3F4F6', label: '' }
              return (
                <div key={i} className="activity-row" style={{ background: cfg.bg }}>
                  <div className="activity-circle" style={{ background: cfg.color, color: 'white' }}>
                    {cfg.icon}
                  </div>
                  <div className="activity-body">
                    <div className="activity-title">{a.title}</div>
                    <div className="activity-meta">
                      {cfg.label && <span>{cfg.label}</span>}
                      <span>• {timeAgo(a.createdAt)}</span>
                    </div>
                  </div>
                  {a.pointsChange && (
                    <div className="activity-points">+{a.pointsChange.replace('+', '')} баллов</div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
