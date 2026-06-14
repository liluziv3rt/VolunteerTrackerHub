import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import './KanbanBoard.css'

interface KanbanProject {
  id: number; title: string; endDate: string; maxPoints: number
  kanbanColumn: string; status: string; participantsCount: number
  leaderId: number; leaderName: string; isLeader: boolean
  progressPercent?: number; requestStatus?: string
}

const COLUMNS = [
  { key: 'planning',      label: '📋 Планируется',    color: '#6B7280', bg: '#F9FAFB' },
  { key: 'in_progress',   label: '⚡ В процессе',     color: '#1A73E8', bg: '#EFF6FF' },
  { key: 'deadline_soon', label: '🔥 Скоро дедлайн',  color: '#EA4335', bg: '#FEF2F2' },
  { key: 'completed',     label: '✅ Завершено',       color: '#34A853', bg: '#F0FDF4' },
]

export default function KanbanBoard({ projects, onRefresh }: { projects: KanbanProject[]; onRefresh: () => void }) {
  const navigate  = useNavigate()
  const [dragging, setDragging] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)

  const grouped = COLUMNS.reduce((acc, col) => {
    acc[col.key] = projects.filter(p => {
      if (col.key === 'completed')    return p.status === 'closed'
      if (col.key === 'deadline_soon') {
        if (p.status === 'closed') return false
        const days = (new Date(p.endDate.split('.').reverse().join('-')).getTime() - Date.now()) / 86400000
        return days >= 0 && days <= 5
      }
      return (p.kanbanColumn ?? 'planning') === col.key && p.status !== 'closed'
    })
    return acc
  }, {} as Record<string, KanbanProject[]>)

  const handleDrop = async (targetCol: string, e: React.DragEvent) => {
    e.preventDefault()
    if (dragging == null || targetCol === 'completed' || targetCol === 'deadline_soon') { setDragOver(null); return }
    await api.put(`/projects/${dragging}/kanban`, { column: targetCol })
    setDragOver(null)
    setDragging(null)
    onRefresh()
  }

  return (
    <div className="kanban-board">
      {COLUMNS.map(col => (
        <div key={col.key}
          className={`kanban-col ${dragOver === col.key ? 'kanban-col-over' : ''}`}
          style={{ background: col.bg }}
          onDragOver={e => { e.preventDefault(); setDragOver(col.key) }}
          onDragLeave={() => setDragOver(null)}
          onDrop={e => handleDrop(col.key, e)}
        >
          <div className="kanban-col-header" style={{ color: col.color }}>
            <span>{col.label}</span>
            <span className="kanban-count">{grouped[col.key]?.length ?? 0}</span>
          </div>

          <div className="kanban-cards">
            {(grouped[col.key] ?? []).map(p => (
              <div key={p.id}
                className={`kanban-card ${dragging === p.id ? 'kanban-card-dragging' : ''} ${col.key === 'completed' || col.key === 'deadline_soon' ? '' : 'kanban-card-draggable'}`}
                draggable={col.key !== 'completed' && col.key !== 'deadline_soon'}
                onDragStart={() => setDragging(p.id)}
                onDragEnd={() => { setDragging(null); setDragOver(null) }}
              >
                <div className="kc-title" onClick={() => navigate(`/profile/${p.leaderId}`)}>{p.title}</div>

                <div className="kc-meta">
                  <span>📅 {p.endDate}</span>
                  <span>⭐ {p.maxPoints}</span>
                  <span>👥 {p.participantsCount}</span>
                </div>

                {p.progressPercent !== undefined && p.progressPercent > 0 && (
                  <div className="kc-progress">
                    <div style={{ height: 4, background: '#E5E7EB', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ height: '100%', background: col.color, width: `${p.progressPercent}%`, borderRadius: 2 }} />
                    </div>
                    <span style={{ fontSize: 10, color: '#9CA3AF' }}>{p.progressPercent}%</span>
                  </div>
                )}

                {p.isLeader && <span className="kc-role" style={{ background: col.color + '20', color: col.color }}>Лидер</span>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
