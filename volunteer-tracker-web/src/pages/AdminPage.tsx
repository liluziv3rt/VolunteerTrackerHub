import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import { PROJECT_CATEGORIES } from '../constants/categories'

interface UserItem {
  id: number; fullName: string; firstName: string; lastName: string
  email: string; groupName: string; role: string; isActive: boolean
  initials: string; totalPoints: number; completedProjects: number
  totalVolunteerHours: number
}
interface ProjectItem {
  id: number; title: string; shortDescription: string; description: string
  category: string; status: string; maxPoints: number
  endDate: string; startDate?: string; leaderId: number; leaderName: string
  participantsCount: number
}

const ROLES = ['student', 'project_leader', 'admin']
const STATUSES = ['open', 'closed', 'completed']

export default function AdminPage() {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'users' | 'projects'>('users')
  const [users,    setUsers]    = useState<UserItem[]>([])
  const [projects, setProjects] = useState<ProjectItem[]>([])
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved,  setSaved]  = useState(false)
  const [editUser, setEditUser] = useState<UserItem | null>(null)
  const [editProject, setEditProject] = useState<ProjectItem | null>(null)

  useEffect(() => { if (!isAdmin) navigate('/dashboard') }, [isAdmin])
  useEffect(() => {
    api.get(`/admin/users${search ? `?search=${search}` : ''}`).then(r => setUsers(r.data))
  }, [search])
  useEffect(() => {
    api.get(`/admin/projects${search ? `?search=${search}` : ''}`).then(r => setProjects(r.data))
  }, [search, tab])

  const saveUsers = async () => {
    setSaving(true)
    try {
      await api.put('/admin/users', users)
      setSaved(true); setTimeout(() => setSaved(false), 2000)
    } finally { setSaving(false) }
  }

  const saveProjects = async () => {
    setSaving(true)
    try {
      await api.put('/admin/projects', projects.map(p => ({
        ...p,
        endDate:   p.endDate   ? new Date(p.endDate).toISOString()   : new Date().toISOString(),
        startDate: p.startDate ? new Date(p.startDate).toISOString() : null,
      })))
      setSaved(true); setTimeout(() => setSaved(false), 2000)
    } finally { setSaving(false) }
  }

  const deleteProject = async (id: number) => {
    if (!confirm('Удалить проект? Это действие необратимо.')) return
    await api.delete(`/admin/projects/${id}`)
    setProjects(ps => ps.filter(p => p.id !== id))
  }

  const applyEditUser = () => {
    if (!editUser) return
    setUsers(prev => prev.map(u => u.id === editUser.id ? editUser : u))
    setEditUser(null)
  }

  const applyEditProject = () => {
    if (!editProject) return
    setProjects(prev => prev.map(p => p.id === editProject.id ? editProject : p))
    setEditProject(null)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>⚙️ Администрирование</h1>
        <button className="btn btn-primary"
          onClick={tab === 'users' ? saveUsers : saveProjects} disabled={saving}>
          {saving ? 'Сохранение...' : saved ? '✓ Сохранено' : '💾 Сохранить всё'}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <div className="tabs" style={{ margin: 0 }}>
          <button className={`tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
            👤 Пользователи ({users.length})
          </button>
          <button className={`tab ${tab === 'projects' ? 'active' : ''}`} onClick={() => setTab('projects')}>
            📋 Проекты ({projects.length})
          </button>
        </div>
        <input className="input" style={{ width: 280 }} placeholder="Поиск..."
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* ── Пользователи ── */}
      {tab === 'users' && (
        <div className="card" style={{ padding: 0, overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8f9fa', borderBottom: '1px solid var(--border)' }}>
                {['Пользователь','Email','Группа','Роль','Активен','Баллы','Часы','Проекты',''].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={u.id} style={{ borderBottom: i < users.length - 1 ? '1px solid #f0f0f0' : 'none' }}>
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                        {u.initials}
                      </div>
                      <span style={{ cursor: 'pointer', color: 'var(--primary)', fontWeight: 500 }}
                        onClick={() => navigate(`/profile/${u.id}`)}>{u.fullName}</span>
                    </div>
                  </td>
                  <td style={{ padding: '10px 16px', color: 'var(--gray)', fontSize: 12 }}>{u.email}</td>
                  <td style={{ padding: '10px 16px' }}>
                    <input className="input" style={{ padding: '4px 8px', fontSize: 12, width: 80 }}
                      value={u.groupName}
                      onChange={e => setUsers(prev => prev.map(x => x.id === u.id ? { ...x, groupName: e.target.value } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <select className="input" style={{ padding: '4px 8px', fontSize: 12, width: 130 }}
                      value={u.role}
                      onChange={e => setUsers(prev => prev.map(x => x.id === u.id ? { ...x, role: e.target.value } : x))}>
                      {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input type="checkbox" checked={u.isActive}
                      onChange={e => setUsers(prev => prev.map(x => x.id === u.id ? { ...x, isActive: e.target.checked } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input className="input" style={{ padding: '4px 8px', fontSize: 12, width: 70 }}
                      type="number" value={u.totalPoints}
                      onChange={e => setUsers(prev => prev.map(x => x.id === u.id ? { ...x, totalPoints: +e.target.value } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input className="input" style={{ padding: '4px 8px', fontSize: 12, width: 70 }}
                      type="number" step="0.5" value={u.totalVolunteerHours}
                      onChange={e => setUsers(prev => prev.map(x => x.id === u.id ? { ...x, totalVolunteerHours: +e.target.value } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input className="input" style={{ padding: '4px 8px', fontSize: 12, width: 60 }}
                      type="number" value={u.completedProjects}
                      onChange={e => setUsers(prev => prev.map(x => x.id === u.id ? { ...x, completedProjects: +e.target.value } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <button className="btn btn-outline" style={{ fontSize: 12, padding: '4px 10px' }}
                      onClick={() => setEditUser({ ...u })}>✏️ Ред.</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Проекты ── */}
      {tab === 'projects' && (
        <div className="card" style={{ padding: 0, overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8f9fa', borderBottom: '1px solid var(--border)' }}>
                {['Название','Категория','Статус','Баллы','Участников','Руководитель','Дата оконч.',''].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {projects.map((p, i) => (
                <tr key={p.id} style={{ borderBottom: i < projects.length - 1 ? '1px solid #f0f0f0' : 'none' }}>
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ fontWeight: 600, fontSize: 13, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</div>
                    {p.shortDescription && <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.shortDescription}</div>}
                  </td>
                  <td style={{ padding: '10px 16px', color: 'var(--gray)' }}>{p.category || '—'}</td>
                  <td style={{ padding: '10px 16px' }}>
                    <select className="input" style={{ padding: '4px 8px', fontSize: 12, width: 100 }}
                      value={p.status}
                      onChange={e => setProjects(prev => prev.map(x => x.id === p.id ? { ...x, status: e.target.value } : x))}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input className="input" style={{ padding: '4px 8px', fontSize: 12, width: 70 }}
                      type="number" value={p.maxPoints}
                      onChange={e => setProjects(prev => prev.map(x => x.id === p.id ? { ...x, maxPoints: +e.target.value } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px', textAlign: 'center', color: '#1A73E8', fontWeight: 600 }}>
                    {p.participantsCount}
                  </td>
                  <td style={{ padding: '10px 16px', fontSize: 12, color: 'var(--gray)' }}>
                    <span style={{ cursor: 'pointer', color: 'var(--primary)' }}
                      onClick={() => navigate(`/profile/${p.leaderId}`)}>
                      {p.leaderName}
                    </span>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <input className="input" style={{ padding: '4px 8px', fontSize: 12, width: 130 }}
                      type="date"
                      value={p.endDate ? new Date(p.endDate).toISOString().split('T')[0] : ''}
                      onChange={e => setProjects(prev => prev.map(x => x.id === p.id ? { ...x, endDate: e.target.value } : x))} />
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-outline" style={{ fontSize: 12, padding: '4px 10px' }}
                        onClick={() => setEditProject({ ...p })}>✏️</button>
                      <button className="btn btn-outline" style={{ fontSize: 12, padding: '4px 10px', color: '#EA4335' }}
                        onClick={() => deleteProject(p.id)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Модал редактирования пользователя ── */}
      {editUser && (
        <div className="modal-overlay" onClick={() => setEditUser(null)}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18 }}>✏️ Редактировать пользователя</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div><label className="label">Имя</label>
                  <input className="input" value={editUser.firstName ?? ''}
                    onChange={e => setEditUser(u => u && ({ ...u, firstName: e.target.value }))} /></div>
                <div><label className="label">Фамилия</label>
                  <input className="input" value={editUser.lastName ?? ''}
                    onChange={e => setEditUser(u => u && ({ ...u, lastName: e.target.value }))} /></div>
              </div>
              <div><label className="label">Email (только просмотр)</label>
                <input className="input" value={editUser.email} readOnly style={{ opacity: 0.6 }} /></div>
              <div><label className="label">Группа</label>
                <input className="input" value={editUser.groupName}
                  onChange={e => setEditUser(u => u && ({ ...u, groupName: e.target.value }))} /></div>
              <div><label className="label">Роль</label>
                <select className="input" value={editUser.role}
                  onChange={e => setEditUser(u => u && ({ ...u, role: e.target.value }))}>
                  {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div><label className="label">Баллы</label>
                  <input className="input" type="number" value={editUser.totalPoints}
                    onChange={e => setEditUser(u => u && ({ ...u, totalPoints: +e.target.value }))} /></div>
                <div><label className="label">Часы</label>
                  <input className="input" type="number" step="0.5" value={editUser.totalVolunteerHours}
                    onChange={e => setEditUser(u => u && ({ ...u, totalVolunteerHours: +e.target.value }))} /></div>
                <div><label className="label">Проекты</label>
                  <input className="input" type="number" value={editUser.completedProjects}
                    onChange={e => setEditUser(u => u && ({ ...u, completedProjects: +e.target.value }))} /></div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input type="checkbox" checked={editUser.isActive}
                  onChange={e => setEditUser(u => u && ({ ...u, isActive: e.target.checked }))} />
                Аккаунт активен
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="btn btn-outline" onClick={() => setEditUser(null)}>Отмена</button>
              <button className="btn btn-primary" onClick={applyEditUser}>Применить</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Модал редактирования проекта ── */}
      {editProject && (
        <div className="modal-overlay" onClick={() => setEditProject(null)}>
          <div className="modal" style={{ maxWidth: 540 }} onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18 }}>✏️ Редактировать проект</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div><label className="label">Название</label>
                <input className="input" value={editProject.title}
                  onChange={e => setEditProject(p => p && ({ ...p, title: e.target.value }))} /></div>
              <div><label className="label">Краткое описание</label>
                <input className="input" value={editProject.shortDescription}
                  onChange={e => setEditProject(p => p && ({ ...p, shortDescription: e.target.value }))} /></div>
              <div><label className="label">Описание</label>
                <textarea className="input" rows={3} value={editProject.description}
                  onChange={e => setEditProject(p => p && ({ ...p, description: e.target.value }))} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div><label className="label">Категория</label>
                  <select className="input" value={editProject.category}
                    onChange={e => setEditProject(p => p && ({ ...p, category: e.target.value }))}>
                    <option value="">— Без категории —</option>
                    {PROJECT_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.icon} {c.value}</option>)}
                  </select></div>
                <div><label className="label">Статус</label>
                  <select className="input" value={editProject.status}
                    onChange={e => setEditProject(p => p && ({ ...p, status: e.target.value }))}>
                    {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div><label className="label">Баллы</label>
                  <input className="input" type="number" value={editProject.maxPoints}
                    onChange={e => setEditProject(p => p && ({ ...p, maxPoints: +e.target.value }))} /></div>
                <div><label className="label">Начало</label>
                  <input className="input" type="date"
                    value={editProject.startDate ? new Date(editProject.startDate).toISOString().split('T')[0] : ''}
                    onChange={e => setEditProject(p => p && ({ ...p, startDate: e.target.value }))} /></div>
                <div><label className="label">Окончание</label>
                  <input className="input" type="date"
                    value={editProject.endDate ? new Date(editProject.endDate).toISOString().split('T')[0] : ''}
                    onChange={e => setEditProject(p => p && ({ ...p, endDate: e.target.value }))} /></div>
              </div>
              <div><label className="label">ID руководителя</label>
                <input className="input" type="number" value={editProject.leaderId}
                  onChange={e => setEditProject(p => p && ({ ...p, leaderId: +e.target.value }))} /></div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className="btn btn-outline" onClick={() => setEditProject(null)}>Отмена</button>
              <button className="btn btn-primary" onClick={applyEditProject}>Применить</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .tabs { display: flex; gap: 4px; background: #f0f0f0; padding: 4px; border-radius: 10px; }
        .tab { padding: 8px 20px; border-radius: 8px; border: none; background: transparent; font-size: 14px; font-weight: 500; color: var(--gray); cursor: pointer; transition: all 0.15s; }
        .tab.active { background: white; color: var(--primary); box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
      `}</style>
    </div>
  )
}
