import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import './SearchPage.css'

interface UserResult {
  id: number; firstName: string; lastName: string; middleName?: string
  email: string; groupName?: string; avatarUrl?: string; role: string; totalPoints: number
}

const roleLabel = (r: string) =>
  r === 'admin' ? 'Администратор' : r === 'project_leader' ? 'Руководитель' : 'Студент'

const roleColor = (r: string) =>
  r === 'admin' ? '#EA4335' : r === 'project_leader' ? '#FB8C00' : '#1A73E8'

export default function SearchPage() {
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState<UserResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const navigate = useNavigate()

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); setSearched(false); return }
    setLoading(true)
    try {
      const res = await api.get(`/users/search?q=${encodeURIComponent(q)}`)
      setResults(res.data)
      setSearched(true)
    } finally { setLoading(false) }
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value
    setQuery(v)
    search(v)
  }

  const initials = (u: UserResult) =>
    `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase()

  return (
    <div className="search-page">
      <div className="search-hero">
        <h1 className="page-title" style={{ marginBottom: 6 }}>Поиск людей</h1>
        <p style={{ color: '#9CA3AF', marginBottom: 24, fontSize: 14 }}>
          Поиск по имени, фамилии, отчеству, email или группе
        </p>
        <div className="search-bar">
          <span className="search-icon">🔍</span>
          <input
            className="search-input"
            placeholder="Введите имя, фамилию, email или группу..."
            value={query}
            onChange={handleChange}
            autoFocus
          />
          {loading && <span className="search-spinner">⏳</span>}
        </div>
      </div>

      {searched && results.length === 0 && !loading && (
        <div className="search-empty">
          <div style={{ fontSize: 48 }}>🤷</div>
          <p>Никого не найдено по запросу «{query}»</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="search-results">
          <p className="search-count">{results.length} результатов</p>
          <div className="search-grid">
            {results.map(u => (
              <div key={u.id} className="search-card"
                onClick={() => navigate(`/profile/${u.id}`)}>
                <div className="sc-avatar">
                  {u.avatarUrl
                    ? <img src={u.avatarUrl} alt="" className="sc-avatar-img" />
                    : initials(u)
                  }
                </div>
                <div className="sc-body">
                  <div className="sc-name">{u.lastName} {u.firstName} {u.middleName ?? ''}</div>
                  <div className="sc-email">{u.email}</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <span className="badge"
                      style={{ background: roleColor(u.role) + '20', color: roleColor(u.role) }}>
                      {roleLabel(u.role)}
                    </span>
                    {u.groupName && (
                      <span className="badge"
                        style={{ background: '#F3F4F6', color: '#374151' }}>
                        {u.groupName}
                      </span>
                    )}
                  </div>
                </div>
                <div className="sc-points">
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#1A73E8' }}>{u.totalPoints}</div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>баллов</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
