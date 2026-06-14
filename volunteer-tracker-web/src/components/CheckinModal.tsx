import { useRef, useState } from 'react'
import api from '../api/client'
import './CheckinModal.css'

interface Props {
  projectId: number
  projectTitle: string
  maxHours: number
  onClose: () => void
  onSuccess: () => void
}

export default function CheckinModal({ projectId, projectTitle, maxHours, onClose, onSuccess }: Props) {
  const [hours,   setHours]   = useState<number>(1)
  const [comment, setComment] = useState('')
  const [files,   setFiles]   = useState<File[]>([])
  const [loading, setLoading] = useState(false)
  const [result,  setResult]  = useState<{message: string; autoApproved: boolean} | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = async () => {
    setLoading(true)
    try {
      const res = await api.post('/checkins', {
        projectId,
        hours,
        comment: comment || null,
      })

      for (const file of files) {
        const fd = new FormData()
        fd.append('file', file)
        await api.post(`/checkins/${res.data.id}/media`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
      }

      setResult({ message: res.data.message, autoApproved: res.data.autoApproved })
      setTimeout(() => { onSuccess(); onClose() }, 2500)
    } catch (e: any) {
      alert(e.response?.data?.message ?? 'Ошибка при отправке отметки')
    } finally {
      setLoading(false)
    }
  }

  if (result) {
    return (
      <div className="modal-overlay">
        <div className="modal checkin-success">
          <div style={{ fontSize: 56, textAlign: 'center' }}>{result.autoApproved ? '🎉' : '✅'}</div>
          <h2>{result.autoApproved ? 'Участие подтверждено!' : 'Отметка отправлена!'}</h2>
          <p>{result.message}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal checkin-modal" onClick={e => e.stopPropagation()}>
        <h2 style={{ marginBottom: 4, fontSize: 18, fontWeight: 700 }}>📋 Отметка участия</h2>
        <p style={{ color: '#6B7280', fontSize: 13, marginBottom: 20 }}>{projectTitle}</p>

        {/* Часы */}
        <div style={{ marginBottom: 16 }}>
          <label className="label">Часов сегодня (макс. {maxHours})</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <input className="input" type="number" min={0.5} max={maxHours} step={0.5}
              value={hours} onChange={e => setHours(Math.min(+e.target.value, maxHours))}
              style={{ width: 100 }} />
            <div className="hours-slider-wrap">
              <input type="range" min={0.5} max={maxHours} step={0.5} value={hours}
                onChange={e => setHours(+e.target.value)}
                style={{ width: '100%' }} />
              <div className="hours-fill" style={{ width: `${(hours / maxHours) * 100}%` }} />
            </div>
          </div>
        </div>

        {/* Комментарий */}
        <div style={{ marginBottom: 16 }}>
          <label className="label">Комментарий (необязательно)</label>
          <textarea className="input" rows={3} value={comment}
            placeholder="Что делали сегодня? Чему научились?"
            onChange={e => setComment(e.target.value)} />
        </div>

        {/* Файлы */}
        <div style={{ marginBottom: 16 }}>
          <label className="label">Прикрепить файлы (фото, отчёты)</label>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button className="btn btn-outline" style={{ fontSize: 13 }}
              onClick={() => fileRef.current?.click()}>
              📎 Выбрать файлы
            </button>
            {files.length > 0 && <span style={{ fontSize: 13, color: '#6B7280' }}>{files.length} файл(ов)</span>}
          </div>
          <input ref={fileRef} type="file" multiple accept="image/*,.pdf,.doc,.docx"
            style={{ display: 'none' }} onChange={e => setFiles(Array.from(e.target.files ?? []))} />
          {files.length > 0 && (
            <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {files.map((f, i) => (
                <span key={i} style={{
                  background: '#E8F0FE', borderRadius: 20, padding: '3px 10px',
                  fontSize: 12, display: 'flex', alignItems: 'center', gap: 4
                }}>
                  {f.name}
                  <span style={{ cursor: 'pointer', color: '#EA4335' }}
                    onClick={() => setFiles(fs => fs.filter((_, j) => j !== i))}>✕</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-outline" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading || hours <= 0}>
            {loading ? '⏳ Отправляем...' : '✅ Отметить участие'}
          </button>
        </div>
      </div>
    </div>
  )
}
