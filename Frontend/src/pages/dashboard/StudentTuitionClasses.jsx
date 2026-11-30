import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, Clock, Download, Eye, FileText, Lock, Users } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api.js'
import { PaperAttemptPanel, parseUtcDate } from '../subjects/PaperAttemptPanel.jsx'

function paperStatusInfo(paper, nowMs) {
  const opensAt = parseUtcDate(paper.available_from)
  const closesAt = parseUtcDate(paper.due_at)
  if (opensAt && nowMs < opensAt.getTime()) {
    return {
      label: `Opens ${opensAt.toLocaleString()}`,
      tone: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
      Icon: Clock,
    }
  }
  if (closesAt && nowMs >= closesAt.getTime()) {
    return {
      label: 'Closed',
      tone: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
      Icon: Lock,
    }
  }
  return {
    label: closesAt ? `Open until ${closesAt.toLocaleString()}` : 'Open now',
    tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    Icon: CheckCircle2,
  }
}

export function StudentTuitionClasses() {
  const sectionRef = useRef(null)
  const [classes, setClasses] = useState([])
  const [classId, setClassId] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [activePaperContext, setActivePaperContext] = useState(null)
  const [openResourcesByClass, setOpenResourcesByClass] = useState({})
  const [nowMs, setNowMs] = useState(Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000)
    return () => window.clearInterval(timer)
  }, [])

  async function load() {
    try {
      const rows = await api.get('/tuition/classes/student')
      setClasses(rows)
      setActivePaperContext((current) => {
        if (!current) return null
        const cls = rows.find((item) => item.id === current.classId)
        const paper = cls?.papers.find((item) => String(item.id) === String(current.paper.id))
        if (!cls || !paper) return null
        return {
          classId: cls.id,
          paper: {
            ...paper,
            class_name: cls.name,
            subject_name: cls.subject_name,
            teacher_name: cls.teacher_name,
          },
        }
      })
    } catch (e) { toast.error(e.message) }
  }

  useEffect(() => { load() }, [])

  async function enroll(e) {
    e.preventDefault(); setBusy(true)
    try {
      await api.post('/tuition/enroll', { class_id: classId, password })
      setPassword(''); setClassId('')
      toast.success('Enrolled successfully.')
      await load()
    } catch (e) { toast.error(e.message) }
    finally { setBusy(false) }
  }

  async function viewResource(targetClassId, resourceId) {
    try { await api.openTuitionResource(targetClassId, resourceId) }
    catch (e) { toast.error(e.message) }
  }

  async function downloadResource(targetClassId, resource) {
    try { await api.downloadTuitionResource(targetClassId, resource.id, resource.title) }
    catch (e) { toast.error(e.message) }
  }

  function openPaper(tuition, paper) {
    setActivePaperContext({
      classId: tuition.id,
      paper: {
        ...paper,
        class_name: tuition.name,
        subject_name: tuition.subject_name,
        teacher_name: tuition.teacher_name,
      },
    })
    window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  function closePaper() {
    setActivePaperContext(null)
    void load()
  }

  if (activePaperContext) {
    return (
      <section ref={sectionRef} className="space-y-5 rounded-3xl border border-sky-500/20 bg-slate-900/70 p-5 shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closePaper}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to my tuition classes
          </button>
          <span className="text-xs text-slate-400">
            {activePaperContext.paper.class_name} · {activePaperContext.paper.subject_name}
          </span>
        </div>

        <div className="mx-auto max-w-4xl">
          <PaperAttemptPanel key={activePaperContext.paper.id} paper={activePaperContext.paper} />
        </div>
      </section>
    )
  }

  return (
    <section ref={sectionRef} className="space-y-5 rounded-3xl border border-sky-500/20 bg-slate-900/70 p-6 shadow-xl sm:p-8">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Users className="h-5 w-5 text-sky-300" />
          My tuition classes
        </h2>
        <p className="mt-1 text-sm text-slate-400">Enter the class ID and enrollment password provided by your teacher.</p>
      </div>

      <form onSubmit={enroll} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input required value={classId} onChange={e => setClassId(e.target.value)} placeholder="Class ID" className="h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white outline-none focus:border-sky-400" />
        <input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enrollment password" className="h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white outline-none focus:border-sky-400" />
        <button disabled={busy} className="h-11 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50">{busy ? 'Joining…' : 'Join class'}</button>
      </form>

      <div className="space-y-4">
        {classes.map((c) => {
          const resourcesOpen = Boolean(openResourcesByClass[c.id])

          return (
            <article key={c.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/90 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{c.name} · {c.subject_name}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">Teacher: {c.teacher_name}</p>
                </div>
                <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-300">
                  {c.papers.length} paper{c.papers.length === 1 ? '' : 's'}
                </span>
              </div>

              {/* Published Papers List */}
              <div className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <FileText className="h-3.5 w-3.5 text-indigo-300" />
                  Published papers
                </h4>

                {c.papers.length ? (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {c.papers.map((paper) => {
                      const status = paperStatusInfo(paper, nowMs)
                      const StatusIcon = status.Icon

                      return (
                        <div
                          key={paper.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-indigo-500/40 hover:bg-slate-900"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h5 className="text-sm font-semibold text-white leading-snug">{paper.title}</h5>
                              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${status.tone}`}>
                                <StatusIcon className="h-3 w-3" />
                                {status.label}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                              {paper.question_count > 0 && (
                                <span>{paper.question_count} question{paper.question_count === 1 ? '' : 's'} · {paper.total_marks} mark{paper.total_marks === 1 ? '' : 's'}</span>
                              )}
                              {paper.has_submitted && (
                                <span className={`font-medium ${paper.review_status === 'approved' ? 'text-emerald-300' : 'text-sky-300'}`}>
                                  {paper.review_status === 'approved'
                                    ? `Score: ${paper.final_score}/${paper.total_score}`
                                    : 'Submitted · Awaiting review'}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end border-t border-slate-800/80 pt-2.5">
                            <button
                              type="button"
                              onClick={() => openPaper(c, paper)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/90 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                            >
                              {paper.has_submitted ? 'View paper' : 'Open paper'}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-800 px-4 py-3 text-xs text-slate-500">
                    No papers published in this class yet.
                  </p>
                )}
              </div>

              {/* Class Resources Accordion */}
              {c.resources.length > 0 && (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenResourcesByClass(prev => ({ ...prev, [c.id]: !prev[c.id] }))}
                    aria-expanded={resourcesOpen}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-300 transition hover:border-slate-700"
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen className="h-3.5 w-3.5 text-emerald-300" />
                      Class resources ({c.resources.length})
                    </span>
                    <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${resourcesOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {resourcesOpen && (
                    <div className="space-y-2 pt-1">
                      {c.resources.map(r => (
                        <details key={r.id} className="rounded-lg border border-slate-800 p-3">
                          <summary className="cursor-pointer text-sm text-sky-200">{r.title}</summary>
                          <div className="mt-2 space-y-2">
                            {r.viewable ? (
                              <div className="flex flex-wrap gap-2">
                                <button type="button" onClick={() => viewResource(c.id, r.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/25 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/10">
                                  <Eye className="h-3.5 w-3.5" />View document
                                </button>
                                <button type="button" onClick={() => downloadResource(c.id, r)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/10">
                                  <Download className="h-3.5 w-3.5" />Download
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs text-amber-300">Original file is not stored for this older upload.</p>
                            )}
                            {r.chunks?.map((chunk, i) => (
                              <p key={i} className="rounded bg-slate-900 p-2 text-xs text-slate-300">p. {chunk.page}: {chunk.excerpt}</p>
                            ))}
                          </div>
                        </details>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
