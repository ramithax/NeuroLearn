import React, { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Loader2, Sparkles, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api.js'

function parseStudentAnswers(rawAnswer, criteria) {
  if (!criteria?.length) return []
  try {
    const parsed = JSON.parse(rawAnswer || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function extractQuestionLine(suggestedMarking, questionNumber) {
  const lines = String(suggestedMarking || '').split('\n')
  const match = lines.find((line) => new RegExp(`^Q${questionNumber}:`, 'i').test(line.trim()))
  return match ? match.replace(new RegExp(`^Q${questionNumber}:\\s*`, 'i'), '').trim() : ''
}

function extractSuggestedScore(line, question, studentAnswer) {
  if (question.options?.length) {
    return studentAnswer === question.key ? Number(question.marks || 1) : 0
  }
  const match = String(line || '').match(/Suggested\s+([\d.]+)\s*\//i)
  if (!match) return 0
  const max = Number(question.marks || 1)
  return Math.min(max, Math.max(0, Number(match[1]) || 0))
}

export function TeacherReviewQueue() {
  const [items, setItems] = useState([])
  const [email, setEmail] = useState('')
  const [feedback, setFeedback] = useState({})
  const [questionMarks, setQuestionMarks] = useState({})
  const [scores, setScores] = useState({})
  const [totals, setTotals] = useState({})
  const [expandedId, setExpandedId] = useState('')
  const [busyId, setBusyId] = useState('')
  const [busy, setBusy] = useState(false)

  const loadQueue = useCallback(async () => {
    try {
      const rows = await api.listTeacherReviewQueue()
      setItems(rows)
      setExpandedId((current) => (rows.some((r) => r.attempt_id === current) ? current : ''))
    } catch (loadError) {
      toast.error(loadError.message || 'Could not load the review queue.')
    }
  }, [])

  useEffect(() => { loadQueue() }, [loadQueue])

  const linkStudent = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      const linked = await api.linkPaperStudent(email.trim())
      toast.success(`Invitation sent to ${linked.full_name}. They can accept on their dashboard.`)
      setEmail('')
      await loadQueue()
    } catch (linkError) {
      toast.error(linkError.message || 'Could not link this student.')
    } finally {
      setBusy(false)
    }
  }

  const computeTotals = (item) => {
    const criteria = item.criteria || []
    if (!criteria.length) {
      const total = Number(totals[item.attempt_id] ?? item.scoring?.maximum ?? 10)
      const entered = scores[item.attempt_id]
      const finalScore = entered === undefined || entered === '' ? null : Number(entered)
      return { finalScore, totalScore: total, hasCriteria: false }
    }
    const answers = parseStudentAnswers(item.student_answer, criteria)
    let sum = 0
    let maxTotal = 0
    criteria.forEach((question, index) => {
      const max = Number(question.marks || 1)
      maxTotal += max
      if (question.options?.length) {
        sum += answers[index] === question.key ? max : 0
      } else {
        const line = extractQuestionLine(item.suggested_marking, index + 1)
        const stored = questionMarks[item.attempt_id]?.[index]
        const value = stored === undefined || stored === ''
          ? extractSuggestedScore(line, question, answers[index])
          : Number(stored)
        sum += Number.isFinite(value) ? value : 0
      }
    })
    return {
      finalScore: Math.round(sum * 100) / 100,
      totalScore: Number(item.scoring?.maximum || maxTotal || 10),
      hasCriteria: true,
    }
  }

  const approve = async (item) => {
    const { finalScore, totalScore } = computeTotals(item)
    if (finalScore === null || Number.isNaN(finalScore)) {
      toast.error('Enter the final score before approving a submission.')
      return
    }
    if (finalScore < 0 || finalScore > totalScore) {
      toast.error(`Final score must be between 0 and ${totalScore}.`)
      return
    }
    const teacherFeedback = (feedback[item.attempt_id] || '').trim()
    if (!teacherFeedback) {
      toast.error('Add teacher feedback before approving a submission.')
      return
    }
    setBusyId(item.attempt_id)
    try {
      const result = await api.approvePaperAttempt(item.attempt_id, {
        final_score: finalScore,
        total_score: totalScore,
        teacher_feedback: teacherFeedback,
      })
      toast.success(`Approved. Mastery is ${(result.mastery_level * 100).toFixed(0)}%; next revision is scheduled.`)
      setItems((current) => current.filter((entry) => entry.attempt_id !== item.attempt_id))
      if (expandedId === item.attempt_id) setExpandedId('')
    } catch (reviewError) {
      toast.error(reviewError.message || 'Could not approve this submission.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section id="teacher-review-queue" className="space-y-4 rounded-3xl border border-rose-500/20 bg-slate-900/70 p-5 shadow-xl sm:p-7">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-white">Teacher review queue</h2>
            <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-200">
              {items.length} pending
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Review student answers, adjust written marks over AI suggestions, and publish teacher feedback.
          </p>
        </div>

        <form onSubmit={linkStudent} className="flex w-full gap-2 lg:w-auto lg:min-w-[340px]">
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Link student email"
            disabled={busy}
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Link student
          </button>
        </form>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs text-slate-500 sm:text-sm">
          No linked student submissions are waiting for review.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isOpen = expandedId === item.attempt_id
            const criteria = item.criteria || []
            const answers = parseStudentAnswers(item.student_answer, criteria)
            const { finalScore, totalScore, hasCriteria } = computeTotals(item)

            return (
              <article key={item.attempt_id} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/90">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{item.paper_title}</h3>
                      <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                        {item.subject_name}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {item.student_name} ({item.student_email}) · {new Date(item.submitted_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {finalScore !== null && (
                      <span className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-200">
                        Suggested: {finalScore} / {totalScore}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? '' : item.attempt_id)}
                      aria-expanded={isOpen}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
                    >
                      {isOpen ? 'Hide grading' : 'Review & grade'}
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-4 border-t border-slate-800 bg-slate-950 p-4">
                    {hasCriteria ? (
                      <div className="space-y-2.5">
                        {criteria.map((question, index) => {
                          const max = Number(question.marks || 1)
                          const isMcq = Boolean(question.options?.length)
                          const studentAns = answers[index]
                          const aiLine = extractQuestionLine(item.suggested_marking, index + 1)
                          const defaultMark = extractSuggestedScore(aiLine, question, studentAns)
                          const currentMark = questionMarks[item.attempt_id]?.[index] ?? defaultMark

                          return (
                            <div key={index} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white">
                                  Q{index + 1}. {question.text}
                                </span>
                                {isMcq ? (
                                  <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${studentAns === question.key ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                                    Auto: {defaultMark} / {max}
                                  </span>
                                ) : (
                                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-300">
                                    <span>Marks:</span>
                                    <input
                                      type="number"
                                      min="0"
                                      max={max}
                                      step="0.5"
                                      aria-label={`Marks for question ${index + 1}`}
                                      value={currentMark}
                                      onChange={(event) =>
                                        setQuestionMarks((current) => ({
                                          ...current,
                                          [item.attempt_id]: {
                                            ...(current[item.attempt_id] || {}),
                                            [index]: event.target.value,
                                          },
                                        }))
                                      }
                                      className="h-8 w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs text-white outline-none focus:border-sky-400"
                                    />
                                    <span className="text-slate-500">/ {max}</span>
                                  </label>
                                )}
                              </div>

                              <div className="grid gap-2 text-xs sm:grid-cols-2">
                                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-slate-300">
                                  <span className="font-semibold text-slate-400">Student answer: </span>
                                  {isMcq
                                    ? (typeof studentAns === 'number' && question.options[studentAns] !== undefined
                                        ? `${String.fromCharCode(65 + studentAns)}. ${question.options[studentAns]}`
                                        : '—')
                                    : <span className="whitespace-pre-wrap">{studentAns || '—'}</span>}
                                </div>
                                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-slate-400">
                                  {isMcq ? (
                                    <>
                                      <span className="font-semibold text-emerald-300">Correct: </span>
                                      <span>{`${String.fromCharCode(65 + question.key)}. ${question.options[question.key]}`}</span>
                                    </>
                                  ) : (
                                    <span className="flex items-start gap-1.5 text-amber-200/90">
                                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                                      <span>{aiLine || question.rubric || 'Review against rubric'}</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs">
                        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-slate-300">
                          <span className="font-semibold text-slate-400">Student response: </span>
                          <span className="whitespace-pre-wrap">{item.student_answer}</span>
                        </div>
                        {item.suggested_marking && (
                          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-amber-100 whitespace-pre-wrap">
                            {item.suggested_marking}
                          </div>
                        )}
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="text-xs text-slate-400">
                            Final score
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={scores[item.attempt_id] ?? ''}
                              onChange={(event) => setScores((current) => ({ ...current, [item.attempt_id]: event.target.value }))}
                              className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                            />
                          </label>
                          <label className="text-xs text-slate-400">
                            Out of
                            <input
                              type="number"
                              min="0.5"
                              step="0.5"
                              value={totals[item.attempt_id] ?? item.scoring?.maximum ?? '10'}
                              onChange={(event) => setTotals((current) => ({ ...current, [item.attempt_id]: event.target.value }))}
                              className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Compact Grading & Teacher Feedback Footer */}
                    <div className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 sm:flex-row sm:items-center">
                      {hasCriteria && (
                        <div className="shrink-0 text-xs font-semibold text-white">
                          Total: <span className="text-emerald-300">{finalScore} / {totalScore}</span>
                        </div>
                      )}
                      <input
                        type="text"
                        aria-label="Teacher feedback"
                        value={feedback[item.attempt_id] || ''}
                        onChange={(event) => setFeedback((current) => ({ ...current, [item.attempt_id]: event.target.value }))}
                        placeholder="Write teacher feedback (required)…"
                        className="h-9 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        disabled={busyId === item.attempt_id}
                        onClick={() => approve(item)}
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {busyId === item.attempt_id ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</> : 'Approve & publish'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
