import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './RatingPage.css'

interface LeaderboardItem {
  userId: number; rank: number; fullName: string; initials: string
  groupName: string; role: string; points: number; badgesCount: number
  medal: string; rankColor: string; isCurrentUser: boolean
}
interface AchievementData {
  earned: { name: string; description: string; icon: string }[]
  locked: { name: string; description: string; icon: string }[]
  count: string
}

const roleLabel = (r: string) =>
  r === 'admin' ? 'Администратор' : r === 'project_leader' ? 'Руководитель' : ''

const roleColor = (r: string) =>
  r === 'admin' ? '#EA4335' : r === 'project_leader' ? '#FB8C00' : ''

export default function RatingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [period,       setPeriod]       = useState<'alltime' | 'month'>('alltime')
  const [leaderboard,  setLeaderboard]  = useState<LeaderboardItem[]>([])
  const [achievements, setAchievements] = useState<AchievementData | null>(null)

  useEffect(() => {
    api.get(`/rating?period=${period}`).then(r => setLeaderboard(r.data))
  }, [period])

  useEffect(() => {
    api.post('/rating/check-achievements')
      .then(() => api.get('/rating/achievements'))
      .then(r => setAchievements(r.data))
      .catch(() => {})
  }, [])

  const top3 = leaderboard.slice(0, 3)
  const rest = leaderboard.slice(3)
  const currentUser = leaderboard.find(l => l.isCurrentUser)

  const podiumOrder = top3.length === 3
    ? [top3[1], top3[0], top3[2]]   // 2, 1, 3 — серебро слева, золото по центру выше
    : top3

  return (
    <div className="rating-page">
      <h1 className="page-title">Рейтинг участников</h1>

      {/* ── My position ── */}
      {currentUser && (
        <div className="card my-position">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div className="my-pos-rank">{currentUser.medal || `#${currentUser.rank}`}</div>
            <div className="my-pos-avatar">{currentUser.initials}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{currentUser.fullName}</div>
              <div style={{ color: '#9CA3AF', fontSize: 13 }}>{currentUser.groupName}</div>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 32 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#1A73E8' }}>{currentUser.points}</div>
                <div style={{ fontSize: 11, color: '#9CA3AF' }}>баллов</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#FB8C00' }}>{currentUser.badgesCount}</div>
                <div style={{ fontSize: 11, color: '#9CA3AF' }}>значков</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rating-layout">
        {/* ── LEFT: Leaderboard ── */}
        <div className="rating-left">

          {/* Period toggle */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Таблица лидеров</h2>
            <div className="period-tabs">
              <button className={`period-tab${period === 'alltime' ? ' active' : ''}`}
                onClick={() => setPeriod('alltime')}>За всё время</button>
              <button className={`period-tab${period === 'month' ? ' active' : ''}`}
                onClick={() => setPeriod('month')}>За месяц</button>
            </div>
          </div>

          {/* ── Podium top 3 ── */}
          {top3.length > 0 && (
            <div className="podium">
              {podiumOrder.map(item => {
                const isFst = item.rank === 1
                const isSnd = item.rank === 2
                return (
                  <div
                    key={item.userId}
                    className={`podium-item ${isFst ? 'podium-gold' : isSnd ? 'podium-silver' : 'podium-bronze'}`}
                    onClick={() => navigate(`/profile/${item.userId}`)}
                  >
                    <div className="podium-medal">{item.medal}</div>
                    <div className={`podium-avatar ${isFst ? 'pa-gold' : isSnd ? 'pa-silver' : 'pa-bronze'}`}>
                      {item.initials}
                    </div>
                    <div className="podium-name">{item.fullName}</div>
                    {roleLabel(item.role) && (
                      <span className="podium-role" style={{ background: roleColor(item.role) + '22', color: roleColor(item.role) }}>
                        {roleLabel(item.role)}
                      </span>
                    )}
                    <div className="podium-points">{item.points} <span>б.</span></div>
                    <div className="podium-badges">🏅 {item.badgesCount}</div>
                    <div className={`podium-stand ${isFst ? 'stand-gold' : isSnd ? 'stand-silver' : 'stand-bronze'}`}>
                      #{item.rank}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* ── Rest ── */}
          {rest.length > 0 && (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {rest.map((item, idx) => (
                <div
                  key={item.userId}
                  className={`leader-row ${item.isCurrentUser ? 'leader-row-me' : ''}`}
                  onClick={() => navigate(`/profile/${item.userId}`)}
                >
                  <div className="lr-rank">#{item.rank}</div>
                  <div className="lr-avatar">{item.initials}</div>
                  <div className="lr-info">
                    <div className="lr-name">{item.fullName}</div>
                    <div className="lr-group">
                      {item.groupName}
                      {roleLabel(item.role) && (
                        <span className="lr-role" style={{ background: roleColor(item.role) + '22', color: roleColor(item.role) }}>
                          {roleLabel(item.role)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="lr-right">
                    <div className="lr-points">{item.points}</div>
                    <div className="lr-badges">🏅 {item.badgesCount}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── RIGHT: Achievements ── */}
        <div className="rating-right">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Мои достижения</h2>
            {achievements && (
              <span style={{ fontSize: 13, color: '#9CA3AF', fontWeight: 600 }}>{achievements.count}</span>
            )}
          </div>

          {achievements && (
            <div className="ach-list">
              {achievements.earned.map((a, i) => (
                <div key={i} className="ach-item ach-earned">
                  <span className="ach-icon">{a.icon}</span>
                  <div>
                    <div className="ach-name">{a.name}</div>
                    <div className="ach-desc">{a.description}</div>
                  </div>
                  <span className="ach-check">✓</span>
                </div>
              ))}
              {achievements.locked.map((a, i) => (
                <div key={i} className="ach-item ach-locked">
                  <span className="ach-icon">{a.icon}</span>
                  <div>
                    <div className="ach-name">{a.name}</div>
                    <div className="ach-desc">{a.description}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
