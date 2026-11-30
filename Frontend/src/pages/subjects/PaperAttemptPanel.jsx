import React, { useEffect, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Lightbulb,
  Loader2,
  Lock,
  Send,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api.js'
import { SubjectDiagnosticFeedback } from './SubjectDiagnosticFeedback.jsx'

export function parseUtcDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const raw = String(value).trim()
  if (!raw) return null
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(raw)
  const date = new Date(hasZone ? raw : `${raw}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

function questionTypeLabel(question) {
  if (question.options?.length) return 'Multiple Choice'
  if (question.question_type === 'essay') return 'Essay'
  return 'Structured'
}

function cleanOptionText(option) {
  return String(option ?? '').replace(/^[A-F][.)]\s+/i, '').trim()
}

function isQuestionAnswered(question, value) {
  if (question.options?.length) {
    return typeof value === 'number' && value >= 0 && value < question.options.length
  }
  return Boolean(String(value || '').trim())
}

export function AttemptResult({ attempt }) {
  const learning = attempt.learning || {}
  const approved = attempt.review_status === 'approved'
  const markingLines = String(attempt.suggested_marking || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <article className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            approved
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
          }`}
        >
          {approved ? `Final score · ${attempt.final_score}/${attempt.total_score}` : 'Awaiting teacher review'}
        </span>
        <time className="text-xs text-slate-400">{new Date(attempt.created_at).toLocaleString()}</time>
      </div>

      {markingLines.length > 0 && (
        <ul className="space-y-1.5 text-xs text-slate-300">
          {markingLines.map((line, idx) => (
            <li key={idx} className="rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 leading-relaxed">
              {line}
            </li>
          ))}
        </ul>
      )}

      {attempt.teacher_feedback && (
        <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-100">
          <span className="font-semibold text-sky-300">Teacher feedback: </span>
          {attempt.teacher_feedback}
        </div>
      )}

      {learning.explanation && (
        <div className="space-y-2 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3 text-xs text-slate-200">
          <p className="leading-relaxed">{learning.explanation}</p>
          {(learning.exercises || []).length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-slate-300">
              {learning.exercises.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          )}
          {(learning.sources || []).map((source, idx) => (
            <details key={idx} className="rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-slate-400">
              <summary className="cursor-pointer font-medium text-slate-300">
                {source.document} · p. {source.page}
              </summary>
              <p className="mt-1.5 leading-relaxed">{source.excerpt}</p>
            </details>
          ))}
        </div>
      )}
    </article>
  )
}

export function PaperAttemptPanel({ paper }) {
  const [questions, setQuestions] = useState(null)
  const [loadingQuestions, setLoadingQuestions] = useState(true)
  const [attempts, setAttempts] = useState([])
  const [answers, setAnswers] = useState({})
  const [results, setResults] = useState({})
  const [busy, setBusy] = useState({})
  const [now, setNow] = useState(Date.now())

  const opensAt = parseUtcDate(paper.available_from)
  const closesAt = parseUtcDate(paper.due_at)
  const isNotOpen = Boolean(opensAt && now < opensAt.getTime())
  const isClosed = Boolean(closesAt && now >= closesAt.getTime())
  const canEdit = !isNotOpen && !isClosed

  useEffect(() => {
    let active = true
    setLoadingQuestions(true)
    const requests = [api.listPaperAttempts(paper.id)]
    if (!isNotOpen) {
      requests.unshift(api.get(`/papers/${paper.id}/questions`))
    } else {
      setQuestions(null)
    }
    Promise.all(requests)
      .then((res) => {
        if (!active) return
        if (!isNotOpen) {
          setQuestions(res[0])
          setAttempts(res[1])
        } else {
          setAttempts(res[0])
        }
      })
      .catch((e) => { if (active) toast.error(e.message) })
      .finally(() => { if (active) setLoadingQuestions(false) })
    return () => { active = false }
  }, [paper.id, isNotOpen])

  useEffect(() => {
    const nowMs = Date.now()
    const nextBoundary = [opensAt?.getTime(), closesAt?.getTime()]
      .filter((ts) => typeof ts === 'number' && ts > nowMs)
      .sort((a, b) => a - b)[0]
    const delay = nextBoundary ? Math.min(nextBoundary - nowMs + 150, 15000) : 15000
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(250, delay))
    return () => window.clearTimeout(timer)
  }, [now, paper.available_from, paper.due_at])

  const currentAttempt = attempts[0] || null

  useEffect(() => {
    if (!currentAttempt || !questions?.length) return
    try {
      const savedAnswers = questions[0]?.fallback
        ? { 0: currentAttempt.answer }
        : Object.fromEntries(JSON.parse(currentAttempt.answer || '[]').map((answer, index) => [index, answer]))
      setAnswers(savedAnswers)
    } catch { setAnswers({}) }
  }, [currentAttempt, questions])

  async function mark(index) {
    const answer = answers[index]
    if (answer === undefined || answer === null) return
    setBusy((prev) => ({ ...prev, [index]: 'mark' }))
    try {
      const result = await api.post(`/papers/${paper.id}/questions/${index}/check`, { answer })
      setResults((prev) => ({ ...prev, [index]: { ...result } }))
    } catch (e) { toast.error(e.message) }
    finally { setBusy((prev) => ({ ...prev, [index]: '' })) }
  }

  async function explainMore(index) {
    setBusy((prev) => ({ ...prev, [index]: 'explain' }))
    try {
      const result = await api.post(`/papers/${paper.id}/questions/${index}/explain`, {})
      setResults((prev) => ({ ...prev, [index]: { ...prev[index], moreExplanation: result.explanation } }))
    } catch (e) { toast.error(e.message) }
    finally { setBusy((prev) => ({ ...prev, [index]: '' })) }
  }

  async function saveAttempt() {
    setBusy((prev) => ({ ...prev, save: 'save' }))
    try {
      const answer = questions[0]?.fallback
        ? (answers[0] || '')
        : JSON.stringify(questions.map((q, i) => (q.options?.length ? answers[i] : (answers[i] || ''))))
      const attempt = currentAttempt
        ? await api.patch(`/papers/${encodeURIComponent(paper.id)}/attempts/${encodeURIComponent(currentAttempt.id)}`, { answer })
        : await api.savePaperAttempt(paper.id, { answer })
      setAttempts((current) => [attempt, ...current.filter((item) => item.id !== attempt.id)])
      toast.success(currentAttempt ? 'Submission updated.' : 'Paper submitted.')
    } catch (e) { toast.error(e.message) }
    finally { setBusy((prev) => ({ ...prev, save: '' })) }
  }

  const questionList = questions || []
  const totalMarks = questionList.reduce((sum, q) => sum + Number(q.marks || 1), 0)
  const answeredCount = questionList.filter((q, idx) => isQuestionAnswered(q, answers[idx])).length
  const allAnswered = questionList.length > 0 && answeredCount === questionList.length
  const progressPct = questionList.length ? Math.round((answeredCount / questionList.length) * 100) : 0
  const uniqueSources = Array.isArray(paper.sources)
    ? paper.sources.filter((src, idx, arr) => arr.findIndex((item) => item?.document === src?.document && item?.page === src?.page) === idx)
    : []

  return (
    <section className="space-y-6 rounded-2xl border border-slate-800 bg-slate-950/90 p-5 sm:p-7">
      {/* Structured Exam Paper Masthead */}
      <header className="space-y-4 border-b border-slate-800 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-indigo-300">
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>{paper.subject_name || 'Assessment Paper'}</span>
              {paper.class_name && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300">{paper.class_name}</span>
                </>
              )}
              {paper.teacher_name && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400">Teacher: {paper.teacher_name}</span>
                </>
              )}
            </div>
            <h3 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{paper.title}</h3>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isNotOpen
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : isClosed
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {isNotOpen ? <Clock className="h-3.5 w-3.5" /> : isClosed ? <Lock className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {isNotOpen ? 'Scheduled' : isClosed ? 'Closed' : 'Open'}
          </span>
        </div>

        {/* Clean Single-Row Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {!isNotOpen && questionList.length > 0 && (
              <>
                <span className="font-medium text-slate-200">{questionList.length} Question{questionList.length === 1 ? '' : 's'}</span>
                <span className="font-medium text-slate-200">{totalMarks} Total Mark{totalMarks === 1 ? '' : 's'}</span>
                <span className="font-medium text-indigo-300">{answeredCount} of {questionList.length} answered</span>
              </>
            )}
          </div>
          {(opensAt || closesAt) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-400">
              {opensAt && <span>Opens: {opensAt.toLocaleString()}</span>}
              {closesAt && <span>Finishes: {closesAt.toLocaleString()}</span>}
            </div>
          )}
        </div>

        {!isNotOpen && questionList.length > 0 && (
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${allAnswered ? 'bg-emerald-500' : 'bg-indigo-500'}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {!isNotOpen && uniqueSources.length > 0 && (
          <details className="rounded-xl border border-slate-800 bg-slate-900/50 px-3.5 py-2 text-xs text-slate-300">
            <summary className="flex cursor-pointer items-center gap-2 font-medium text-slate-300">
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              Reference sources ({uniqueSources.length})
            </summary>
            <ul className="mt-2 space-y-1 border-t border-slate-800/80 pt-2 text-slate-400">
              {uniqueSources.map((src, idx) => (
                <li key={idx}>
                  {src.document}{src.page ? ` · p. ${src.page}` : ''}
                </li>
              ))}
            </ul>
          </details>
        )}
      </header>

      {/* Window Status Banners */}
      {isNotOpen && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-200">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            This paper is not open yet{opensAt ? ` (opens ${opensAt.toLocaleString()})` : ''}. Questions will appear automatically once the paper opens.
          </p>
        </div>
      )}

      {isClosed && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>The paper time window has ended. Your submitted answers are locked and can no longer be edited.</p>
        </div>
      )}

      {/* Question List */}
      {!isNotOpen && (
        loadingQuestions ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading paper questions…
          </div>
        ) : questionList.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
            No questions are available in this paper yet.
          </div>
        ) : (
          <div className="space-y-4">
            {questionList.map((q, i) => {
              const result = results[i]
              const checked = Boolean(result)
              const marks = Number(q.marks || 1)
              const answered = isQuestionAnswered(q, answers[i])
              const disabled = Boolean(busy[i]) || !canEdit
              const typeLabel = questionTypeLabel(q)

              return (
                <article
                  key={i}
                  aria-labelledby={`paper-${paper.id}-q-${i}`}
                  className={`rounded-2xl border p-4 sm:p-5 transition ${
                    checked
                      ? result.correct
                        ? 'border-emerald-500/40 bg-emerald-950/15'
                        : 'border-rose-500/40 bg-rose-950/15'
                      : 'border-slate-800 bg-slate-950/80'
                  }`}
                >
                  {/* Question Header Bar */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-indigo-300">Question {i + 1}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">{typeLabel}</span>
                      {q.topic && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-400">{q.topic}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      {answered && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" title="Answered" />}
                      <span className="font-medium text-slate-300">
                        {marks} mark{marks === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  {/* Question Prompt */}
                  <h4 id={`paper-${paper.id}-q-${i}`} className="mb-4 whitespace-pre-wrap text-sm font-medium leading-relaxed text-white sm:text-[15px]">
                    {q.text}
                  </h4>

                  {/* Answer Input: MCQ vs Written */}
                  {q.options?.length ? (
                    <div role="radiogroup" aria-labelledby={`paper-${paper.id}-q-${i}`} className="space-y-2">
                      {q.options.map((option, j) => {
                        const chosen = answers[i] === j
                        const right = checked && result.correct_index === j
                        const wrong = checked && chosen && !result.correct
                        const letter = String.fromCharCode(65 + j)

                        return (
                          <label
                            key={j}
                            className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                              disabled ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                            } ${
                              right
                                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-100'
                                : wrong
                                ? 'border-rose-500/50 bg-rose-500/10 text-rose-100'
                                : chosen
                                ? 'border-indigo-500/60 bg-indigo-500/10 text-white'
                                : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`paper-${paper.id}-q-${i}`}
                              disabled={disabled}
                              checked={chosen}
                              onChange={() => {
                                setAnswers((prev) => ({ ...prev, [i]: j }))
                                setResults((prev) => {
                                  const next = { ...prev }
                                  delete next[i]
                                  return next
                                })
                              }}
                              className="sr-only"
                            />
                            <span
                              className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border text-xs font-bold ${
                                right
                                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                                  : wrong
                                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                                  : chosen
                                  ? 'border-indigo-400 bg-indigo-600 text-white'
                                  : 'border-slate-700 bg-slate-950 text-slate-400'
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="flex-1 leading-relaxed">{cleanOptionText(option)}</span>
                            {right && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />}
                            {wrong && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />}
                          </label>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        aria-label={`Answer for Question ${i + 1}`}
                        maxLength={8000}
                        disabled={disabled}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 outline-none focus:border-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                        value={answers[i] || ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [i]: e.target.value }))}
                        placeholder="Write your answer here. Written responses are sent to your teacher for review."
                      />
                      <p className="text-xs text-slate-400">
                        Written response: submit your paper below so your teacher can review and grade this answer.
                      </p>
                    </div>
                  )}

                  {/* Per-Question Check & Explanation */}
                  {Boolean(q.options?.length) && (
                    <div className="mt-4">
                      {!checked ? (
                        <button
                          type="button"
                          disabled={disabled || answers[i] === undefined || answers[i] === ''}
                          onClick={() => mark(i)}
                          className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {busy[i] === 'mark' ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Checking…</> : 'Check answer'}
                        </button>
                      ) : (
                        <div className="space-y-2.5 border-t border-slate-800/80 pt-3">
                          <p className={`flex items-center gap-2 text-sm font-semibold ${result.correct ? 'text-emerald-300' : 'text-rose-300'}`}>
                            {result.correct ? (
                              <><CheckCircle2 className="h-4 w-4 shrink-0" />Correct</>
                            ) : (
                              <><XCircle className="h-4 w-4 shrink-0" />Incorrect · Correct answer: {cleanOptionText(result.correct_answer)}</>
                            )}
                          </p>
                          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs leading-relaxed text-slate-200 sm:text-sm">
                            <span className="font-semibold text-slate-100">Explanation: </span>
                            {result.explanation}
                          </div>
                          {result.misconception && (
                            <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200 sm:text-sm">
                              <span className="font-semibold">Possible misconception: </span>
                              {result.misconception}
                            </p>
                          )}
                          <button
                            type="button"
                            disabled={Boolean(busy[i])}
                            onClick={() => explainMore(i)}
                            className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-50"
                          >
                            {busy[i] === 'explain' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lightbulb className="h-3.5 w-3.5" />}
                            {busy[i] === 'explain' ? 'Getting more detail…' : 'More explanation'}
                          </button>
                          {result.moreExplanation && (
                            <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-3 text-xs leading-relaxed text-slate-200 sm:text-sm">
                              <span className="font-semibold text-violet-200">More explanation: </span>
                              {result.moreExplanation}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              )
            })}

            {/* Paper Submit Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
              <div className="text-xs text-slate-400">
                {allAnswered ? (
                  <span className="font-medium text-emerald-300">All {questionList.length} questions answered — ready to submit.</span>
                ) : (
                  <span>Answer all {questionList.length} questions ({answeredCount}/{questionList.length} completed) to enable submission.</span>
                )}
              </div>
              <button
                type="button"
                disabled={Boolean(busy.save) || !canEdit || !allAnswered}
                onClick={saveAttempt}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busy.save ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {busy.save ? 'Saving…' : currentAttempt ? 'Update submission' : 'Submit paper'}
              </button>
            </div>
          </div>
        )
      )}

      {/* Previous Submissions */}
      {attempts.length > 0 && (
        <details className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-slate-200 sm:text-sm">
            <span>Previous submissions ({attempts.length})</span>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </summary>
          <div className="mt-3 space-y-3">
            {attempts.map((a) => <AttemptResult key={a.id} attempt={a} />)}
          </div>
        </details>
      )}
    </section>
  )
}

export function SubjectFeedback({ subject }) { return <SubjectDiagnosticFeedback subject={subject} /> }
