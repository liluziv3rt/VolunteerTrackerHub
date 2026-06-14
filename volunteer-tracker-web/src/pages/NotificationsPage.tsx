import { useEffect, useState } from 'react'
import api from '../api/client'
import './NotificationsPage.css'

interface Notification {
  id: number
  type: string
  title: string
  message: string
  link?: string
  isRead: boolean
  createdAt: string
}

const typeIcon: Record<string, string> = {
  checkin_approved: '✅',
  checkin_rejected: '❌',
  streak_bonus: '🔥',
  achievement: '🏆',
  thanks_received: '💌',
  season_points: '🏅',
  auto_approved: '🤖',
  info: 'ℹ️',
}

export default function NotificationsPage() {
  const [notifs, setNotifs]   = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/notifications')
      setNotifs(r.data)
      await api.put('/notifications/read-all')
    } finally {
      setLoading(false)
    }
  }

  const markRead = async (id: number) => {
    await api.put(`/notifications/${id}/read`)
    setNotifs(ns => ns.map(n => n.id === id ? { ...n, isRead: true } : n))
  }

  if (loading) return <div className="loading">⏳ Загрузка...</div>

  return (
    <div className="notif-page">
      <div className="notif-header">
        <h1 className="page-title" style={{ marginBottom: 0 }}>🔔 Уведомления</h1>
        {notifs.some(n => !n.isRead) && (
          <button className="btn btn-outline" style={{ fontSize: 13 }}
            onClick={() => setNotifs(ns => ns.map(n => ({ ...n, isRead: true })))}>
            Отметить все как прочитанные
          </button>
        )}
      </div>

      {notifs.length === 0 ? (
        <div className="card notif-empty">
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔕</div>
          <p>Уведомлений пока нет</p>
        </div>
      ) : (
        <div className="notif-list">
          {notifs.map(n => (
            <div
              key={n.id}
              className={`notif-card card ${n.isRead ? 'read' : 'unread'}`}
              onClick={() => !n.isRead && markRead(n.id)}
            >
              <div className="notif-icon">
                {typeIcon[n.type] ?? 'ℹ️'}
              </div>
              <div className="notif-body">
                <div className="notif-title">{n.title}</div>
                <div className="notif-message">{n.message}</div>
                <div className="notif-time">
                  {new Date(n.createdAt).toLocaleString('ru-RU', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                  })}
                </div>
              </div>
              {n.link && (
                <a href={n.link} className="btn btn-outline notif-action" style={{ fontSize: 12, whiteSpace: 'nowrap' }}
                  onClick={e => e.stopPropagation()}>
                  Перейти →
                </a>
              )}
              {!n.isRead && <div className="notif-dot" />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
