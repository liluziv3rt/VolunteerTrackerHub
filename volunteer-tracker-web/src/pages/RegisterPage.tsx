import { useState, FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api/client'
import './AuthPage.css'

export default function RegisterPage() {
  const [form, setForm] = useState({ email: '', password: '', confirmPassword: '', firstName: '', lastName: '', middleName: '', groupName: '', phone: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [field]: e.target.value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.firstName) { setError('Введите имя'); return }
    if (!form.lastName) { setError('Введите фамилию'); return }
    if (!form.email) { setError('Введите email'); return }
    if (!form.password || form.password.length < 3) { setError('Пароль минимум 3 символа'); return }
    if (form.password !== form.confirmPassword) { setError('Пароли не совпадают'); return }
    setLoading(true); setError('')
    try {
      await api.post('/auth/register', form)
      navigate('/login')
    } catch (err: any) {
      const msg = err.response?.data?.message
        || err.response?.data?.title
        || (err.response?.status === 0 ? 'Нет соединения с сервером' : null)
        || `Ошибка регистрации (${err.response?.status ?? 'нет ответа от сервера'})`
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: 480 }}>
        <div className="auth-logo">🤲</div>
        <h1 className="auth-title">Регистрация</h1>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-row">
            <div className="form-group">
              <label className="label">Фамилия *</label>
              <input className="input" value={form.lastName} onChange={set('lastName')} placeholder="Иванов" />
            </div>
            <div className="form-group">
              <label className="label">Имя *</label>
              <input className="input" value={form.firstName} onChange={set('firstName')} placeholder="Иван" />
            </div>
          </div>
          <div className="form-group">
            <label className="label">Отчество</label>
            <input className="input" value={form.middleName} onChange={set('middleName')} placeholder="Иванович" />
          </div>
          <div className="form-group">
            <label className="label">Email *</label>
            <input className="input" type="email" value={form.email} onChange={set('email')} placeholder="your@email.com" />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="label">Группа</label>
              <input className="input" value={form.groupName} onChange={set('groupName')} placeholder="ИС-21" />
            </div>
            <div className="form-group">
              <label className="label">Телефон</label>
              <input className="input" value={form.phone} onChange={set('phone')} placeholder="+7 999 000 00 00" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="label">Пароль *</label>
              <input className="input" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" />
            </div>
            <div className="form-group">
              <label className="label">Повторите пароль *</label>
              <input className="input" type="password" value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="••••••••" />
            </div>
          </div>
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary auth-btn" disabled={loading}>
            {loading ? 'Регистрация...' : 'Зарегистрироваться'}
          </button>
        </form>

        <p className="auth-link">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  )
}
