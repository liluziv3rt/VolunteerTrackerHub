import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './ProfilePage.css'

interface Profile {
  id: number; firstName: string; lastName: string; middleName?: string
  groupName?: string; bio?: string; telegram?: string; vk?: string; github?: string
  phone?: string; phoneVisible?: boolean; avatarUrl?: string; email: string
  role: string; rawRole: string
  totalPoints: number; volunteerHours: number; projectsCount: number
  projectsJoined: number; currentStreak: number; badgesCount: number; rank: number
  isOwnProfile: boolean
  activities: { title: string; activityType?: string; pointsChange?: string; createdAt: string }[]
  selectedBadgeIcon?: string; selectedBadgeColor?: string; selectedBadgeName?: string
}

interface UserSkill {
  skillId: number; name: string; category?: string; icon?: string; color?: string
  experiencePoints: number; level: number; levelName: string
  nextLevelXp: number; progressToNext: number
}

interface ThankItem {
  id: number; message?: string; category: string; createdAt: string
  fromUserId: number; fromUserName: string; fromInitials: string
}

const THANK_CATEGORIES: Record<string, string> = {
  general: '💙 Просто так', teamwork: '🤝 Командная работа',
  help: '🙏 За помощь', expertise: '🎯 Экспертиза', creativity: '🎨 Креативность'
}

const actTypeBg: Record<string, string> = {
  project_completed: '#E6F4EA', project_joined: '#E8F0FE',
  volunteer_hours:   '#E8F0FE', achievement:    '#FFF3E0',
  rating_up:         '#F3E5F5', points_earned:  '#FFF3E0',
}
const actTypeIcon: Record<string, string> = {
  project_completed: '🎉', project_joined: '📋', volunteer_hours: '🤲',
  achievement: '🏅', rating_up: '📈', points_earned: '⭐',
}

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000
  if (diff < 60)     return 'только что'
  if (diff < 3600)   return `${Math.floor(diff / 60)} мин назад`
  if (diff < 86400)  return `${Math.floor(diff / 3600)} ч назад`
  if (diff < 604800) return `${Math.floor(diff / 86400)} дн назад`
  return new Date(date).toLocaleDateString('ru-RU')
}

export default function ProfilePage() {
  const { userId } = useParams()
  const { user, updateUser } = useAuth()
  const navigate   = useNavigate()
  const id = userId ? parseInt(userId) : user?.id!

  const [profile,  setProfile]  = useState<Profile | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState({
    groupName: '', bio: '', telegram: '', vk: '', github: '', phone: '', phoneVisible: false
  })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [skills, setSkills]       = useState<UserSkill[]>([])
  const [thanks, setThanks]       = useState<{ total: number; items: ThankItem[] } | null>(null)
  const [sendThanksOpen, setSendThanksOpen] = useState(false)
  const [thankMsg,  setThankMsg]   = useState('')
  const [thankCat,  setThankCat]   = useState('general')
  const [thankSending, setThankSending] = useState(false)
  const [badgePickerOpen, setBadgePickerOpen] = useState(false)
  const [availableBadges, setAvailableBadges] = useState<{
    seasons: { name: string; icon: string; color: string; points: number }[]
    achievements: { name: string; icon: string; color: string }[]
  } | null>(null)

  const load = () => {
    api.get(`/profile/${id}`).then(r => setProfile(r.data)).catch(() => {})
    api.get(`/skills/user/${id}`).then(r => setSkills(r.data)).catch(() => {})
    api.get(`/thanks/received/${id}`).then(r => setThanks(r.data)).catch(() => {})
  }

  const openBadgePicker = async () => {
    if (!availableBadges) {
      const r = await api.get(`/profile/${id}/badges`)
      setAvailableBadges(r.data)
    }
    setBadgePickerOpen(true)
  }

  const selectBadge = async (icon: string | null, color: string | null, name: string | null) => {
    await api.put(`/profile/${id}/badge`, { icon, color, name })
    updateUser({ selectedBadgeIcon: icon ?? undefined, selectedBadgeColor: color ?? undefined, selectedBadgeName: name ?? undefined })
    setProfile(p => p ? { ...p, selectedBadgeIcon: icon ?? undefined, selectedBadgeColor: color ?? undefined, selectedBadgeName: name ?? undefined } : p)
    setBadgePickerOpen(false)
  }

  useEffect(() => { if (id) load() }, [id])

  const openEdit = () => {
    if (!profile) return
    setEditForm({
      groupName: profile.groupName ?? '', bio: profile.bio ?? '',
      telegram: profile.telegram ?? '', vk: profile.vk ?? '',
      github: profile.github ?? '', phone: profile.phone ?? '',
      phoneVisible: profile.phoneVisible ?? false
    })
    setEditOpen(true)
  }

  const saveEdit = async () => {
    await api.put(`/profile/${id}`, editForm)
    setEditOpen(false)
    load()
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api.post(`/profile/${id}/avatar`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setProfile(p => p ? { ...p, avatarUrl: res.data.avatarUrl } : p)
      if (profile?.isOwnProfile) updateUser({ avatarUrl: res.data.avatarUrl })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  if (!profile) return <div className="loading">⏳ Загрузка...</div>

  const initials = `${profile.firstName?.[0] ?? ''}${profile.lastName?.[0] ?? ''}`.toUpperCase()

  const stats = [
    { icon: '⭐', value: profile.totalPoints,                   label: 'Баллов',          color: '#8E24AA', bg: '#F3E5F5' },
    { icon: '🕐', value: Number(profile.volunteerHours).toFixed(1), label: 'Часов',        color: '#1E88E5', bg: '#E3F2FD' },
    { icon: '📁', value: profile.projectsCount,                 label: 'Проектов завершено', color: '#34A853', bg: '#E6F4EA' },
    { icon: '🏅', value: profile.badgesCount,                   label: 'Значков',          color: '#FB8C00', bg: '#FFF3E0' },
    { icon: '🏆', value: `#${profile.rank}`,                   label: 'Место в рейтинге', color: '#EA4335', bg: '#FDECEA' },
    { icon: '🔥', value: `${profile.currentStreak} дн`,        label: 'Серия активности', color: '#F4511E', bg: '#FBE9E7' },
  ]

  return (
    <div className="profile-page">
      {/* ── Hero ── */}
      <div className="card profile-hero">
        <div className="profile-hero-left">
          {/* Avatar */}
          <div
            className={`profile-avatar-wrap ${profile.isOwnProfile ? 'clickable' : ''}`}
            onClick={() => profile.isOwnProfile && fileInputRef.current?.click()}
            title={profile.isOwnProfile ? 'Нажмите чтобы изменить фото' : undefined}
          >
            {profile.avatarUrl
              ? <img src={profile.avatarUrl} className="profile-avatar-img" alt="" />
              : <div className="profile-avatar-initials">{initials}</div>
            }
            {profile.isOwnProfile && (
              <div className="profile-avatar-overlay">{uploading ? '⏳' : '📷'}</div>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept=".jpg,.jpeg,.png,.gif,.webp"
            style={{ display: 'none' }} onChange={handleAvatarUpload} />

          {/* Info */}
          <div>
            <h1 className="profile-name" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>{profile.lastName} {profile.firstName} {profile.middleName ?? ''}</span>
              {profile.selectedBadgeIcon && (
                <span title={profile.selectedBadgeName ?? ''} style={{
                  background: profile.selectedBadgeColor ?? '#E5E7EB',
                  borderRadius: 10, padding: '2px 10px', fontSize: 20
                }}>{profile.selectedBadgeIcon}</span>
              )}
              {profile.isOwnProfile && (
                <button className="btn btn-outline" style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={openBadgePicker}>
                  {profile.selectedBadgeIcon ? '🎖 Сменить значок' : '🎖 Выбрать значок'}
                </button>
              )}
            </h1>
            <div className="profile-role-badge"
              style={{ background: profile.rawRole === 'admin' ? '#FDECEA' : '#E8F0FE',
                       color:      profile.rawRole === 'admin' ? '#EA4335' : '#1A73E8' }}>
              {profile.role}
            </div>
            {profile.groupName && (
              <div className="profile-meta">📚 Группа: <b>{profile.groupName}</b></div>
            )}
            {profile.bio && <p className="profile-bio">{profile.bio}</p>}

            {/* Socials */}
            <div className="profile-socials">
              {profile.telegram && (
                <a href={`https://t.me/${profile.telegram}`} target="_blank" rel="noreferrer" className="social-chip telegram">
                  ✈️ {profile.telegram}
                </a>
              )}
              {profile.vk && (
                <a href={`https://vk.com/${profile.vk}`} target="_blank" rel="noreferrer" className="social-chip vk">
                  💙 {profile.vk}
                </a>
              )}
              {profile.github && (
                <a href={`https://github.com/${profile.github}`} target="_blank" rel="noreferrer" className="social-chip github">
                  🐙 {profile.github}
                </a>
              )}
              {profile.phone && (
                <span className="social-chip phone">📞 {profile.phone}</span>
              )}
            </div>
          </div>
        </div>

        {/* Buttons */}
        {profile.isOwnProfile && (
          <div className="profile-actions">
            <button className="btn btn-outline" onClick={openEdit}>✏️ Редактировать</button>
            <button className="btn btn-outline" onClick={() => navigate(`/gradebook/${id}`)}>
              📋 Зачётная книжка
            </button>
          </div>
        )}
      </div>

      {/* ── Stats ── */}
      <div className="profile-stats-grid">
        {stats.map(s => (
          <div key={s.label} className="profile-stat" style={{ background: s.bg }}>
            <div className="profile-stat-icon">{s.icon}</div>
            <div className="profile-stat-value" style={{ color: s.color }}>{s.value}</div>
            <div className="profile-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Activity ── */}
      <div className="card">
        <h3 className="section-heading">Последняя активность</h3>
        {profile.activities.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 0', color: '#9CA3AF' }}>
            Активности нет
          </div>
        ) : (
          <div className="profile-activity">
            {profile.activities.map((a, i) => {
              const bg   = actTypeBg[a.activityType ?? '']  ?? '#F3F4F6'
              const icon = actTypeIcon[a.activityType ?? ''] ?? '📌'
              return (
                <div key={i} className="pa-item">
                  <div className="pa-icon" style={{ background: bg }}>{icon}</div>
                  <div className="pa-body">
                    <div className="pa-title">{a.title}</div>
                    <div className="pa-time">{timeAgo(a.createdAt)}</div>
                  </div>
                  {a.pointsChange && (
                    <div className="pa-points">{a.pointsChange}</div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Skills ── */}
      {skills.length > 0 && (
        <div className="card">
          <h3 className="section-heading">🎯 Навыки и компетенции</h3>
          <div className="profile-skills">
            {skills.map(s => (
              <div key={s.skillId} className="ps-item">
                <div className="ps-icon" style={{ background: s.color ? `${s.color}22` : '#F3F4F6' }}>
                  {s.icon ?? '⚡'}
                </div>
                <div className="ps-info">
                  <div className="ps-name">{s.name}</div>
                  {s.category && <div className="ps-cat">{s.category}</div>}
                  <div className="ps-bar-wrap">
                    <div className="ps-bar" style={{ width: `${s.progressToNext}%`, background: s.color ?? '#1A73E8' }} />
                  </div>
                  <div className="ps-meta">{s.experiencePoints} XP → {s.nextLevelXp} XP</div>
                </div>
                <div className="ps-level" style={{
                  background: ['#E8F0FE','#E6F4EA','#FFF3E0','#F3E5F5'][s.level - 1] ?? '#F3F4F6',
                  color: ['#1A73E8','#34A853','#FB8C00','#8E24AA'][s.level - 1] ?? '#374151'
                }}>
                  {s.levelName}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Thanks ── */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            💌 Благодарности {thanks && <span className="thanks-badge">{thanks.total}</span>}
          </h3>
          {!profile?.isOwnProfile && (
            <button className="btn btn-outline" style={{ fontSize: 13 }}
              onClick={() => setSendThanksOpen(true)}>
              + Поблагодарить
            </button>
          )}
        </div>
        {(!thanks || thanks.items.length === 0) ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#9CA3AF' }}>
            Благодарностей пока нет
          </div>
        ) : (
          <div className="profile-thanks">
            {thanks.items.slice(0, 5).map(t => (
              <div key={t.id} className="pt-item">
                <div className="pt-avatar">{t.fromInitials}</div>
                <div className="pt-body">
                  <div className="pt-from">{t.fromUserName}</div>
                  {t.message && <div className="pt-msg">{t.message}</div>}
                  <div className="pt-cat">{THANK_CATEGORIES[t.category] ?? t.category}</div>
                </div>
                <div className="pt-time">{timeAgo(t.createdAt)}</div>
              </div>
            ))}
            {thanks.total > 5 && (
              <div style={{ textAlign: 'center', marginTop: 8 }}>
                <button className="btn btn-outline" style={{ fontSize: 13 }}
                  onClick={() => navigate('/thanks')}>
                  Все благодарности ({thanks.total})
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Send Thanks Modal ── */}
      {sendThanksOpen && (
        <div className="modal-overlay" onClick={() => setSendThanksOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18, fontWeight: 700 }}>
              Поблагодарить {profile?.firstName}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="label">Категория</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {Object.entries(THANK_CATEGORIES).map(([k, v]) => (
                    <button key={k}
                      style={{
                        padding: '5px 12px', borderRadius: 20, fontSize: 12, cursor: 'pointer',
                        border: `1.5px solid ${thankCat === k ? '#7C3AED' : '#E5E7EB'}`,
                        background: thankCat === k ? '#EDE9FE' : '#F3F4F6',
                        color: thankCat === k ? '#7C3AED' : '#374151', fontWeight: thankCat === k ? 600 : 400
                      }}
                      onClick={() => setThankCat(k)}>{v}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Сообщение (необязательно)</label>
                <textarea className="input" rows={3} value={thankMsg}
                  placeholder="Напишите, за что вы благодарны..."
                  onChange={e => setThankMsg(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24 }}>
              <button className="btn btn-outline" onClick={() => setSendThanksOpen(false)}>Отмена</button>
              <button className="btn btn-primary" disabled={thankSending}
                onClick={async () => {
                  setThankSending(true)
                  try {
                    await api.post('/thanks', { toUserId: id, message: thankMsg, category: thankCat })
                    setSendThanksOpen(false); setThankMsg(''); setThankCat('general')
                    load()
                  } finally { setThankSending(false) }
                }}>
                {thankSending ? 'Отправка...' : '💌 Поблагодарить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Badge Picker Modal ── */}
      {badgePickerOpen && (
        <div className="modal-overlay" onClick={() => setBadgePickerOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18, fontWeight: 700 }}>Выбрать отображаемый значок</h2>

            {availableBadges && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {availableBadges.seasons.length > 0 && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#6B7280', marginBottom: 8 }}>🏅 Сезонные значки</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {availableBadges.seasons.map((b, i) => (
                        <button key={i} onClick={() => selectBadge(b.icon, b.color, b.name)}
                          style={{
                            background: b.color ?? '#E5E7EB', border: '2px solid transparent',
                            borderRadius: 12, padding: '8px 16px', cursor: 'pointer',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                            outline: profile?.selectedBadgeName === b.name ? '2px solid #1A73E8' : undefined
                          }}>
                          <span style={{ fontSize: 28 }}>{b.icon}</span>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>{b.name}</span>
                          <span style={{ fontSize: 11, color: '#6B7280' }}>⭐ {b.points} очков</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {availableBadges.achievements.length > 0 && (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#6B7280', marginBottom: 8 }}>🏆 Достижения</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {availableBadges.achievements.filter(b => b.icon).map((b, i) => (
                        <button key={i} onClick={() => selectBadge(b.icon, b.color, b.name)}
                          style={{
                            background: b.color ? `${b.color}33` : '#E5E7EB', border: '2px solid transparent',
                            borderRadius: 12, padding: '8px 16px', cursor: 'pointer',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                            outline: profile?.selectedBadgeName === b.name ? '2px solid #1A73E8' : undefined
                          }}>
                          <span style={{ fontSize: 28 }}>{b.icon}</span>
                          <span style={{ fontSize: 12, fontWeight: 600, textAlign: 'center', maxWidth: 80 }}>{b.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {availableBadges.seasons.length === 0 && availableBadges.achievements.length === 0 && (
                  <p style={{ color: '#9CA3AF', textAlign: 'center' }}>
                    Пока нет доступных значков. Участвуй в сезонах и получай достижения!
                  </p>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 24 }}>
              {profile?.selectedBadgeIcon && (
                <button className="btn btn-outline" style={{ color: '#EA4335' }}
                  onClick={() => selectBadge(null, null, null)}>
                  Убрать значок
                </button>
              )}
              <button className="btn btn-outline" onClick={() => setBadgePickerOpen(false)} style={{ marginLeft: 'auto' }}>
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Modal ── */}
      {editOpen && (
        <div className="modal-overlay" onClick={() => setEditOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18, fontWeight: 700 }}>
              Редактировать профиль
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="label">Группа</label>
                <input className="input" value={editForm.groupName}
                  onChange={e => setEditForm(f => ({ ...f, groupName: e.target.value }))} />
              </div>
              <div>
                <label className="label">О себе</label>
                <textarea className="input" rows={3} value={editForm.bio}
                  onChange={e => setEditForm(f => ({ ...f, bio: e.target.value }))} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="label">Telegram</label>
                  <input className="input" value={editForm.telegram} placeholder="username"
                    onChange={e => setEditForm(f => ({ ...f, telegram: e.target.value }))} />
                </div>
                <div>
                  <label className="label">ВКонтакте</label>
                  <input className="input" value={editForm.vk} placeholder="id или никнейм"
                    onChange={e => setEditForm(f => ({ ...f, vk: e.target.value }))} />
                </div>
                <div>
                  <label className="label">GitHub</label>
                  <input className="input" value={editForm.github} placeholder="username"
                    onChange={e => setEditForm(f => ({ ...f, github: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Телефон</label>
                  <input className="input" value={editForm.phone}
                    onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={editForm.phoneVisible}
                  onChange={e => setEditForm(f => ({ ...f, phoneVisible: e.target.checked }))} />
                Показывать телефон другим пользователям
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24 }}>
              <button className="btn btn-outline" onClick={() => setEditOpen(false)}>Отмена</button>
              <button className="btn btn-primary" onClick={saveEdit}>Сохранить</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
