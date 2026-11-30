import React, { useEffect, useMemo, useState } from 'react'
import { AlertCircle, BookOpen, GitBranch, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { api } from '../../services/api.js'

const NODE_WIDTH = 250
const NODE_HEIGHT = 88
const COLUMN_GAP = 115
const ROW_GAP = 54

function arrangeMap(nodes, edges) {
  if (!nodes?.length) return { positions: new Map(), width: 1000, height: 500 }
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const incoming = new Set(edges.filter((edge) => edge.relation === 'contains').map((edge) => edge.target))
  const roots = nodes.filter((node) => node.kind === 'lesson' || !incoming.has(node.id))
  const depth = new Map()
  const queue = roots.map((node) => [node.id, 0])
  while (queue.length) {
    const [id, level] = queue.shift()
    if (depth.has(id)) continue
    depth.set(id, level)
    edges.filter((edge) => edge.source === id && edge.relation === 'contains').forEach((edge) => {
      if (byId.has(edge.target)) queue.push([edge.target, level + 1])
    })
  }
  nodes.forEach((node) => {
    if (!depth.has(node.id)) depth.set(node.id, node.kind === 'topic' ? 1 : node.kind === 'objective' ? 3 : 2)
  })
  const columns = new Map()
  nodes.forEach((node) => {
    const level = depth.get(node.id)
    if (!columns.has(level)) columns.set(level, [])
    columns.get(level).push(node)
  })
  const positions = new Map()
  for (const [level, column] of columns.entries()) {
    column.forEach((node, index) => positions.set(node.id, {
      x: 38 + level * (NODE_WIDTH + COLUMN_GAP),
      y: 46 + index * (NODE_HEIGHT + ROW_GAP),
    }))
  }
  const maxLevel = Math.max(...depth.values())
  const maxRows = Math.max(...[...columns.values()].map((column) => column.length))
  return {
    positions,
    width: 76 + (maxLevel + 1) * (NODE_WIDTH + COLUMN_GAP),
    height: 92 + maxRows * (NODE_HEIGHT + ROW_GAP),
  }
}

export function LessonConceptMap({ lesson }) {
  const [map, setMap] = useState(null)
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api.getLessonConceptMap(lesson.id)
      .then((result) => { if (active) { setMap(result); setSelected(null) } })
      .catch((err) => { if (active) setError(err.message || 'Could not load this lesson map.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [lesson.id])

  async function generate() {
    setGenerating(true)
    setError('')
    try {
      const result = await api.generateLessonConceptMap(lesson.id)
      setMap(result)
      setSelected(null)
    } catch (err) {
      setError(err.message || 'Could not generate the concept map.')
    } finally {
      setGenerating(false)
    }
  }

  const layout = useMemo(() => arrangeMap(map?.nodes || [], map?.edges || []), [map])
  const selectedNode = map?.nodes?.find((node) => node.id === selected)

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-400/20 bg-violet-500/[0.04] p-5">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-violet-400/10 p-3 text-violet-200"><GitBranch className="h-5 w-5" /></span>
          <div>
            <h3 className="font-semibold text-white">Lesson concept map</h3>
            <p className="mt-1 text-sm text-slate-400">Build a topic chart from this lesson’s uploaded PDFs and notes.</p>
            {map?.generated_at && <p className="mt-1 text-xs text-slate-500">Built {new Date(map.generated_at).toLocaleString()} · {map.source_count} passages reviewed</p>}
          </div>
        </div>
        <button type="button" onClick={generate} disabled={loading || generating} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : map?.nodes?.length ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          {generating ? 'Analyzing lesson PDFs…' : map?.nodes?.length ? 'Regenerate map' : 'Generate map from PDFs'}
        </button>
      </section>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 text-sm text-rose-200"><AlertCircle className="h-4 w-4" />{error}</p>}
      {loading ? <p className="py-8 text-center text-sm text-slate-400">Loading lesson map…</p> : map?.nodes?.length ? (
        <div className="overflow-auto rounded-2xl border border-slate-800 bg-slate-950/70">
          <svg viewBox={`0 0 ${layout.width} ${layout.height}`} width={layout.width} height={layout.height} role="img" aria-label={`${lesson.title} concept map`}>
            <defs>
              <marker id="lesson-map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#a855f7" /></marker>
            </defs>
            {map.edges.map((edge, index) => {
              const from = layout.positions.get(edge.source)
              const to = layout.positions.get(edge.target)
              if (!from || !to) return null
              const startX = from.x + NODE_WIDTH
              const startY = from.y + NODE_HEIGHT / 2
              const endX = to.x
              const endY = to.y + NODE_HEIGHT / 2
              const bend = Math.max(38, Math.abs(endX - startX) * 0.42)
              return <path key={`${edge.source}-${edge.target}-${index}`} d={`M ${startX} ${startY} C ${startX + bend} ${startY}, ${endX - bend} ${endY}, ${endX} ${endY}`} fill="none" stroke={edge.relation === 'contains' ? '#a855f7' : '#64748b'} strokeWidth={edge.relation === 'contains' ? 2 : 1.5} strokeDasharray={edge.relation === 'related' ? '4 6' : '7 7'} markerEnd="url(#lesson-map-arrow)" opacity="0.8" />
            })}
            {map.nodes.map((node) => {
              const point = layout.positions.get(node.id)
              if (!point) return null
              const active = selected === node.id
              return (
                <g key={node.id} transform={`translate(${point.x},${point.y})`} role="button" tabIndex="0" aria-label={`${node.title}, ${node.weight}%`} onClick={() => setSelected(active ? null : node.id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelected(active ? null : node.id) }} className="cursor-pointer">
                  <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="17" fill={active ? '#312e81' : '#0f172a'} stroke={active ? '#a78bfa' : '#334155'} strokeWidth={active ? 2 : 1.5} />
                  <text x="17" y="31" fill="#f8fafc" fontSize="14" fontWeight="600">{node.title.length > 29 ? `${node.title.slice(0, 27)}…` : node.title}</text>
                  <text x="17" y="57" fill="#a5b4fc" fontSize="11">{node.kind} · {Number(node.weight || 0).toFixed(1)}% weight</text>
                  <circle cx={NODE_WIDTH - 1} cy={NODE_HEIGHT / 2} r="3.5" fill="#22d3ee" />
                </g>
              )
            })}
          </svg>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-violet-300" />
          <h4 className="mt-3 font-semibold text-white">Upload lesson material to begin</h4>
          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-400">The concept chart will be built from this lesson’s PDFs and notes, with topics, concepts, learning objectives, links, and relative importance.</p>
        </div>
      )}

      {selectedNode && (
        <aside className="rounded-2xl border border-cyan-400/20 bg-cyan-500/[0.04] p-5">
          <h4 className="font-semibold text-white">{selectedNode.title}</h4>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{selectedNode.description || 'No description was generated for this node.'}</p>
          {selectedNode.objectives?.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">{selectedNode.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul>}
          {selectedNode.source_pages?.length > 0 && <p className="mt-3 text-xs text-slate-500">Source pages: {selectedNode.source_pages.join(', ')}</p>}
        </aside>
      )}
    </div>
  )
}
