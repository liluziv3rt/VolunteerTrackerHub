import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './ThanksPage.css'

interface ThankItem {
  id: number; message?: string; category: string; createdAt: string
  fromUserId: number; fromUserName: string; fromInitials: string
}
interface SentInfo { sentToday: number; dailyLimit: number; remaining: number }
interface LeaderEntry { rank: number; userId: number; count: number; fullName: string; initials: string }

const CATEGORIES = [
  { key: 'general',    label: '💙 Просто так'          },
  { key: 'teamwork',   label: '🤝 За командную работу' },
  { key: 'help',       label: '🙏 За помощь'           },
  { key: 'expertise',  label: '🎯 За экспертизу'       },
  { key: 'creativity', label: '🎨 За креативность'     },
]

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000
  if (diff < 60)     return 'только что'
  if (diff < 3600)   return `${Math.floor(diff / 60)} мин назад`
  if (diff < 86400)  return `${Math.floor(diff / 3600)} ч назад`
  if (diff < 604800) return `${Math.floor(diff / 86400)} дн назад`
  return new Date(date).toLocaleDateString('ru-RU')
}

export default function ThanksPage() {
  const { user } = useAuth()
  const [received, setReceived] = useState<{ total: number; items: ThankItem[] } | null>(null)
  const [sent, setSent]         = useState<SentInfo | null>(null)
  const [leaders, setLeaders]   = useState<LeaderEntry[]>([])
  const [sendOpen, setSendOpen] = useState(false)
  const [form, setForm]         = useState({ toUserId: '', message: '', category: 'general' })
  const [searchResults, setSearchResults] = useState<{ id: number; fullName: string }[]>([])
  const [searchQ, setSearchQ]   = useState('')
  const [sending, setSending]   = useState(false)
  const [error, setError]       = useState('')

  const load = () => {
    if (!user) return
    api.get(`/thanks/received/${user.id}`).then(r => setReceived(r.data)).catch(() => {})
    api.get(`/thanks/sent/${user.id}`).then(r => setSent(r.data)).catch(() => {})
    api.get('/thanks/leaderboard').then(r => setLeaders(r.data)).catch(() => {})
  }

  useEffect(() => { load() }, [user])

  useEffect(() => {
    if (!searchQ || searchQ.length < 2) { setSearchResults([]); return }
    const t = setTimeout(() => {
      api.get(`/users/search?q=${encodeURIComponent(searchQ)}&limit=5`)
        .then(r => setSearchResults(r.data.map((u: any) => ({
          id: u.id,
          fullName: `${u.lastName} ${u.firstName}`
        }))))
        .catch(() => {})
    }, 300)
    return () => clearTimeout(t)
  }, [searchQ])

  const send = async () => {
    if (!form.toUserId || !form.category) return
    setSending(true); setError('')
    try {
      await api.post('/thanks', { toUserId: parseInt(form.toUserId), message: form.message, category: form.category })
      setSendOpen(false)
      setForm({ toUserId: '', message: '', category: 'general' })
      setSearchQ('')
      load()
    } catch (e: any) {
      setError(e.response?.data?.message ?? 'Ошибка')
    } finally { setSending(false) }
  }

  return (
    <div className="thanks-page">
      <div className="thanks-header">
        <h1 className="page-title">💌 Благодарности</h1>
        <button className="btn-send-thanks" onClick={() => setSendOpen(true)}>
          + Отправить благодарность
        </button>
      </div>

      {sent && (
        <div className="sent-info card">
          <span>Отправлено сегодня: <b>{sent.sentToday} / {sent.dailyLimit}</b></span>
          <div className="sent-progress">
            <div className="sent-bar" style={{ width: `${(sent.sentToday / sent.dailyLimit) * 100}%` }} />
          </div>
          <span style={{ fontSize: 13, color: '#9CA3AF' }}>Осталось: {sent.remaining}</span>
        </div>
      )}

      <div className="thanks-layout">
        <div className="thanks-main">
          <div className="card">
            <h3 className="section-heading">
              Полученные благодарности {received && <span className="thanks-total-badge">{received.total}</span>}
            </h3>
            {received?.items.length === 0 && (
              <p style={{ color: '#9CA3AF', textAlign: 'center', padding: 24 }}>Благодарностей пока нет</p>
            )}
            <div className="thanks-list">
              {received?.items.map(t => (
                <div key={t.id} className="thank-item">
                  <div className="thank-avatar">{t.fromInitials}</div>
                  <div className="thank-body">
                    <div className="thank-from">{t.fromUserName}</div>
                    {t.message && <div className="thank-msg">{t.message}</div>}
                    <div className="thank-meta">
                      <span className="thank-cat">
                        {CATEGORIES.find(c => c.key === t.category)?.label ?? t.category}
                      </span>
                      <span className="thank-time">{timeAgo(t.createdAt)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="thanks-sidebar">
          <div className="card">
            <h3 className="section-heading">🏆 Самые благодарные</h3>
            {leaders.map(l => (
              <div key={l.userId} className="leader-row">
                <div className="leader-rank">{l.rank <= 3 ? ['🥇','🥈','🥉'][l.rank-1] : `#${l.rank}`}</div>
                <div className="leader-avatar">{l.initials}</div>
                <div className="leader-name">{l.fullName}</div>
                <div className="leader-count">💌 {l.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {sendOpen && (
        <div className="modal-overlay" onClick={() => setSendOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18, fontWeight: 700 }}>Отправить благодарность</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ position: 'relative' }}>
                <label className="label">Кому *</label>
                <input className="input" placeholder="Начните вводить имя..."
                  value={searchQ}
                  onChange={e => { setSearchQ(e.target.value); setForm(f => ({ ...f, toUserId: '' })) }} />
                {searchResults.length > 0 && !form.toUserId && (
                  <div className="autocomplete-list">
                    {searchResults.map(u => (
                      <div key={u.id} className="autocomplete-item"
                        onClick={() => { setForm(f => ({ ...f, toUserId: String(u.id) })); setSearchQ(u.fullName); setSearchResults([]) }}>
                        {u.fullName}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="label">Категория *</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map(c => (
                    <button key={c.key}
                      className={`cat-chip ${form.category === c.key ? 'selected' : ''}`}
                      onClick={() => setForm(f => ({ ...f, category: c.key }))}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Сообщение (необязательно)</label>
                <textarea className="input" rows={3} value={form.message}
                  placeholder="Напишите, за что вы благодарны..."
                  onChange={e => setForm(f => ({ ...f, message: e.target.value }))} />
              </div>
              {error && <div className="error-msg">{error}</div>}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24 }}>
              <button className="btn btn-outline" onClick={() => setSendOpen(false)}>Отмена</button>
              <button className="btn btn-primary" onClick={send} disabled={sending || !form.toUserId}>
                {sending ? 'Отправка...' : '💌 Отправить'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
