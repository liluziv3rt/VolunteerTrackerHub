import { useEffect, useState } from 'react'
import api from '../api/client'
import './CalendarPage.css'

interface CalEvent {
  id: string; title: string; startDate: string
  eventType: string; color: string; isAllDay: boolean
  projectId?: number; description?: string
}

const MONTHS_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь',
                   'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь']
const DAYS_RU   = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']

export default function CalendarPage() {
  const now      = new Date()
  const [year,  setYear]  = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [events, setEvents] = useState<CalEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<Date | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', eventType: 'event', color: '#1A73E8', isAllDay: true, startDate: '' })

  const load = () => {
    setLoading(true)
    api.get(`/calendar?year=${year}&month=${month}`)
      .then(r => setEvents(r.data.events ?? []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [year, month])

  const prev = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12) }
    else setMonth(m => m - 1)
  }
  const next = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1) }
    else setMonth(m => m + 1)
  }

  // Build calendar grid (Mon-Sun)
  const firstDay = new Date(year, month - 1, 1)
  const lastDay  = new Date(year, month, 0)
  const startDow = (firstDay.getDay() + 6) % 7  // Mon=0
  const totalCells = Math.ceil((startDow + lastDay.getDate()) / 7) * 7
  const cells: (number | null)[] = Array.from({ length: totalCells }, (_, i) => {
    const d = i - startDow + 1
    return d >= 1 && d <= lastDay.getDate() ? d : null
  })

  const getEventsForDay = (day: number) => {
    const d = new Date(year, month - 1, day)
    return events.filter(e => {
      const ed = new Date(e.startDate)
      return ed.getFullYear() === d.getFullYear() && ed.getMonth() === d.getMonth() && ed.getDate() === d.getDate()
    })
  }

  const selectedEvents = selected ? events.filter(e => {
    const ed = new Date(e.startDate)
    return ed.getFullYear() === selected.getFullYear() &&
           ed.getMonth()    === selected.getMonth()    &&
           ed.getDate()     === selected.getDate()
  }) : []

  const openCreate = (day?: number) => {
    const d = day ? new Date(year, month - 1, day) : new Date()
    const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
    setForm(f => ({ ...f, startDate: iso + 'T09:00' }))
    setCreateOpen(true)
  }

  const createEvent = async () => {
    if (!form.title.trim()) return
    await api.post('/calendar', { ...form })
    setCreateOpen(false)
    load()
  }

  const deleteEvent = async (id: string) => {
    const numId = id.replace('event_', '')
    if (!id.startsWith('event_')) return
    if (!confirm('Удалить событие?')) return
    await api.delete(`/calendar/${numId}`)
    load()
    setSelected(null)
  }

  const today = new Date()
  const isToday = (d: number) =>
    today.getFullYear() === year && today.getMonth() + 1 === month && today.getDate() === d

  return (
    <div className="calendar-page">
      <div className="cal-header">
        <button className="cal-nav" onClick={prev}>‹</button>
        <h2 className="cal-month-label">{MONTHS_RU[month - 1]} {year}</h2>
        <button className="cal-nav" onClick={next}>›</button>
        <button className="btn-add-event" onClick={() => openCreate()}>+ Событие</button>
      </div>

      {loading && <div className="cal-loading">⏳</div>}

      <div className="cal-grid">
        {DAYS_RU.map(d => <div key={d} className="cal-dow">{d}</div>)}
        {cells.map((day, i) => (
          <div key={i} className={`cal-cell ${day ? '' : 'empty'} ${day && isToday(day) ? 'today' : ''} ${selected && day === selected.getDate() && selected.getMonth() === month - 1 ? 'selected' : ''}`}
            onClick={() => day && setSelected(new Date(year, month - 1, day))}>
            {day && (
              <>
                <span className="cal-day-num">{day}</span>
                <div className="cal-dots">
                  {getEventsForDay(day).slice(0, 3).map((e, ei) => (
                    <div key={ei} className="cal-dot" style={{ background: e.color }} title={e.title} />
                  ))}
                  {getEventsForDay(day).length > 3 && <span className="cal-more">+{getEventsForDay(day).length - 3}</span>}
                </div>
                <button className="cal-cell-add" onClick={ev => { ev.stopPropagation(); openCreate(day) }}>+</button>
              </>
            )}
          </div>
        ))}
      </div>

      {selected && (
        <div className="card cal-day-panel">
          <div className="cal-day-header">
            <h3>{selected.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</h3>
            <button className="btn-add-event" onClick={() => openCreate(selected.getDate())}>+ Добавить</button>
          </div>
          {selectedEvents.length === 0
            ? <p style={{ color: '#9CA3AF', fontSize: 14 }}>Нет событий</p>
            : selectedEvents.map(e => (
              <div key={e.id} className="cal-event-item">
                <div className="cal-event-dot" style={{ background: e.color }} />
                <div className="cal-event-body">
                  <div className="cal-event-title">{e.title}</div>
                  {e.description && <div className="cal-event-desc">{e.description}</div>}
                  <div className="cal-event-type">{e.eventType}</div>
                </div>
                {e.id.startsWith('event_') && (
                  <button className="cal-del-btn" onClick={() => deleteEvent(e.id)}>🗑</button>
                )}
              </div>
            ))
          }
        </div>
      )}

      {createOpen && (
        <div className="modal-overlay" onClick={() => setCreateOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontSize: 18, fontWeight: 700 }}>Новое событие</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="label">Название *</label>
                <input className="input" value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div>
                <label className="label">Описание</label>
                <input className="input" value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="label">Тип</label>
                  <select className="input" value={form.eventType}
                    onChange={e => setForm(f => ({ ...f, eventType: e.target.value }))}>
                    <option value="event">Событие</option>
                    <option value="reminder">Напоминание</option>
                    <option value="meeting">Встреча</option>
                  </select>
                </div>
                <div>
                  <label className="label">Цвет</label>
                  <input type="color" className="input" style={{ padding: 4, height: 38 }}
                    value={form.color}
                    onChange={e => setForm(f => ({ ...f, color: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Дата и время</label>
                <input className="input" type="datetime-local" value={form.startDate}
                  onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                <input type="checkbox" checked={form.isAllDay}
                  onChange={e => setForm(f => ({ ...f, isAllDay: e.target.checked }))} />
                Весь день
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24 }}>
              <button className="btn btn-outline" onClick={() => setCreateOpen(false)}>Отмена</button>
              <button className="btn btn-primary" onClick={createEvent}>Создать</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
