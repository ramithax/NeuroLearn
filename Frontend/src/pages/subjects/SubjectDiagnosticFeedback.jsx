import React, { useEffect, useState, useMemo } from 'react'
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  GraduationCap,
  HelpCircle,
  Layers,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users
} from 'lucide-react'

import { api } from '../../services/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { StudentLearningGapPanel } from './StudentLearningGapPanel.jsx'
import { toast } from 'sonner'

function suggestedQuestionScore(attempt, question, index) {
  if (question.options?.length) {
    try {
      const answers = JSON.parse(attempt.answer || '[]')
      return answers[index] === question.key ? Number(question.marks || 1) : 0
    } catch { return 0 }
  }
  const match = (attempt.suggested_marking || '').match(new RegExp(`Q${index + 1}:\\s*Suggested\\s+([\\d.]+)\\s*/`, 'i'))
  return match ? Number(match[1]) : 0
}

export function SubjectDiagnosticFeedback({ subject, lesson, onOpenPapers }) {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedPaperId, setSelectedPaperId] = useState(null)
  const [filterDifficulty, setFilterDifficulty] = useState('all') // 'all' | 'hard' | 'moderate' | 'mastered'
  const [expandedQuestion, setExpandedQuestion] = useState(null)
  const [showAttempts, setShowAttempts] = useState(false)
  const [markInputs, setMarkInputs] = useState({})
  const [teacherFeedback, setTeacherFeedback] = useState({})
  const [reviewBusy, setReviewBusy] = useState('')
  const [autoMarkBusy, setAutoMarkBusy] = useState(false)

  const loadFeedback = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.getSubjectFeedback(subject.id, lesson?.id)
      setData(res)
      if (res?.diagnostic_papers?.length > 0 && !res.diagnostic_papers.some((paper) => paper.paper_id === selectedPaperId)) {
        setSelectedPaperId(res.diagnostic_papers[0].paper_id)
      }
    } catch (err) {
      setError(err.message || 'Failed to load diagnostic feedback.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (subject?.id) {
      loadFeedback()
    }
  }, [subject?.id, lesson?.id])

  // Normalize data whether backend returns new object schema or legacy array
  const { papers, summary, allAttempts } = useMemo(() => {
    if (!data) return { papers: [], summary: {}, allAttempts: [] }
    if (Array.isArray(data)) {
      // Legacy array fallback
      return {
        papers: [],
        summary: {
          total_papers: 0,
          total_attempts: data.length,
          hard_questions_count: 0,
          overall_accuracy: 0,
          questions_analyzed: 0,
        },
        allAttempts: data,
      }
    }
    return {
      papers: data.diagnostic_papers || [],
      summary: data.summary || {},
      allAttempts: data.attempts || [],
    }
  }, [data])

  const selectedPaper = useMemo(() => {
    if (!papers.length) return null
    return papers.find((p) => p.paper_id === selectedPaperId) || papers[0]
  }, [papers, selectedPaperId])

  const filteredQuestions = useMemo(() => {
    if (!selectedPaper?.questions) return []
    if (filterDifficulty === 'hard') {
      return selectedPaper.questions.filter((q) => q.is_hard)
    }
    if (filterDifficulty === 'moderate') {
      return selectedPaper.questions.filter((q) => q.status === 'moderate')
    }
    if (filterDifficulty === 'mastered') {
      return selectedPaper.questions.filter((q) => q.status === 'mastered')
    }
    return selectedPaper.questions
  }, [selectedPaper, filterDifficulty])

  const setQuestionMark = (attemptId, index, value) => {
    setMarkInputs((current) => ({
      ...current,
      [attemptId]: { ...(current[attemptId] || {}), [index]: value },
    }))
  }

  const approveStudentAttempt = async (attempt) => {
    const questions = selectedPaper?.questions || []
    const marks = questions.map((question, index) => {
      if (question.options?.length) {
        return suggestedQuestionScore(attempt, question, index)
      }
      const entered = markInputs[attempt.id]?.[index]
      return entered === undefined || entered === ''
        ? suggestedQuestionScore(attempt, question, index)
        : Number(entered)
    })
    const total = questions.reduce((sum, question) => sum + Number(question.marks || 1), 0)
    const score = marks.reduce((sum, mark) => sum + (Number(mark) || 0), 0)
    const feedbackText = (teacherFeedback[attempt.id] || '').trim()
    if (!feedbackText) {
      toast.error('Add teacher feedback before publishing the result.')
      return
    }
    setReviewBusy(attempt.id)
    try {
      await api.approvePaperAttempt(attempt.id, {
        final_score: score,
        total_score: total || Number(attempt.learning?.maximum || 10),
        teacher_feedback: feedbackText,
      })
      toast.success(`Result published for ${attempt.student_name || 'student'}.`)
      await loadFeedback()
    } catch (reviewError) {
      toast.error(reviewError.message || 'Could not publish this result.')
    } finally {
      setReviewBusy('')
    }
  }

  const runAutoMarkAll = async () => {
    if (!selectedPaper?.paper_id) return
    setAutoMarkBusy(true)
    try {
      const result = await api.post(`/papers/teacher/review/paper/${encodeURIComponent(selectedPaper.paper_id)}/auto-mark`, {})
      toast.success(result.message || 'AI marking suggestions are ready for teacher review.')
      await loadFeedback()
      setShowAttempts(true)
    } catch (markError) {
      toast.error(markError.message || 'Could not run AI marking for these submissions.')
    } finally {
      setAutoMarkBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
        <p className="text-sm font-medium">Analyzing student test submissions & question performance...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-6 text-rose-300 space-y-3">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          <span>Unable to load diagnostic feedback</span>
        </div>
        <p className="text-sm text-rose-300/80">{error}</p>
        <button
          type="button"
          onClick={loadFeedback}
          className="rounded-xl bg-rose-600/30 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-600/50 transition cursor-pointer"
        >
          Try Again
        </button>
      </div>
    )
  }

  if (!papers.length && !allAttempts.length) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-10 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400">
          <BarChart3 className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-white">No Diagnostic Data Yet</h3>
          <p className="max-w-md mx-auto text-sm text-slate-400">
            Generate an AI Model Assessment in the <strong>AI Model Papers</strong> tab and have students submit attempts to view live question-by-question diagnostic metrics.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {user?.role === 'student' && (
        <StudentLearningGapPanel subject={subject} lesson={lesson} onOpenPapers={onOpenPapers} />
      )}
      {/* ========================================================= */}
      {/* SECTION 1: SUMMARY KPI METRICS                           */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Papers */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Papers Evaluated</span>
            <FileText className="h-4 w-4 text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.total_papers || papers.length}</span>
            <span className="text-xs text-slate-500">model papers</span>
          </div>
        </div>

        {/* Total Student Submissions */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Student Attempts</span>
            <Users className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{summary.total_attempts || 0}</span>
            <span className="text-xs text-slate-500">submissions</span>
          </div>
        </div>

        {/* Hard Questions Identified */}
        <div className="rounded-2xl border border-rose-500/25 bg-rose-950/20 p-5 space-y-2">
          <div className="flex items-center justify-between text-rose-300">
            <span className="text-xs font-medium uppercase tracking-wider">Hard Questions</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-200">{summary.hard_questions_count || 0}</span>
            <span className="text-xs text-rose-300/70">(&lt; 50% success rate)</span>
          </div>
        </div>

        {/* Overall Accuracy */}
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/20 p-5 space-y-2">
          <div className="flex items-center justify-between text-emerald-300">
            <span className="text-xs font-medium uppercase tracking-wider">Overall Accuracy</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-200">{summary.overall_accuracy || 0}%</span>
            <span className="text-xs text-emerald-400/70">avg across attempts</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 2: PAPER LIST (SELECT A PAPER)                    */}
      {/* ========================================================= */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-sky-400" />
              Paper Performance Directory
            </h3>
            <p className="text-xs text-slate-400">
              Select a paper below to analyze question-by-question success rates and identify hard questions.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-400">
            {papers.length} {papers.length === 1 ? 'Paper' : 'Papers'} available
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {papers.map((paper) => {
            const isSelected = paper.paper_id === selectedPaperId
            return (
              <button
                key={paper.paper_id}
                type="button"
                onClick={() => setSelectedPaperId(paper.paper_id)}
                className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-sky-500/60 bg-sky-950/30 shadow-lg shadow-sky-950/50 ring-1 ring-sky-500/40'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/90'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white line-clamp-1 group-hover:text-sky-300 transition-colors">
                      {paper.title}
                    </h4>
                    {paper.hard_questions_count > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 shrink-0">
                        <AlertTriangle className="h-3 w-3" />
                        {paper.hard_questions_count} Hard
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 shrink-0">
                        <CheckCircle2 className="h-3 w-3" />
                        On Track
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400">
                    Created: {new Date(paper.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1 text-slate-300">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    <span>{paper.attempts_count} attempts</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-medium">
                    <span className="text-slate-400">Avg:</span>
                    <span className="text-white font-semibold">
                      {paper.average_score} / {paper.max_score}
                    </span>
                    <span
                      className={`ml-1 text-[11px] font-bold ${
                        paper.success_rate >= 70
                          ? 'text-emerald-400'
                          : paper.success_rate >= 50
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      ({paper.success_rate}%)
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 3: QUESTION-BY-QUESTION SUCCESS RATE & HARD MARKS */}
      {/* ========================================================= */}
      {selectedPaper && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 sm:p-7 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                  Detailed Diagnostic
                </span>
                <span className="text-xs text-slate-400">
                  {selectedPaper.questions?.length || 0} Questions Total
                </span>
              </div>
              <h3 className="mt-1 text-xl font-bold text-white">{selectedPaper.title}</h3>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                Filter:
              </span>
              <button
                type="button"
                onClick={() => setFilterDifficulty('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  filterDifficulty === 'all'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-800/60 text-slate-400 hover:text-white'
                }`}
              >
                All ({selectedPaper.questions?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setFilterDifficulty('hard')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                  filterDifficulty === 'hard'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-950'
                    : 'bg-rose-950/40 text-rose-300 border border-rose-500/30 hover:bg-rose-900/40'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                Hard Questions ({selectedPaper.questions?.filter((q) => q.is_hard).length || 0})
              </button>
              <button
                type="button"
                onClick={() => setFilterDifficulty('moderate')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  filterDifficulty === 'moderate'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-950/30 text-amber-300 border border-amber-500/30 hover:bg-amber-900/30'
                }`}
              >
                Moderate ({selectedPaper.questions?.filter((q) => q.status === 'moderate').length || 0})
              </button>
              <button
                type="button"
                onClick={() => setFilterDifficulty('mastered')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  filterDifficulty === 'mastered'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-950/30 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-900/30'
                }`}
              >
                Mastered ({selectedPaper.questions?.filter((q) => q.status === 'mastered').length || 0})
              </button>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-semibold text-white"><Award className="h-4 w-4 text-amber-300" /> Student Ranking</h4>
                <p className="mt-1 text-xs text-slate-400">Best approved score per student. Pending reviews are not ranked.</p>
              </div>
              <span className="text-xs text-slate-500">{selectedPaper.rankings?.length || 0} ranked</span>
            </div>
            {selectedPaper.rankings?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-xs">
                  <thead className="text-slate-400"><tr className="border-b border-slate-800"><th className="px-3 py-2 font-medium">Rank</th><th className="px-3 py-2 font-medium">Student</th><th className="px-3 py-2 text-right font-medium">Best score</th><th className="px-3 py-2 text-right font-medium">Success</th></tr></thead>
                  <tbody>{selectedPaper.rankings.map((student) => (
                    <tr key={student.student_id} className="border-b border-slate-800/70 last:border-0">
                      <td className="px-3 py-2.5 font-semibold text-amber-300">#{student.rank}</td>
                      <td className="px-3 py-2.5 text-slate-200">{student.student_name}</td>
                      <td className="px-3 py-2.5 text-right text-white">{student.final_score}/{student.total_score}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-emerald-300">{student.percentage}%</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className="rounded-xl border border-dashed border-slate-700 px-4 py-5 text-center text-xs text-slate-400">Student rankings will appear after attempts have approved scores.</p>}
          </section>

          <section aria-label="Question success rate graph" className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div><h4 className="flex items-center gap-2 text-sm font-semibold text-white"><BarChart3 className="h-4 w-4 text-sky-400" /> Pointwise success rate</h4><p className="mt-1 text-xs text-slate-400">Percentage of students answering each question correctly.</p></div>
              <span className="text-[11px] text-slate-500">{selectedPaper.attempts_count} attempts</span>
            </div>
            {selectedPaper.questions?.length ? (
              <div className="space-y-2.5">{selectedPaper.questions.map((question) => {
                const rate = question.attempts_count ? question.success_rate : 0
                const barColor = !question.attempts_count ? 'bg-slate-700' : rate >= 70 ? 'bg-emerald-500' : rate >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                return <div key={question.number} className="grid grid-cols-[2.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-xs">
                  <span className="text-slate-400">Q{question.number}</span><div className="h-3 overflow-hidden rounded-full bg-slate-800" title={question.text}><div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${rate}%` }} /></div><span className="text-right font-semibold text-slate-200">{question.attempts_count ? `${rate}%` : '—'}</span>
                </div>
              })}</div>
            ) : <p className="text-xs text-slate-400">No structured question data is available for this paper yet.</p>}
          </section>

          {/* Question List */}
          {filteredQuestions.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <CheckCircle2 className="mx-auto h-8 w-8 text-slate-500" />
              <p className="text-sm font-medium">No questions match the current filter.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredQuestions.map((q) => {
                const isExpanded = expandedQuestion === q.number
                const isHard = q.is_hard
                const hasSubmissions = q.attempts_count > 0

                return (
                  <article
                    key={q.number}
                    className={`rounded-2xl border transition-all ${
                      isHard
                        ? 'border-rose-500/50 bg-rose-950/20 shadow-md shadow-rose-950/30'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="p-4 sm:p-5 space-y-3">
                      {/* Top Header of Question */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                              isHard
                                ? 'bg-rose-500 text-white'
                                : 'bg-slate-800 text-slate-200'
                            }`}
                          >
                            Q{q.number}
                          </span>
                          <span className="text-xs font-semibold text-slate-400">
                            {q.marks || 1} {q.marks === 1 ? 'Mark' : 'Marks'}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {q.options?.length > 0 ? 'Multiple Choice' : 'Descriptive / Written'}
                          </span>
                        </div>

                        {/* Badges for Hard / Moderate / Mastered */}
                        <div>
                          {isHard ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/60 bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-200 animate-pulse">
                              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                              ⚠️ Hard Question (&lt; 50% Success)
                            </span>
                          ) : q.status === 'mastered' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              Mastered (High Performance)
                            </span>
                          ) : q.status === 'moderate' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                              ⚖️ Moderate Difficulty
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-400">
                              <Clock className="h-3 w-3" />
                              Pending student attempts
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Question Text */}
                      <p className="text-sm font-medium text-white leading-relaxed">
                        {q.text}
                      </p>

                      {/* Success Rate Bar & Metrics */}
                      <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                            <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
                            Success Rate:
                            <span
                              className={`ml-1 font-bold ${
                                isHard
                                  ? 'text-rose-400'
                                  : q.success_rate >= 70
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {hasSubmissions ? `${q.success_rate}%` : 'N/A'}
                            </span>
                          </span>

                          <span className="text-slate-400">
                            {hasSubmissions ? (
                              <span>
                                <strong className="text-white">{q.correct_count}</strong> of{' '}
                                <strong className="text-white">{q.attempts_count}</strong> students correct
                              </span>
                            ) : (
                              '0 submissions recorded yet'
                            )}
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isHard
                                ? 'bg-gradient-to-r from-rose-600 to-rose-400 shadow-sm shadow-rose-500'
                                : q.success_rate >= 70
                                ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                                : 'bg-gradient-to-r from-amber-600 to-amber-400'
                            }`}
                            style={{ width: `${hasSubmissions ? Math.max(q.success_rate, 4) : 0}%` }}
                          />
                        </div>
                      </div>

                      {/* Toggle Details for Model Answer & MCQ Options */}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setExpandedQuestion(isExpanded ? null : q.number)}
                          className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
                        >
                          <ChevronRight
                            className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                          />
                          {isExpanded ? 'Hide Answer & Rubric' : 'View Model Answer & Options'}
                        </button>
                      </div>

                      {/* Expandable Section */}
                      {isExpanded && (
                        <div className="mt-3 space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-xs">
                          {/* MCQ Options */}
                          {q.options && q.options.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="font-semibold text-slate-300 uppercase tracking-wider text-[10px]">
                                Answer Choices:
                              </span>
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                {q.options.map((opt, optIdx) => {
                                  const isCorrectKey = optIdx === q.key
                                  return (
                                    <div
                                      key={optIdx}
                                      className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                                        isCorrectKey
                                          ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                                          : 'border-slate-800 bg-slate-900/60 text-slate-400'
                                      }`}
                                    >
                                      <span>
                                        <strong className="mr-1">{String.fromCharCode(65 + optIdx)}.</strong>
                                        {opt}
                                      </span>
                                      {isCorrectKey && (
                                        <span className="shrink-0 text-[10px] font-bold text-emerald-400 bg-emerald-500/20 border border-emerald-500/40 rounded px-1.5 py-0.5">
                                          ✓ Correct Key
                                        </span>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}

                          {/* Model Answer / Rubric */}
                          {(q.model_answer || q.rubric) && (
                            <div className="space-y-1 pt-1">
                              <span className="font-semibold text-indigo-300 uppercase tracking-wider text-[10px]">
                                Model Answer & Marking Criteria:
                              </span>
                              <p className="rounded-lg border border-indigo-500/20 bg-indigo-950/20 p-2.5 text-slate-200 leading-relaxed whitespace-pre-wrap">
                                {q.model_answer || q.rubric}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {/* ========================================================= */}
          {/* SECTION 4: STUDENT SUBMISSIONS FOR THIS PAPER             */}
          {/* ========================================================= */}
          <div className="pt-4 border-t border-slate-800/80">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowAttempts(!showAttempts)}
                className="min-w-0 flex-1 flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/40 p-4 text-left transition hover:bg-slate-950/80 cursor-pointer"
              >
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-400" />
                <span className="text-sm font-semibold text-white">
                  Student Submissions Log ({selectedPaper.attempts?.length || 0})
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform ${showAttempts ? 'rotate-180' : ''}`}
              />
              </button>
              <button type="button" disabled={autoMarkBusy || !selectedPaper.attempts?.some((attempt) => attempt.review_status !== 'approved')} onClick={runAutoMarkAll} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 disabled:opacity-50">
                {autoMarkBusy ? <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-200 border-t-transparent" />Running AI marking…</> : <><Sparkles className="h-4 w-4" />AI mark all pending</>}
              </button>
            </div>

            {showAttempts && (
              <div className="mt-3 space-y-3">
                {(!selectedPaper.attempts || selectedPaper.attempts.length === 0) ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    No student submissions recorded for this paper yet.
                  </p>
                ) : (
                  selectedPaper.attempts.map((att) => (
                    <div
                      key={att.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-white text-sm">
                            {att.student_name || 'Anonymous Learner'}
                          </strong>
                          {att.student_email && (
                            <span className="text-slate-400 ml-2">({att.student_email})</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">
                            Score: {att.final_score !== null ? `${att.final_score}/${att.total_score}` : 'Pending'}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              att.review_status === 'approved'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {att.review_status === 'approved' ? 'Approved' : 'Awaiting Review'}
                          </span>
                        </div>
                      </div>

                      {att.suggested_marking && (
                        <p className="text-slate-300 bg-slate-900/60 p-2.5 rounded-lg whitespace-pre-wrap">
                          {att.suggested_marking}
                        </p>
                      )}

                      {att.review_status !== 'approved' && (
                        <div className="space-y-3 rounded-xl border border-amber-500/20 bg-amber-950/10 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="text-xs font-semibold text-amber-200">Review &amp; grade written answers</h4>
                              <p className="mt-0.5 text-[11px] text-slate-400">MCQ scores are auto-calculated; adjust written marks over AI suggestions.</p>
                            </div>
                            <span className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                              Final: {(selectedPaper.questions || []).reduce((sum, question, index) => {
                                const auto = suggestedQuestionScore(att, question, index)
                                const val = question.options?.length ? auto : Number(markInputs[att.id]?.[index] ?? auto ?? 0)
                                return sum + (Number.isFinite(val) ? val : 0)
                              }, 0)} / {(selectedPaper.questions || []).reduce((sum, question) => sum + Number(question.marks || 1), 0)}
                            </span>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {(selectedPaper.questions || []).map((question, index) => {
                              const autoScore = suggestedQuestionScore(att, question, index)
                              return question.options?.length ? (
                                <div key={question.number} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-[11px] text-slate-300">
                                  <span>Q{question.number} (MCQ)</span>
                                  <span className="font-semibold text-emerald-300">Auto {autoScore} / {question.marks}</span>
                                </div>
                              ) : (
                                <label key={question.number} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-[11px] text-slate-300">
                                  <span>Q{question.number} (max {question.marks})</span>
                                  <input
                                    type="number" min="0" max={question.marks} step="0.5"
                                    aria-label={`Marks awarded for question ${question.number}`}
                                    value={markInputs[att.id]?.[index] ?? autoScore}
                                    onChange={(event) => setQuestionMark(att.id, index, event.target.value)}
                                    className="h-8 w-20 rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-white outline-none focus:border-sky-500"
                                  />
                                </label>
                              )
                            })}
                          </div>
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <input
                              type="text"
                              aria-label="Teacher feedback"
                              value={teacherFeedback[att.id] || ''}
                              onChange={(event) => setTeacherFeedback((current) => ({ ...current, [att.id]: event.target.value }))}
                              className="h-9 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-sky-500"
                              placeholder="Write teacher feedback (required)…"
                            />
                            <button type="button" disabled={reviewBusy === att.id} onClick={() => approveStudentAttempt(att)} className="h-9 shrink-0 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">{reviewBusy === att.id ? 'Publishing…' : 'Approve & publish'}</button>
                          </div>
                        </div>
                      )}

                      {att.teacher_feedback && (
                        <p className="text-indigo-300 bg-indigo-950/30 border border-indigo-500/20 p-2.5 rounded-lg">
                          <strong>Teacher Feedback:</strong> {att.teacher_feedback}
                        </p>
                      )}

                      <time className="text-[11px] text-slate-500 block">
                        Submitted: {new Date(att.submitted_at).toLocaleString()}
                      </time>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
