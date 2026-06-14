import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'
import './GradebookPage.css'

// ─── Types ────────────────────────────────────────────────────────────────────
interface GradebookData {
  userFullName: string; userGroup: string; joinDate: string
  totalPoints: number; totalHours: number; totalProjects: number; totalBadges: number
  activities: { title: string; subtitle: string; date: string; pointsChange: string; icon: string; subtitleColor: string }[]
}
interface StatsData {
  monthly: { month: string; points: number; activities: number }[]
  byCategory: { label: string; value: number; color: string }[]
  streak: number
  totalActivities: number
  activeDays: number
}

// ─── Constants ─────────────────────────────────────────────────────────────────
const TYPES = [{ label: 'Все', value: '' },{ label: 'Волонтёрство', value: 'volunteer' },{ label: 'Проекты', value: 'projects' },{ label: 'Достижения', value: 'achievements' }]

const today     = new Date().toISOString().split('T')[0]
const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]
const ICON_BG: Record<string, string> = { '🎉':'#E6F4EA','📋':'#E8F0FE','🤲':'#E8F0FE','🏅':'#FFF3E0','📈':'#F3E5F5','⭐':'#FFF3E0','📌':'#F3F4F6' }

// ─── SVG Bar Chart ─────────────────────────────────────────────────────────────
function BarChart({ data }: { data: { month: string; points: number; activities: number }[] }) {
  const W = 56, BAR_H = 100, GAP = 6, TOP_PAD = 24, BOT_PAD = 28
  const total = data.length
  const barW  = W - GAP
  const max   = Math.max(...data.map(d => d.points), 1)
  const viewH = TOP_PAD + BAR_H + BOT_PAD

  return (
    <svg
      viewBox={`0 0 ${total * W} ${viewH}`}
      style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
    >
      {data.map((d, i) => {
        const bh  = d.points > 0 ? Math.max((d.points / max) * BAR_H, 8) : 4
        const x   = i * W + GAP / 2
        const barY = TOP_PAD + BAR_H - bh

        return (
          <g key={i}>
            {/* Bar */}
            <rect x={x} y={barY} width={barW} height={bh} rx={4}
              fill={d.points > 0 ? '#1A73E8' : '#E5E7EB'} />

            {/* Value label above bar */}
            {d.points > 0 && (
              <text
                x={x + barW / 2}
                y={barY - 5}
                textAnchor="middle"
                fontSize={8}
                fontWeight="700"
                fill="#1A73E8"
              >
                {d.points}
              </text>
            )}

            {/* Month label */}
            <text
              x={x + barW / 2}
              y={TOP_PAD + BAR_H + 16}
              textAnchor="middle"
              fontSize={9}
              fill="#9CA3AF"
            >
              {d.month}
            </text>

            {/* Activity count dot */}
            {d.activities > 0 && (
              <text
                x={x + barW / 2}
                y={TOP_PAD + BAR_H + 26}
                textAnchor="middle"
                fontSize={7}
                fill="#C4B5FD"
              >
                {d.activities}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ─── Donut Chart ────────────────────────────────────────────────────────────────
function DonutChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  if (total === 0) return (
    <div style={{ textAlign: 'center', padding: '24px 0', color: '#9CA3AF', fontSize: 13 }}>
      Нет данных о баллах
    </div>
  )

  const cx = 80, cy = 80, R = 65, r = 40
  let angle = -90

  const slices = data
    .filter(d => d.value > 0)
    .map(d => {
      const sweep = (d.value / total) * 360
      const start = angle
      angle += sweep
      return { ...d, start, end: angle - 0.5, sweep }
    })

  const arc = (startDeg: number, endDeg: number, outerR: number, innerR: number) => {
    const toXY = (deg: number, radius: number) => {
      const rad = (deg * Math.PI) / 180
      return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) }
    }
    const s = toXY(startDeg, outerR), e = toXY(endDeg, outerR)
    const si = toXY(endDeg, innerR), ei = toXY(startDeg, innerR)
    const large = endDeg - startDeg > 180 ? 1 : 0
    return `M${s.x},${s.y} A${outerR},${outerR} 0 ${large} 1 ${e.x},${e.y} L${si.x},${si.y} A${innerR},${innerR} 0 ${large} 0 ${ei.x},${ei.y} Z`
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <svg viewBox="0 0 160 160" style={{ width: 160, height: 160, flexShrink: 0 }}>
        {slices.map((s, i) => (
          <path key={i} d={arc(s.start, s.end, R, r)} fill={s.color} />
        ))}
        <text x={cx} y={cy - 7} textAnchor="middle" fontSize={18} fontWeight="800" fill="#1A1D23">{total}</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize={10} fill="#9CA3AF">баллов</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {data.filter(d => d.value > 0).map((d, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 3, background: d.color, flexShrink: 0 }} />
            <div style={{ fontSize: 12 }}>
              <span style={{ color: '#374151', fontWeight: 600 }}>{d.label}</span>
              <span style={{ color: '#9CA3AF', marginLeft: 6 }}>{d.value} б ({Math.round(d.value / total * 100)}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────────────────────────
export default function GradebookPage() {
  const { userId } = useParams()
  const { user }   = useAuth()
  const id = userId ? parseInt(userId) : (user?.id ?? 0)

  const [data,  setData]  = useState<GradebookData | null>(null)
  const [stats, setStats] = useState<StatsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [type,     setType]     = useState('')
  const [fromDate, setFromDate] = useState(yearStart)
  const [toDate,   setToDate]   = useState(today)

  const loadMain = () => {
    if (!id) return
    setError(null)
    const from = fromDate + 'T00:00:00'
    const to   = toDate   + 'T23:59:59'
    api.get(`/gradebook/${id}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${type ? `&type=${type}` : ''}`)
      .then(r => setData(r.data))
      .catch(e => setError(e.response?.data?.message ?? 'Не удалось загрузить данные'))
  }

  useEffect(() => { loadMain() }, [id, type, fromDate, toDate])

  useEffect(() => {
    if (!id) return
    api.get(`/gradebook/${id}/stats`).then(r => setStats(r.data)).catch(() => {})
  }, [id])

  const handlePrint = () => window.print()

  if (error) return (
    <div style={{ textAlign: 'center', padding: 60 }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
      <p style={{ color: '#EA4335', fontWeight: 600, fontSize: 15 }}>{error}</p>
    </div>
  )
  if (!data) return <div className="loading">⏳ Загрузка...</div>

  const initials = data.userFullName.split(' ').map(w => w[0] ?? '').join('').toUpperCase()

  return (
    <div className="gb-page">

      {/* ── Header ── */}
      <div className="card gb-header no-print-card">
        <div className="gb-user-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div className="gb-avatar">{initials}</div>
            <div>
              <h2 className="gb-name">{data.userFullName}</h2>
              <p className="gb-meta">Группа: <b>{data.userGroup}</b> &nbsp;·&nbsp; С {data.joinDate}</p>
            </div>
          </div>
          <button className="btn btn-primary" onClick={handlePrint} style={{ gap: 8 }}>
            📄 Экспорт PDF
          </button>
        </div>

        {/* Stats grid */}
        <div className="gb-stats">
          {[
            { icon: '⭐', value: data.totalPoints,                   label: 'Баллов',   color: '#8E24AA', bg: '#F3E5F5' },
            { icon: '🕐', value: Number(data.totalHours).toFixed(1), label: 'Часов',    color: '#1E88E5', bg: '#E3F2FD' },
            { icon: '📁', value: data.totalProjects,                 label: 'Проектов', color: '#34A853', bg: '#E6F4EA' },
            { icon: '🏅', value: data.totalBadges,                   label: 'Значков',  color: '#FB8C00', bg: '#FFF3E0' },
          ].map(s => (
            <div key={s.label} className="gb-stat" style={{ background: s.bg }}>
              <div style={{ fontSize: 24, marginBottom: 4 }}>{s.icon}</div>
              <div className="gb-stat-value" style={{ color: s.color }}>{s.value}</div>
              <div className="gb-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Extra stats strip ── */}
      {stats && (
        <div className="gb-strip no-print-card">
          {[
            { label: 'Всего записей',   value: stats.totalActivities, icon: '📊' },
            { label: 'Активных дней',   value: stats.activeDays,      icon: '📅' },
            { label: 'Серия дней',      value: `${stats.streak} дн.`, icon: '🔥' },
          ].map(s => (
            <div key={s.label} className="gb-strip-item">
              <span style={{ fontSize: 22 }}>{s.icon}</span>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#1A1D23' }}>{s.value}</div>
                <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 1 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Charts ── */}
      {stats && (
        <div className="gb-charts no-print-card">
          <div className="card gb-chart-card">
            <div className="gb-chart-title">📈 Активность по месяцам</div>
            <BarChart data={stats.monthly} />
            <p style={{ fontSize: 11, color: '#9CA3AF', marginTop: 8, textAlign: 'center' }}>
              Баллы за последние 12 месяцев
            </p>
          </div>
          <div className="card gb-chart-card">
            <div className="gb-chart-title">🎯 Источники баллов</div>
            <DonutChart data={stats.byCategory} />
          </div>
        </div>
      )}

      {/* ── Filters ── */}
      <div className="card gb-filters no-print-card">
        <div className="gb-filter-group">
          <label className="label">Тип активности</label>
          <div className="filter-pills">
            {TYPES.map(t => (
              <button key={t.value}
                className={`filter-pill${type === t.value ? ' active' : ''}`}
                onClick={() => setType(t.value)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="gb-filter-group">
          <label className="label">Период</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input className="input" type="date" style={{ width: 160 }}
              value={fromDate} max={toDate}
              onChange={e => setFromDate(e.target.value)} />
            <span style={{ color: '#9CA3AF', fontWeight: 600 }}>—</span>
            <input className="input" type="date" style={{ width: 160 }}
              value={toDate} min={fromDate} max={today}
              onChange={e => setToDate(e.target.value)} />
          </div>
        </div>
      </div>

      {/* ── Activity list ── */}
      <div className="card">
        <div className="gb-list-header">
          <span style={{ fontSize: 15, fontWeight: 700 }}>Вся активность</span>
          <span style={{ fontSize: 12, color: '#9CA3AF' }}>{data.activities.length} записей</span>
        </div>

        {data.activities.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#9CA3AF' }}>
            Нет активности за выбранный период
          </div>
        ) : (
          <div className="gb-activity-list">
            {data.activities.map((a, i) => (
              <div key={i} className="gb-activity-item">
                <div className="gb-act-icon" style={{ background: ICON_BG[a.icon] ?? '#F3F4F6' }}>
                  {a.icon}
                </div>
                <div className="gb-act-body">
                  <div className="gb-act-title">{a.title}</div>
                  <div className="gb-act-sub" style={{ color: a.subtitleColor }}>{a.subtitle}</div>
                </div>
                <div className="gb-act-right">
                  <div className="gb-act-date">{a.date}</div>
                  {a.pointsChange && <div className="gb-act-points">{a.pointsChange}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
