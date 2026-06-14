import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import KanbanBoard from '../components/KanbanBoard'
import CheckinModal from '../components/CheckinModal'
import { PROJECT_CATEGORIES } from '../constants/categories'
import './ProjectsPage.css'

interface Project {
  id: number; title: string; shortDescription: string; endDate: string
  maxPoints: number; pointsEarned?: number; status: string; statusColor: string
  canSendRequest: boolean; requestStatus?: string; isLeader: boolean
  participantsCount: number; leaderId: number; leaderName: string
  canCloseProject: boolean; canManageParticipants: boolean
  description?: string; progressPercent?: number; progressText?: string
  address?: string; latitude?: number; longitude?: number
  totalHoursEstimate?: number; maxHoursPerDay?: number
  projectFormat?: string; requiresDailyCheckin?: boolean; geoRadius?: number
  participants?: Participant[]
}

interface Participant {
  assignmentId: number; userId: number; fullName: string; initials: string
  pointsEarned: number; status: string; joinedAt?: string
}

export default function ProjectsPage() {
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list')
  const [chatProjectId,    setChatProjectId]    = useState<number | null>(null)
  const [tasksProjectId,   setTasksProjectId]   = useState<number | null>(null)
  const [proofProjectId,   setProofProjectId]   = useState<number | null>(null)
  const [checkinProject,   setCheckinProject]   = useState<Project | null>(null)
  const [todayCheckins,    setTodayCheckins]    = useState<Record<number, boolean>>({})
  const [projects, setProjects] = useState<Project[]>([])
  const [loading,  setLoading]  = useState(true)
  const [page,     setPage]     = useState(1)
  const [total,    setTotal]    = useState(0)
  const PAGE_SIZE = 10
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState({
    title: '', description: '', shortDescription: '', startDate: '', endDate: '',
    maxPoints: 100, category: '', address: '', latitude: '', longitude: '',
    totalHoursEstimate: 0, maxHoursPerDay: 8,
  })
  const [expanded, setExpanded] = useState<number | null>(null)
  const [participantsExpanded, setParticipantsExpanded] = useState<number | null>(null)
  const [hoursProjectId, setHoursProjectId] = useState<number | null>(null)

  const load = async (p = page) => {
    setLoading(true)
    try {
      const res = await api.get(`/projects/my?page=${p}&pageSize=${PAGE_SIZE}`)
      setProjects(res.data.items)
      setTotal(res.data.total)
      loadTodayCheckins(res.data.items)
    } finally { setLoading(false) }
  }

  useEffect(() => { load(page) }, [page])

  // Загружаем сегодняшние чекины для активных проектов
  const loadTodayCheckins = async (projectList: Project[]) => {
    const active = projectList.filter(p => p.status !== 'Закрыт' && (p.requestStatus === 'approved' || p.isLeader))
    const results: Record<number, boolean> = {}
    await Promise.all(active.map(async p => {
      try {
        const r = await api.get(`/checkins/today/${p.id}`)
        results[p.id] = r.data !== null
      } catch { results[p.id] = false }
    }))
    setTodayCheckins(results)
  }

  const join = async (id: number) => {
    await api.post(`/projects/${id}/join`)
    load()
  }

  const close = async (id: number) => {
    await api.post(`/projects/${id}/close`)
    load()
  }

  const accept = async (assignmentId: number) => {
    await api.put(`/projects/assignments/${assignmentId}/accept`)
    load()
  }

  const remove = async (assignmentId: number) => {
    await api.delete(`/projects/assignments/${assignmentId}`)
    load()
  }

  const loadParticipants = async (projectId: number) => {
    const res = await api.get(`/projects/${projectId}/participants`)
    setProjects(prev => prev.map(p => p.id === projectId ? { ...p, participants: res.data } : p))
  }

  const create = async () => {
    const payload = {
      ...createForm,
      latitude:  createForm.latitude  ? parseFloat(createForm.latitude)  : null,
      longitude: createForm.longitude ? parseFloat(createForm.longitude) : null,
    }
    await api.post('/projects', payload)
    setShowCreate(false)
    setCreateForm({ title: '', description: '', shortDescription: '', startDate: '', endDate: '', maxPoints: 100, category: '', address: '', latitude: '', longitude: '', totalHoursEstimate: 0, maxHoursPerDay: 8 })
    setPage(1)
    load(1)
  }

  const statusBadgeColor = (s?: string) => ({ pending: '#FB8C00', approved: '#34A853', rejected: '#EA4335' }[s ?? ''] ?? '#5F6368')

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>Мои проекты</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <div className="tabs" style={{ margin: 0 }}>
            <button className={`tab ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}>📋 Список</button>
            <button className={`tab ${viewMode === 'kanban' ? 'active' : ''}`} onClick={() => setViewMode('kanban')}>🗂 Kanban</button>
          </div>
          {(user?.role === 'student' || isAdmin) && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Создать проект</button>
          )}
        </div>
      </div>

      {/* Kanban view */}
      {!loading && viewMode === 'kanban' && (
        <KanbanBoard
          projects={projects.map(p => ({
            id: p.id, title: p.title, endDate: p.endDate, maxPoints: p.maxPoints,
            kanbanColumn: 'planning', status: p.status === 'Закрыт' ? 'closed' : 'open',
            participantsCount: p.participantsCount, leaderId: p.leaderId,
            leaderName: p.leaderName, isLeader: p.isLeader,
            progressPercent: p.progressPercent, requestStatus: p.requestStatus
          }))}
          onRefresh={load}
        />
      )}

      {(loading || viewMode === 'kanban') ? (!loading ? null : <div className="loading">Загрузка...</div>) : (
        <>
        <div className="projects-list">
          {projects.length === 0 && <p style={{ color: 'var(--gray)', textAlign: 'center', padding: 40 }}>Проектов нет</p>}
          {projects.map(p => (
            <div key={p.id} className="card project-card">
              <div className="project-header">
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700 }}>{p.title}</h3>
                    <span className="badge" style={{ background: p.statusColor + '22', color: p.statusColor }}>{p.status}</span>
                    {p.isLeader && <span className="badge" style={{ background: '#E8F0FE', color: 'var(--primary)' }}>Руководитель</span>}
                  </div>
                  <p style={{ color: 'var(--gray)', fontSize: 13, marginBottom: 8 }}>{p.shortDescription}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 12, color: 'var(--gray)' }}>
                    <span>📅 До {p.endDate}</span>
                    <span>⭐ {p.maxPoints} баллов</span>
                    <span>👥 {p.participantsCount} участников</span>
                    <span
                      onClick={e => { e.stopPropagation(); navigate(`/profile/${p.leaderId}`) }}
                      style={{ cursor: 'pointer', color: 'var(--primary)', fontWeight: 500 }}>
                      👤 {p.leaderName}
                    </span>
                    {p.address && <span>📍 {p.address}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                  {p.canSendRequest && (
                    <button className="btn btn-primary" style={{ fontSize: 13, padding: '8px 16px' }} onClick={() => join(p.id)}>Подать заявку</button>
                  )}
                  {p.requestStatus && !p.canSendRequest && (
                    <span className="badge" style={{ background: statusBadgeColor(p.requestStatus) + '22', color: statusBadgeColor(p.requestStatus) }}>
                      {p.requestStatus === 'pending' ? '⏳ Заявка отправлена' : p.requestStatus === 'approved' ? '✓ Участник' : '✗ Отклонена'}
                    </span>
                  )}
                  {p.canCloseProject && p.status !== 'Закрыт' && (
                    <button className="btn btn-outline" style={{ fontSize: 12 }} onClick={() => close(p.id)}>Закрыть</button>
                  )}
                  <button className="btn btn-outline" style={{ fontSize: 12 }} onClick={() => setExpanded(expanded === p.id ? null : p.id)}>
                    {expanded === p.id ? 'Скрыть' : 'Подробнее'}
                  </button>
                </div>
              </div>

              {p.progressText && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--gray)', marginBottom: 4 }}>
                    <span>{p.progressText}</span><span>{p.progressPercent}%</span>
                  </div>
                  <div className="progress-bar"><div className="progress-fill" style={{ width: `${p.progressPercent}%` }} /></div>
                </div>
              )}

              {expanded === p.id && p.description && (
                <div style={{ marginTop: 12, padding: '12px', background: '#f8f9fa', borderRadius: 8, fontSize: 14, color: '#444' }}>
                  {p.description}
                </div>
              )}

              {/* Chat & Tasks & Proof buttons */}
              {(() => {
                // Участник = лидер, или заявка approved, или admin
                const isMember = p.isLeader || isAdmin || p.requestStatus === 'approved'
                return (
                  <>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>

                      {/* Чат — только для участников */}
                      {isMember ? (
                        <button className="btn btn-outline" style={{ fontSize: 12 }}
                          onClick={() => { setChatProjectId(chatProjectId === p.id ? null : p.id); setTasksProjectId(null); setProofProjectId(null) }}>
                          💬 {chatProjectId === p.id ? 'Закрыть чат' : 'Чат'}
                        </button>
                      ) : (
                        <div className="chat-locked-btn" title="Вступите в проект, чтобы получить доступ к чату">
                          🔒 Чат
                          <span className="chat-locked-tip">Только для участников</span>
                        </div>
                      )}

                      {/* Задачи */}
                      <button className="btn btn-outline" style={{ fontSize: 12 }}
                        onClick={() => { setTasksProjectId(tasksProjectId === p.id ? null : p.id); setChatProjectId(null); setProofProjectId(null) }}>
                        ✅ {tasksProjectId === p.id ? 'Закрыть задачи' : 'Задачи'}
                      </button>

                      {/* Доказательства */}
                      <button className="btn btn-outline" style={{ fontSize: 12 }}
                        onClick={() => { setProofProjectId(proofProjectId === p.id ? null : p.id); setChatProjectId(null); setTasksProjectId(null) }}>
                        📎 {proofProjectId === p.id ? 'Скрыть' : 'Доказательства'}
                      </button>

                      {/* Отметка участия — только реальным участникам (не admin-наблюдателям) */}
                      {(p.isLeader || p.requestStatus === 'approved') && p.status !== 'Закрыт' && (
                        <button
                          className={`btn ${todayCheckins[p.id] ? 'btn-outline' : 'btn-success'}`}
                          style={{ fontSize: 12 }}
                          disabled={todayCheckins[p.id]}
                          onClick={() => setCheckinProject(p)}
                        >
                          {todayCheckins[p.id] ? '✅ Отмечено сегодня' : '🕐 Отметить участие'}
                        </button>
                      )}

                      {/* Панель часов — для руководителей и admin */}
                      {(p.isLeader || isAdmin) && (
                        <button className="btn btn-outline" style={{ fontSize: 12 }}
                          onClick={() => setHoursProjectId(hoursProjectId === p.id ? null : p.id)}>
                          ⏱️ {hoursProjectId === p.id ? 'Закрыть часы' : 'Часы участников'}
                        </button>
                      )}
                    </div>

                    {chatProjectId  === p.id && isMember && <ChatPanel projectId={p.id} />}
                    {tasksProjectId === p.id && <TasksPanel projectId={p.id} participants={p.participants ?? []} isLeader={p.isLeader || isAdmin} />}
                    {proofProjectId === p.id && <ProofPanel projectId={p.id} canReview={p.isLeader || isAdmin} canUpload={isMember} />}
                    {hoursProjectId === p.id && (p.isLeader || isAdmin) && <HoursPanel projectId={p.id} />}
                  </>
                )
              })()}

              {p.canManageParticipants && (
                <div style={{ marginTop: 12 }}>
                  <button className="btn btn-outline" style={{ fontSize: 12 }} onClick={async () => {
                    const next = participantsExpanded === p.id ? null : p.id
                    setParticipantsExpanded(next)
                    if (next) await loadParticipants(p.id)
                  }}>
                    👥 {participantsExpanded === p.id ? 'Скрыть участников' : 'Показать участников'}
                  </button>
                  {participantsExpanded === p.id && p.participants && (
                    <div style={{ marginTop: 12 }}>
                      {p.participants.map(pa => (
                        <div key={pa.assignmentId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #f0f0f0' }}>
                          <div
                            className="user-avatar"
                            style={{ width: 32, height: 32, fontSize: 12, background: 'var(--primary)', cursor: 'pointer' }}
                            onClick={() => navigate(`/profile/${pa.userId}`)}
                          >{pa.initials}</div>
                          <span
                            style={{ flex: 1, fontSize: 14, cursor: 'pointer', color: 'var(--primary)', fontWeight: 500 }}
                            onClick={() => navigate(`/profile/${pa.userId}`)}
                          >{pa.fullName}</span>
                          <span className="badge" style={{ fontSize: 11, background: statusBadgeColor(pa.status) + '22', color: statusBadgeColor(pa.status) }}>
                            {pa.status === 'pending' ? 'Ожидает' : pa.status === 'approved' ? 'Участник' : 'Отклонён'}
                          </span>
                          {pa.status === 'pending' && (
                            <>
                              <button className="btn btn-success" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => accept(pa.assignmentId)}>✓</button>
                              <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => remove(pa.assignmentId)}>✕</button>
                            </>
                          )}
                          {pa.status === 'approved' && user?.id !== pa.userId && (
                            <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => remove(pa.assignmentId)}>Исключить</button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Пагинация */}
        {total > PAGE_SIZE && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 16 }}>
            <button className="btn btn-outline" style={{ fontSize: 13, padding: '6px 14px' }}
              disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Пред.</button>
            <span style={{ fontSize: 13, color: '#6B7280' }}>
              Стр. {page} из {Math.ceil(total / PAGE_SIZE)} ({total} проектов)
            </span>
            <button className="btn btn-outline" style={{ fontSize: 13, padding: '6px 14px' }}
              disabled={page >= Math.ceil(total / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>След. →</button>
          </div>
        )}
        </>
      )}

      {/* Checkin Modal */}
      {checkinProject && (
        <CheckinModal
          projectId={checkinProject.id}
          projectTitle={checkinProject.title}
          maxHours={checkinProject.maxHoursPerDay ?? 24}
          onClose={() => setCheckinProject(null)}
          onSuccess={() => {
            setTodayCheckins(t => ({ ...t, [checkinProject.id]: true }))
            setCheckinProject(null)
          }}
        />
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18 }}>Создать проект</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div><label className="label">Название *</label><input className="input" value={createForm.title} onChange={e => setCreateForm(f => ({ ...f, title: e.target.value }))} /></div>
              <div><label className="label">Краткое описание</label><input className="input" value={createForm.shortDescription} onChange={e => setCreateForm(f => ({ ...f, shortDescription: e.target.value }))} /></div>
              <div><label className="label">Описание</label><textarea className="input" rows={3} value={createForm.description} onChange={e => setCreateForm(f => ({ ...f, description: e.target.value }))} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div><label className="label">Начало</label><input className="input" type="date" value={createForm.startDate} onChange={e => setCreateForm(f => ({ ...f, startDate: e.target.value }))} /></div>
                <div><label className="label">Конец</label><input className="input" type="date" value={createForm.endDate} onChange={e => setCreateForm(f => ({ ...f, endDate: e.target.value }))} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div><label className="label">Макс. баллы</label><input className="input" type="number" value={createForm.maxPoints} onChange={e => setCreateForm(f => ({ ...f, maxPoints: +e.target.value }))} /></div>
                <div>
                  <label className="label">Категория</label>
                  <select className="input" value={createForm.category} onChange={e => setCreateForm(f => ({ ...f, category: e.target.value }))}>
                    <option value="">— Выберите категорию —</option>
                    {PROJECT_CATEGORIES.map(c => (
                      <option key={c.value} value={c.value}>{c.icon} {c.value}</option>
                    ))}
                  </select>
                </div>
              </div>
              {/* ── Геолокация ── */}
              <div>
                <label className="label">Адрес проведения</label>
                <input className="input" placeholder="Например: ул. Ленина, 1, Москва"
                  value={createForm.address} onChange={e => setCreateForm(f => ({ ...f, address: e.target.value }))} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="label">Широта</label>
                  <input className="input" type="number" step="any" placeholder="55.7558"
                    value={createForm.latitude} onChange={e => setCreateForm(f => ({ ...f, latitude: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Долгота</label>
                  <input className="input" type="number" step="any" placeholder="37.6173"
                    value={createForm.longitude} onChange={e => setCreateForm(f => ({ ...f, longitude: e.target.value }))} />
                </div>
              </div>
              <div style={{ fontSize: 12, color: '#9CA3AF', background: '#F9FAFB', padding: '8px 12px', borderRadius: 8 }}>
                💡 Координаты можно узнать на <a href="https://yandex.ru/maps" target="_blank" rel="noreferrer" style={{ color: '#1A73E8' }}>Яндекс Картах</a>: кликните правой кнопкой на место → «Что здесь?»
              </div>

              {/* Волонтёрские часы */}
              <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: 14, marginTop: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 10 }}>🕐 Учёт волонтёрских часов</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="label">Всего часов в проекте</label>
                    <input className="input" type="number" min={0} value={createForm.totalHoursEstimate}
                      onChange={e => setCreateForm(f => ({ ...f, totalHoursEstimate: +e.target.value }))} />
                  </div>
                  <div>
                    <label className="label">Макс. часов в день</label>
                    <input className="input" type="number" min={1} max={24} value={createForm.maxHoursPerDay}
                      onChange={e => setCreateForm(f => ({ ...f, maxHoursPerDay: +e.target.value }))} />
                  </div>
                </div>
                {createForm.totalHoursEstimate > 0 && createForm.startDate && createForm.endDate && (() => {
                  const days = Math.max(1, Math.ceil((new Date(createForm.endDate).getTime() - new Date(createForm.startDate).getTime()) / 86400000))
                  const recommended = (createForm.totalHoursEstimate / days).toFixed(1)
                  return <div style={{ fontSize: 12, color: '#34A853', marginTop: 6 }}>💡 Рекомендуемая нагрузка: {recommended} ч/день ({days} дней)</div>
                })()}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="btn btn-outline" onClick={() => setShowCreate(false)}>Отмена</button>
              <button className="btn btn-primary" onClick={create} disabled={!createForm.title || !createForm.startDate || !createForm.endDate}>Создать</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── ChatPanel ─────────────────────────────────────────────────────────────────
function ChatPanel({ projectId }: { projectId: number }) {
  const { user } = useAuth()
  const [messages, setMessages] = useState<any[]>([])
  const [text, setText]         = useState('')
  const bottomRef               = useRef<HTMLDivElement>(null)

  const load = (after?: number) =>
    api.get(`/projects/${projectId}/chat${after ? `?after=${after}` : ''}`)
      .then(r => { if (r.data.length) setMessages(prev => after ? [...prev, ...r.data] : r.data) })

  useEffect(() => {
    load()
    const timer = setInterval(() => {
      setMessages(prev => { load(prev.at(-1)?.id); return prev })
    }, 4000)
    return () => clearInterval(timer)
  }, [projectId])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const send = async () => {
    if (!text.trim()) return
    await api.post(`/projects/${projectId}/chat`, { content: text.trim() })
    setText('')
    load()
  }

  return (
    <div className="chat-panel">
      <div className="chat-messages">
        {messages.map((m: any) => (
          <div key={m.id} className={`chat-msg ${m.messageType === 'system' ? 'chat-msg-system' : m.userId === user?.id ? 'chat-msg-own' : ''}`}>
            {m.messageType !== 'system' && m.userId !== user?.id && (
              <div className="chat-avatar">{m.userInitials}</div>
            )}
            <div className="chat-bubble">
              {m.messageType !== 'system' && m.userId !== user?.id && <div className="chat-author">{m.userName}</div>}
              <div>{m.content}</div>
              <div className="chat-time">{new Date(m.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <input className="input chat-input" placeholder="Написать сообщение..." value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())} />
        <button className="btn btn-primary btn-sm" onClick={send} disabled={!text.trim()}>↑</button>
      </div>
    </div>
  )
}

// ── TasksPanel ────────────────────────────────────────────────────────────────
function TasksPanel({ projectId, participants, isLeader }: { projectId: number; participants: any[]; isLeader: boolean }) {
  const [tasks,    setTasks]    = useState<any[]>([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm]         = useState({ title: '', description: '', assignedTo: '', dueDate: '', pointsValue: 0 })

  const load = () => api.get(`/projects/${projectId}/tasks`).then(r => setTasks(r.data)).catch(() => {})
  useEffect(() => { load() }, [projectId])

  const save = async () => {
    await api.post(`/projects/${projectId}/tasks`, {
      title:       form.title,
      description: form.description || null,
      assignedTo:  form.assignedTo ? +form.assignedTo : null,
      dueDate:     form.dueDate || null,  // ISO "yyyy-MM-dd" — безопасно для бэка
      pointsValue: form.pointsValue || 0,
      status:      'todo'
    })
    setShowForm(false)
    setForm({ title: '', description: '', assignedTo: '', dueDate: '', pointsValue: 0 })
    load()
  }

  // Только статус, остальное не трогаем чтобы не сломать дату
  const changeStatus = async (task: any, status: string) => {
    await api.put(`/projects/${projectId}/tasks/${task.id}`, {
      title:       task.title,
      description: task.description,
      status,
      assignedTo:  task.assignedTo,
      dueDate:     task.dueDate ?? null,   // dueDate уже в ISO из MapTask
      pointsValue: task.pointsValue
    })
    load()
  }

  const del = async (id: number) => {
    await api.delete(`/projects/${projectId}/tasks/${id}`)
    load()
  }

  const toggleChecklist = async (taskId: number, itemId: number) => {
    await api.put(`/projects/${projectId}/tasks/${taskId}/checklist/${itemId}`, {})
    load()
  }

  const statusColors: Record<string, string> = { todo: '#9CA3AF', in_progress: '#1A73E8', done: '#34A853' }

  const completedCount = tasks.filter(t => t.status === 'done').length
  const progress = tasks.length > 0 ? Math.round(completedCount / tasks.length * 100) : 0

  return (
    <div className="tasks-panel">
      <div className="tasks-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>✅ Задачи</span>
          {tasks.length > 0 && (
            <span style={{ fontSize: 12, color: '#9CA3AF' }}>{completedCount}/{tasks.length} ({progress}%)</span>
          )}
        </div>
        {isLeader && (
          <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Отмена' : '+ Добавить'}
          </button>
        )}
      </div>

      {/* Прогресс-бар задач */}
      {tasks.length > 0 && (
        <div style={{ height: 4, background: '#F3F4F6', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
          <div style={{ height: '100%', background: progress === 100 ? '#34A853' : '#1A73E8', width: `${progress}%`, transition: 'width 0.4s', borderRadius: 2 }} />
        </div>
      )}

      {isLeader && showForm && (
        <div className="task-form">
          <input className="input" placeholder="Название задачи *" value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          <input className="input" placeholder="Описание" value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <select className="input" value={form.assignedTo} onChange={e => setForm(f => ({ ...f, assignedTo: e.target.value }))}>
              <option value="">Ответственный...</option>
              {participants.filter(p => p.status === 'approved' || !p.status).map(p => (
                <option key={p.userId} value={p.userId}>{p.fullName}</option>
              ))}
            </select>
            <input className="input" type="date" value={form.dueDate}
              onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            <input className="input" type="number" min={0} placeholder="Баллы за задачу"
              value={form.pointsValue} onChange={e => setForm(f => ({ ...f, pointsValue: +e.target.value }))} />
          </div>
          <button className="btn btn-primary btn-sm" onClick={save} disabled={!form.title}>
            💾 Создать задачу
          </button>
        </div>
      )}

      <div className="tasks-list">
        {tasks.length === 0 && (
          <p style={{ color: '#9CA3AF', fontSize: 13, padding: '12px 0', textAlign: 'center' }}>
            {isLeader ? 'Задач нет. Нажмите «+ Добавить»' : 'Задач нет'}
          </p>
        )}
        {tasks.map((t: any) => (
          <div key={t.id} className={`task-item task-item-${t.status}`}>
            <div className="task-item-top">
              {/* Статус — меняет любой участник */}
              <select
                value={t.status}
                onChange={e => changeStatus(t, e.target.value)}
                style={{
                  border: 'none', background: statusColors[t.status] + '22',
                  color: statusColors[t.status], borderRadius: 6,
                  padding: '3px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer'
                }}
              >
                <option value="todo">📌 Не начата</option>
                <option value="in_progress">⚡ В процессе</option>
                <option value="done">✅ Выполнена</option>
              </select>

              <span style={{
                flex: 1, fontWeight: 600, fontSize: 13,
                textDecoration: t.status === 'done' ? 'line-through' : 'none',
                color: t.status === 'done' ? '#9CA3AF' : '#1A1D23'
              }}>{t.title}</span>

              {t.assignedName && (
                <span className="task-chip">👤 {t.assignedName}</span>
              )}
              {t.dueDateDisplay && (
                <span className="task-chip">📅 {t.dueDateDisplay}</span>
              )}
              {t.pointsValue > 0 && (
                <span className="task-chip" style={{ color: '#FB8C00' }}>⭐ {t.pointsValue}</span>
              )}

              {isLeader && (
                <button className="task-delete-btn" onClick={() => del(t.id)} title="Удалить">✕</button>
              )}
            </div>

            {t.description && (
              <p style={{ fontSize: 12, color: '#6B7280', marginTop: 6, paddingLeft: 4 }}>{t.description}</p>
            )}

            {t.checklist?.length > 0 && (
              <div className="task-checklist">
                {t.checklist.map((c: any) => (
                  <label key={c.id} style={{
                    display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer',
                    color: c.isDone ? '#9CA3AF' : '#374151',
                    textDecoration: c.isDone ? 'line-through' : 'none'
                  }}>
                    <input type="checkbox" checked={c.isDone} onChange={() => toggleChecklist(t.id, c.id)} />
                    {c.text}
                  </label>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── ProofPanel ────────────────────────────────────────────────────────────────
function ProofPanel({ projectId, canReview, canUpload }: { projectId: number; canReview: boolean; canUpload: boolean }) {
  const fileRef         = useRef<HTMLInputElement>(null)
  const [files,   setFiles]   = useState<any[]>([])
  const [comment, setComment] = useState('')
  const [uploading, setUploading] = useState(false)

  const load = () =>
    api.get(`/projects/${projectId}/files`).then(r => setFiles(r.data)).catch(() => {})

  useEffect(() => { load() }, [projectId])

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      if (comment) fd.append('comment', comment)
      await api.post(`/projects/${projectId}/files`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      setComment('')
      if (fileRef.current) fileRef.current.value = ''
      load()
    } finally { setUploading(false) }
  }

  const review = async (fileId: number, approved: boolean) => {
    await api.put(`/projects/${projectId}/files/${fileId}/review`, { approved })
    load()
  }

  const statusColor = (s: string) => s === 'approved' ? '#34A853' : s === 'rejected' ? '#EA4335' : '#9CA3AF'
  const statusLabel = (s: string) => s === 'approved' ? '✓ Подтверждено' : s === 'rejected' ? '✕ Отклонено' : '⏳ На проверке'

  return (
    <div className="proof-panel">
      <div className="tasks-header" style={{ marginBottom: 12 }}>
        <span style={{ fontWeight: 700, fontSize: 14 }}>📎 Доказательства выполнения</span>
      </div>

      {/* Upload — только для участников */}
      {canUpload ? (
        <div className="proof-upload">
          <input className="input" placeholder="Комментарий к файлу (необязательно)" value={comment}
            onChange={e => setComment(e.target.value)} style={{ flex: 1 }} />
          <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={upload} accept="image/*,.pdf,.doc,.docx,.zip" />
          <button className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? '⏳ Загрузка...' : '📤 Загрузить файл'}
          </button>
        </div>
      ) : (
        <div style={{ padding: '10px 14px', background: '#F9FAFB', borderRadius: 10, fontSize: 13, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          🔒 Загружать доказательства могут только участники проекта
        </div>
      )}

      {files.length === 0 && (
        <p style={{ color: '#9CA3AF', fontSize: 13, padding: '12px 0', textAlign: 'center' }}>
          Доказательств ещё нет
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {files.map((f: any) => (
          <div key={f.id} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
            background: '#FAFAFA', borderRadius: 10, border: '1px solid #F3F4F6'
          }}>
            <span style={{ fontSize: 22 }}>
              {f.fileType?.startsWith('image/') ? '🖼️' : f.fileType?.includes('pdf') ? '📄' : '📁'}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <a href={f.fileUrl} target="_blank" rel="noreferrer"
                style={{ fontSize: 13, fontWeight: 600, color: '#1A73E8', wordBreak: 'break-all' }}>
                {f.fileName}
              </a>
              {f.comment && <p style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{f.comment}</p>}
              <p style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>
                {f.uploaderName} · {new Date(f.createdAt).toLocaleDateString('ru-RU')}
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: statusColor(f.status) }}>
                {statusLabel(f.status)}
              </span>
              {canReview && f.status === 'pending' && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-success btn-sm" style={{ padding: '3px 10px', fontSize: 11 }}
                    onClick={() => review(f.id, true)}>✓ Принять</button>
                  <button className="btn btn-danger btn-sm" style={{ padding: '3px 10px', fontSize: 11 }}
                    onClick={() => review(f.id, false)}>✕ Отклонить</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── HoursPanel — панель часов для руководителя ────────────────────────────────
interface ParticipantSummary {
  userId: number; userName: string; approvedHours: number; pendingCount: number
}
interface HoursItem {
  id: number; checkinDate: string; hours: number; comment?: string
  status: string; approvedHours?: number; autoApproved?: boolean
  mediaPaths?: string; userName: string; userId: number; createdAt: string
}
const STATUS_COLOR: Record<string, [string,string]> = {
  approved: ['#E6F4EA','#34A853'], pending: ['#FFF3E0','#FB8C00'], rejected: ['#FDECEA','#EA4335']
}
const STATUS_LABEL: Record<string, string> = {
  approved: '✅ Подтверждено', pending: '⏳ На проверке', rejected: '❌ Отклонено'
}

function HoursPanel({ projectId }: { projectId: number }) {
  const [tab,       setTab]      = useState<'participants' | 'checkins'>('participants')
  const [summary,   setSummary]  = useState<ParticipantSummary[]>([])
  const [hourLimit, setHourLimit] = useState(0)
  const [checkins,  setCheckins] = useState<HoursItem[]>([])
  const [checkinFilter, setCheckinFilter] = useState<'pending' | 'all'>('pending')
  const [editHours,  setEditHours]  = useState<Record<number, number>>({})
  const [awardHours, setAwardHours] = useState<Record<number, number>>({})
  const [awardNote,  setAwardNote]  = useState<Record<number, string>>({})
  const [awarding,   setAwarding]   = useState<Record<number, boolean>>({})

  const loadSummary = () =>
    api.get(`/checkins/project/${projectId}/summary`)
      .then(r => { setSummary(r.data.participants); setHourLimit(r.data.hourLimit) }).catch(() => {})

  const loadCheckins = () =>
    api.get(`/checkins/project/${projectId}${checkinFilter !== 'all' ? `?status=${checkinFilter}` : ''}`)
      .then(r => setCheckins(r.data)).catch(() => {})

  useEffect(() => { loadSummary() }, [projectId])
  useEffect(() => { if (tab === 'checkins') loadCheckins() }, [projectId, tab, checkinFilter])

  const review = async (id: number, action: 'approve' | 'reject') => {
    await api.put(`/checkins/${id}/review`, { action, hours: editHours[id] ?? null })
    loadCheckins(); loadSummary()
  }

  const award = async (userId: number) => {
    const hrs = awardHours[userId]
    if (!hrs || hrs <= 0) return
    setAwarding(a => ({ ...a, [userId]: true }))
    try {
      await api.post('/checkins/award', {
        projectId, userId, hours: hrs, comment: awardNote[userId] || null
      })
      setAwardHours(h => ({ ...h, [userId]: 0 }))
      setAwardNote(n => ({ ...n, [userId]: '' }))
      loadSummary()
    } catch (e: any) {
      alert(e.response?.data?.message ?? 'Ошибка')
    } finally {
      setAwarding(a => ({ ...a, [userId]: false }))
    }
  }

  const pendingTotal = summary.reduce((s, p) => s + p.pendingCount, 0)

  return (
    <div className="tasks-panel" style={{ marginTop: 12 }}>
      <div className="tasks-header" style={{ marginBottom: 14 }}>
        <span style={{ fontWeight: 700, fontSize: 14 }}>⏱️ Часы участников</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => setTab('participants')} style={{
            padding: '4px 12px', fontSize: 12, borderRadius: 8, border: 'none', cursor: 'pointer',
            background: tab === 'participants' ? '#1A73E8' : '#E5E7EB',
            color: tab === 'participants' ? '#fff' : '#374151', fontWeight: 600
          }}>👥 Участники ({summary.length})</button>
          <button onClick={() => setTab('checkins')} style={{
            padding: '4px 12px', fontSize: 12, borderRadius: 8, border: 'none', cursor: 'pointer',
            background: tab === 'checkins' ? '#1A73E8' : '#E5E7EB',
            color: tab === 'checkins' ? '#fff' : '#374151', fontWeight: 600
          }}>📋 Отметки{pendingTotal > 0 ? ` (${pendingTotal} ⏳)` : ''}</button>
        </div>
      </div>

      {/* ── Вкладка Участники ── */}
      {tab === 'participants' && (
        <>
          {summary.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13, textAlign: 'center', padding: '16px 0' }}>
              Нет подтверждённых участников
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {summary.map(p => (
                <div key={p.userId} style={{
                  border: '1px solid #E5E7EB', borderRadius: 12, padding: '12px 14px', background: '#FAFAFA'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{p.userName}</span>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      {p.pendingCount > 0 && (
                        <span style={{ background: '#FFF3E0', color: '#FB8C00', borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
                          ⏳ {p.pendingCount} на проверке
                        </span>
                      )}
                      <span style={{ fontSize: 18, fontWeight: 800, color: '#1A73E8' }}>
                        {p.approvedHours.toFixed(1)} ч.
                      </span>
                    </div>
                  </div>

                  {/* Начислить часы */}
                  {(() => {
                    const remaining = hourLimit > 0 ? Math.max(0, hourLimit - p.approvedHours) : undefined
                    const limitReached = remaining !== undefined && remaining <= 0
                    return (
                      <div style={{ paddingTop: 8, borderTop: '1px solid #F0F0F0' }}>
                        {hourLimit > 0 && (
                          <div style={{ fontSize: 11, color: limitReached ? '#EA4335' : '#9CA3AF', marginBottom: 6 }}>
                            {limitReached
                              ? '⛔ Лимит исчерпан'
                              : `Лимит проекта: ${hourLimit} ч. · Осталось: ${remaining!.toFixed(1)} ч.`}
                          </div>
                        )}
                        {!limitReached && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 12, color: '#6B7280', flexShrink: 0 }}>Начислить:</span>
                            <input type="number" min={0.5} step={0.5}
                              max={remaining ?? undefined}
                              placeholder="ч."
                              value={awardHours[p.userId] || ''}
                              onChange={e => {
                                const v = +e.target.value
                                const capped = remaining !== undefined ? Math.min(v, remaining) : v
                                setAwardHours(h => ({ ...h, [p.userId]: capped }))
                              }}
                              style={{ width: 70, padding: '4px 8px', border: '1.5px solid #E5E7EB', borderRadius: 8, fontSize: 13 }} />
                            <input type="text" placeholder="Комментарий (необяз.)"
                              value={awardNote[p.userId] || ''}
                              onChange={e => setAwardNote(n => ({ ...n, [p.userId]: e.target.value }))}
                              style={{ flex: 1, padding: '4px 8px', border: '1.5px solid #E5E7EB', borderRadius: 8, fontSize: 13 }} />
                            <button className="btn btn-success" style={{ fontSize: 12, padding: '5px 12px', flexShrink: 0 }}
                              disabled={!awardHours[p.userId] || awardHours[p.userId] <= 0 || awarding[p.userId]}
                              onClick={() => award(p.userId)}>
                              {awarding[p.userId] ? '...' : '✅ Начислить'}
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })()}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Вкладка Отметки (чекины) ── */}
      {tab === 'checkins' && (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {(['pending','all'] as const).map(f => (
              <button key={f} onClick={() => setCheckinFilter(f)} style={{
                padding: '4px 10px', fontSize: 12, borderRadius: 8, border: 'none', cursor: 'pointer',
                background: checkinFilter === f ? '#1A73E8' : '#E5E7EB',
                color: checkinFilter === f ? '#fff' : '#374151', fontWeight: checkinFilter === f ? 600 : 400
              }}>
                {f === 'pending' ? '⏳ На проверке' : '📋 Все отметки'}
              </button>
            ))}
          </div>

          {checkins.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13, textAlign: 'center', padding: '16px 0' }}>
              {checkinFilter === 'pending' ? 'Нет отметок на проверке' : 'Самостоятельных отметок нет'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {checkins.map(item => {
                const [bg, clr] = STATUS_COLOR[item.status] ?? ['#F3F4F6','#6B7280']
                const media = item.mediaPaths ? JSON.parse(item.mediaPaths) as string[] : []
                return (
                  <div key={item.id} style={{
                    border: '1px solid #E5E7EB', borderRadius: 12, padding: '12px 14px',
                    background: item.status === 'pending' ? '#FFFBF0' : '#FAFAFA'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <div>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{item.userName}</span>
                        <span style={{ fontSize: 12, color: '#9CA3AF', marginLeft: 8 }}>{item.checkinDate}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 18, fontWeight: 800, color: '#1A73E8' }}>{item.hours} ч.</span>
                        <span style={{ background: bg, color: clr, borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
                          {STATUS_LABEL[item.status]}{item.autoApproved ? ' 🤖' : ''}
                        </span>
                      </div>
                    </div>

                    {item.comment && (
                      <p style={{ fontSize: 13, color: '#6B7280', background: '#F3F4F6', borderRadius: 8, padding: '6px 10px', marginBottom: 8 }}>
                        💬 {item.comment}
                      </p>
                    )}

                    {media.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                        {media.map((m, i) => (
                          <a key={i} href={m} target="_blank" rel="noreferrer"
                            style={{ background: '#E8F0FE', color: '#1A73E8', borderRadius: 20, padding: '3px 10px', fontSize: 12 }}>
                            📎 Файл {i+1}
                          </a>
                        ))}
                      </div>
                    )}

                    {item.status === 'pending' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid #F3F4F6' }}>
                        <span style={{ fontSize: 13, color: '#6B7280' }}>Утвердить:</span>
                        <input type="number" min={0.5} max={item.hours} step={0.5}
                          value={editHours[item.id] ?? item.hours}
                          onChange={e => setEditHours(h => ({ ...h, [item.id]: +e.target.value }))}
                          style={{ width: 70, padding: '4px 8px', border: '1.5px solid #E5E7EB', borderRadius: 8, fontSize: 14 }} />
                        <span style={{ fontSize: 12, color: '#9CA3AF' }}>ч.</span>
                        <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
                          <button className="btn btn-outline" style={{ color: '#EA4335', fontSize: 12, padding: '5px 12px' }}
                            onClick={() => review(item.id, 'reject')}>❌ Отклонить</button>
                          <button className="btn btn-success" style={{ fontSize: 12, padding: '5px 12px' }}
                            onClick={() => review(item.id, 'approve')}>✅ Подтвердить</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
