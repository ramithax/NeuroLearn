import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  Check,
  Edit3,
  Save,
  Plus,
  ArrowLeft,
  History,
  ShieldCheck,
  ChevronRight,
  Clock,
  Layers,
  X
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../../context/AuthContext.jsx'
import { api, aiApi } from '../../services/api.js'
import { listSubjectResources } from './SubjectResources.jsx'
import { PaperAttemptPanel, parseUtcDate } from './PaperAttemptPanel.jsx'

const MAX_FILES = 20
const MAX_TOTAL_BYTES = 50 * 1024 * 1024

function toDateTimeLocal(value) {
  const date = parseUtcDate(value)
  if (!date) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function SubjectAiPaperGenerator({ subject, lesson }) {
  const { user } = useAuth()
  const isTeacher = user?.role === 'teacher'
  const owner = user?.id ?? user?.email

  // Tabs: 'create' or 'history'
  const [activeTab, setActiveTab] = useState('create')

  // Subject resources
  const [resources, setResources] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [loadingResources, setLoadingResources] = useState(true)

  // Paper generation options
  const [generating, setGenerating] = useState(false)
  const [paperTitle, setPaperTitle] = useState('')
  const [focus, setFocus] = useState('')
  const [questionCount, setQuestionCount] = useState('5')
  const [difficulty, setDifficulty] = useState('medium')
  const [medium, setMedium] = useState('en')
  const [questionTypes, setQuestionTypes] = useState(['mcq', 'structured', 'essay'])

  // History & Selected Paper
  const [papers, setPapers] = useState([])
  const [loadingPapers, setLoadingPapers] = useState(false)
  const [selectedPaper, setSelectedPaper] = useState(null)
  const [paperQuestions, setPaperQuestions] = useState([])
  const [editedPaperContent, setEditedPaperContent] = useState('')
  const [loadingPaperDetail, setLoadingPaperDetail] = useState(false)

  // Teacher Editing state
  const [isEditing, setIsEditing] = useState(false)
  const [editedQuestions, setEditedQuestions] = useState([])
  const [savingQuestions, setSavingQuestions] = useState(false)
  const [paperAvailableFrom, setPaperAvailableFrom] = useState('')
  const [paperDueAt, setPaperDueAt] = useState('')
  const openInputRef = useRef(null)
  const closeInputRef = useRef(null)

  // Load resources from local storage / knowledge base
  const loadResources = useCallback(() => {
    let cancelled = false
    setLoadingResources(true)
    listSubjectResources(owner, subject?.id, lesson?.id)
      .then((items) => {
        if (cancelled) return
        const ordered = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        setResources(ordered)
        setSelectedIds(ordered.slice(0, MAX_FILES).map((item) => item.id))
      })
      .catch((loadError) => {
        if (!cancelled) toast.error(loadError.message || 'Could not load resources.')
      })
      .finally(() => {
        if (!cancelled) setLoadingResources(false)
      })
    return () => { cancelled = true }
  }, [owner, subject?.id, lesson?.id])

  // Load papers history from database
  const loadPapers = useCallback(async () => {
    if (!subject?.id) return
    setLoadingPapers(true)
    try {
      const data = await api.listModelPapers(subject.id, lesson?.id)
      setPapers(data)
    } catch (err) {
      console.warn('Could not load papers history:', err.message)
    } finally {
      setLoadingPapers(false)
    }
  }, [subject?.id, lesson?.id])

  useEffect(() => {
    loadResources()
    loadPapers()
  }, [loadResources, loadPapers])

  // When a paper is selected from history, fetch its details and questions
  const openPaperDetail = async (paper) => {
    setSelectedPaper(paper)
    setLoadingPaperDetail(true)
    setIsEditing(false)
    try {
      const detail = await api.getModelPaper(paper.id)
      setSelectedPaper(detail)
      setPaperQuestions(detail.questions || [])
      setEditedQuestions(JSON.parse(JSON.stringify(detail.questions || [])))
      setEditedPaperContent(detail.content || '')
      setPaperAvailableFrom(toDateTimeLocal(detail.available_from))
      setPaperDueAt(toDateTimeLocal(detail.due_at))
    } catch {
      // Fallback: parse content if definition questions not available
      setSelectedPaper(paper)
      setPaperQuestions([])
      setEditedQuestions([])
      setEditedPaperContent(paper.content || '')
      setPaperAvailableFrom(toDateTimeLocal(paper.available_from))
      setPaperDueAt(toDateTimeLocal(paper.due_at))
    } finally {
      setLoadingPaperDetail(false)
    }
  }

  const selectedResources = useMemo(
    () => resources.filter((item) => selectedIds.includes(item.id)),
    [resources, selectedIds]
  )
  const selectedBytes = selectedResources.reduce((sum, item) => sum + (item.size || 0), 0)
  const canGenerate = selectedResources.length > 0 &&
    selectedResources.length <= MAX_FILES && selectedBytes <= MAX_TOTAL_BYTES && !loadingResources

  const toggleResource = (resource) => {
    setSelectedIds((current) => current.includes(resource.id)
      ? current.filter((id) => id !== resource.id)
      : current.length < MAX_FILES
        ? [...current, resource.id]
        : current
    )
  }

  // Handle assessment generation
  const handleGenerate = async (event) => {
    event.preventDefault()
    if (!canGenerate || generating) return
    if (!focus.trim()) {
      toast.error('Enter the unit or lesson topic you want questions from, for example “Unit 1: Cell Biology”.')
      return
    }

    setGenerating(true)

    try {
      const textSources = selectedResources
        .filter((item) => item.kind === 'text')
        .map((item) => ({ title: item.name, text: item.text }))
      const files = selectedResources
        .filter((item) => item.kind === 'pdf' && item.blob)
        .map((item) => new File([item.blob], item.name, { type: 'application/pdf' }))

      const count = Number(questionCount) || 5
      const focusText = focus.trim() ? ` Focus: ${focus.trim()}.` : ''
      const prompt = `Create a ${difficulty} difficulty assessment for ${subject.name} with ${count} questions.${focusText} Question types: ${questionTypes.join(', ')}. Provide complete answer keys, model answers, and marking rubrics.`
      const finalTitle = paperTitle.trim() || `${subject.name} Model Paper (${difficulty.capitalize()})`

      // Reuse subject-linked passages already saved by the resource library.
      let savedPaper = null
      if (selectedResources.length > 0 && selectedResources.every(item => item.serverId)) {
        savedPaper = await api.generatePaperFromMaterials({
          subject_id: subject.id,
          lesson_id: lesson?.id,
          material_ids: selectedResources.map(item => item.serverId),
          title: finalTitle,
          count,
          focus: focus.trim(),
          difficulty,
          question_types: questionTypes,
          language: medium,
        })
      } else try {
        // Legacy local-only resources are sent to the extractor and linked while generating.
        const formData = new FormData()
        formData.set('subject_id', subject.id)
        if (lesson?.id) formData.set('lesson_id', lesson.id)
        formData.set('count', count)
        formData.set('title', finalTitle)
        formData.set('medium', medium)
        formData.set('focus', focus.trim())
        formData.set('difficulty', difficulty)
        formData.set('question_types', JSON.stringify(questionTypes))
        formData.set('text_sources', JSON.stringify(textSources))
        files.forEach((file) => formData.append('files', file, file.name))

        savedPaper = await api.post('/classroom/generate', formData, { isFormData: true })
      } catch (backendErr) {
        if (backendErr.message?.toLowerCase().includes('subject not found') ||
            backendErr.message?.toLowerCase().includes('no lesson content matched') ||
            backendErr.message?.toLowerCase().includes('enter a unit or topic')) {
          throw backendErr
        }
        console.warn('Backend /classroom/generate fallback to aiApi:', backendErr.message)
        // 2. Fallback to aiApi.generateModelPaper + save to database
        const aiResponse = await aiApi.generateModelPaper({
          subject: subject.name,
          prompt,
          medium,
          textSources,
          files
        })

        // Save generated paper to database so it stays in teacher's history
        savedPaper = await api.saveModelPaper({
          subject_id: subject.id,
          lesson_id: lesson?.id,
          subject_name: subject.name,
          title: finalTitle,
          prompt: focus.trim() || subject.name,
          content: aiResponse.answer,
          sources: aiResponse.sources || []
        })
      }

      toast.success('Assessment generated and saved to your history!')
      if (!isTeacher) api.recordLearningActivity({ activity_type: 'generated_questions', subject_id: subject.id, lesson_id: lesson?.id || null, topic: focus.trim() || subject.name }).catch(() => {})
      await loadPapers()
      if (savedPaper) {
        await openPaperDetail(savedPaper)
      }
    } catch (genError) {
      toast.error(genError.message || 'Could not generate model paper.')
    } finally {
      setGenerating(false)
    }
  }

  // Teacher edits a question field
  const handleQuestionChange = (index, field, value) => {
    setEditedQuestions((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], [field]: value }
      return copy
    })
  }

  // Teacher edits an MCQ choice
  const handleChoiceChange = (qIndex, cIndex, value) => {
    setEditedQuestions((prev) => {
      const copy = [...prev]
      const opts = [...(copy[qIndex].options || [])]
      opts[cIndex] = value
      copy[qIndex] = { ...copy[qIndex], options: opts }
      return copy
    })
  }

  // Toggle single question approval
  const handleToggleApprove = async (index) => {
    const nextApproved = !editedQuestions[index]?.approved
    const next = editedQuestions.map((q, idx) =>
      idx === index ? { ...q, approved: nextApproved } : q
    )
    setEditedQuestions(next)

    if (selectedPaper?.id) {
      try {
        await api.updatePaperQuestions(selectedPaper.id, { questions: next })
        setPaperQuestions(next)
        toast.success(nextApproved ? `Question ${index + 1} approved!` : `Question ${index + 1} marked as pending.`)
      } catch (err) {
        toast.error(err.message || 'Could not update approval.')
      }
    }
  }

  // Save all teacher edits and approve all
  const handleSaveAndApproveAll = async (approveAll = false) => {
    if (!selectedPaper?.id) return
    setSavingQuestions(true)
    try {
      const payload = {
        questions: editedQuestions,
        approve_all: approveAll,
      }
      if (editedQuestions.length === 0) payload.content = editedPaperContent
      const res = await api.updatePaperQuestions(selectedPaper.id, payload)
      const updated = res.questions || editedQuestions.map((q) => approveAll ? { ...q, approved: true } : q)
      setPaperQuestions(updated)
      setEditedQuestions(updated)
      setIsEditing(false)
      toast.success(approveAll ? 'All answers approved and saved to database!' : 'Changes saved to database!')
      await loadPapers()
    } catch (err) {
      toast.error(err.message || 'Failed to save changes.')
    } finally {
      setSavingQuestions(false)
    }
  }

  const handleSavePaperSchedule = async () => {
    if (!selectedPaper?.id) return
    const openDate = paperAvailableFrom ? new Date(paperAvailableFrom) : null
    const closeDate = paperDueAt ? new Date(paperDueAt) : null
    if ((openDate && Number.isNaN(openDate.getTime())) || (closeDate && Number.isNaN(closeDate.getTime()))) {
      toast.error('Enter valid open and finish dates.')
      return
    }
    if (openDate && closeDate && closeDate <= openDate) {
      toast.error('The finish time must be after the open time.')
      return
    }
    setSavingQuestions(true)
    try {
      const schedule = {
        available_from: openDate ? openDate.toISOString() : null,
        due_at: closeDate ? closeDate.toISOString() : null,
      }
      const saved = await api.patch(`/papers/${encodeURIComponent(selectedPaper.id)}/schedule`, schedule)
      const nextSchedule = {
        available_from: saved?.available_from ?? schedule.available_from,
        due_at: saved?.due_at ?? schedule.due_at,
      }
      setSelectedPaper((current) => (current ? { ...current, ...nextSchedule } : current))
      setPapers((list) => list.map((item) => (item.id === selectedPaper.id ? { ...item, ...nextSchedule } : item)))
      setPaperAvailableFrom(toDateTimeLocal(nextSchedule.available_from))
      setPaperDueAt(toDateTimeLocal(nextSchedule.due_at))
      toast.success('Paper time window saved.')
    } catch (scheduleError) {
      toast.error(scheduleError.message || 'Could not save the paper time window.')
    } finally {
      setSavingQuestions(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-sky-400" />
            {isTeacher ? 'Teacher Assessments & Model Papers' : 'Practice & Model Papers'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {isTeacher
              ? 'Create grounded assessments from subject resources, inspect AI-generated answers, edit and approve rubrics.'
              : 'Prepare for examinations with course-grounded questions and AI model answers.'}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-900 p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => { setActiveTab('create'); setSelectedPaper(null) }}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'create' && !selectedPaper
                ? 'bg-sky-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Create Assessment
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('history') }}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === 'history' || selectedPaper
                ? 'bg-sky-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Saved Papers ({papers.length})
          </button>
        </div>
      </div>

      {/* VIEW: PAPER DETAIL (Inspection & Approval) */}
      {selectedPaper ? (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedPaper(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                title="Back to papers list"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h3 className="font-semibold text-white text-base">{selectedPaper.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedPaper.subject_name} · Created {new Date(selectedPaper.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>

          {isTeacher && (
            <div className="space-y-3 rounded-2xl border border-sky-500/20 bg-sky-950/10 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <label className="text-xs font-medium text-slate-300">
                  Opens at <span className="font-normal text-slate-500">(optional)</span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      ref={openInputRef}
                      type="datetime-local"
                      value={paperAvailableFrom}
                      onChange={(event) => setPaperAvailableFrom(event.target.value)}
                      className="h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none [color-scheme:dark] focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => openInputRef.current?.showPicker?.()}
                      title="Pick open date & time"
                      aria-label="Pick open date and time"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800"
                    >
                      <CalendarClock className="h-4 w-4" />
                    </button>
                    {paperAvailableFrom && (
                      <button
                        type="button"
                        onClick={() => setPaperAvailableFrom('')}
                        title="Clear open time"
                        aria-label="Clear open time"
                        className="grid h-10 w-9 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </label>

                <label className="text-xs font-medium text-slate-300">
                  Finish time <span className="font-normal text-slate-500">(students can edit until this time)</span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      ref={closeInputRef}
                      type="datetime-local"
                      value={paperDueAt}
                      onChange={(event) => setPaperDueAt(event.target.value)}
                      className="h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none [color-scheme:dark] focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => closeInputRef.current?.showPicker?.()}
                      title="Pick finish date & time"
                      aria-label="Pick finish date and time"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800"
                    >
                      <CalendarClock className="h-4 w-4" />
                    </button>
                    {paperDueAt && (
                      <button
                        type="button"
                        onClick={() => setPaperDueAt('')}
                        title="Clear finish time"
                        aria-label="Clear finish time"
                        className="grid h-10 w-9 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </label>

                <button
                  type="button"
                  disabled={savingQuestions}
                  onClick={handleSavePaperSchedule}
                  className="h-10 rounded-lg border border-sky-500/30 bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  Save time window
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  Leave a field blank for no limit. After the finish time, students cannot submit or edit answers.
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPaperAvailableFrom(toDateTimeLocal(new Date()))}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:bg-slate-800"
                  >
                    Open now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const base = paperAvailableFrom ? new Date(paperAvailableFrom) : new Date()
                      setPaperDueAt(toDateTimeLocal(new Date(base.getTime() + 60 * 60 * 1000)))
                    }}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:bg-slate-800"
                  >
                    Close +1h
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const base = paperAvailableFrom ? new Date(paperAvailableFrom) : new Date()
                      setPaperDueAt(toDateTimeLocal(new Date(base.getTime() + 24 * 60 * 60 * 1000)))
                    }}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:bg-slate-800"
                  >
                    Close +24h
                  </button>
                </div>
              </div>
            </div>
          )}

          {isTeacher ? (
            loadingPaperDetail ? (
              <div className="flex items-center justify-center py-12 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                Loading assessment details…
              </div>
            ) : paperQuestions && paperQuestions.length > 0 ? (
            <div className="space-y-4">
              {editedQuestions.map((q, idx) => {
                const approved = q.approved === true
                return (
                  <article
                    key={idx}
                    className={`rounded-2xl border p-5 transition ${
                      approved
                        ? 'border-emerald-500/30 bg-slate-950/90'
                        : 'border-amber-500/30 bg-slate-950/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-500/10 font-bold text-xs text-sky-400">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-semibold text-slate-300">
                          Question {idx + 1} ({q.marks || 1} mark{q.marks === 1 ? '' : 's'})
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            approved
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {approved ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {approved ? 'Teacher Approved' : 'Pending Approval'}
                        </span>

                        {isTeacher && (
                          <button
                            type="button"
                            onClick={() => handleToggleApprove(idx)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition ${
                              approved
                                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                                : 'border-emerald-500/30 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                            }`}
                          >
                            {approved ? 'Revoke Approval' : 'Approve Answer'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Question text */}
                    {isEditing ? (
                      <div className="space-y-3">
                        <label className="block text-xs font-medium text-slate-400">Question Text</label>
                        <textarea
                          className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white outline-none focus:border-sky-500"
                          rows={2}
                          value={q.text || ''}
                          onChange={(e) => handleQuestionChange(idx, 'text', e.target.value)}
                        />
                      </div>
                    ) : (
                      <h4 className="text-sm font-semibold text-white leading-relaxed">{q.text}</h4>
                    )}

                    {/* Teacher review only; students answer in PaperAttemptPanel below. */}
                    {isTeacher && q.options && q.options.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <span className="text-xs font-medium text-slate-400">Options:</span>
                        {q.options.map((opt, cIdx) => (
                          <div
                            key={cIdx}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                              q.key === cIdx
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 font-medium'
                                : 'border-slate-800 bg-slate-900/50 text-slate-300'
                            }`}
                          >
                            <span className="font-bold">{chr(65 + cIdx)}.</span>
                            {isEditing ? (
                              <>
                                <input
                                  aria-label={`Question ${idx + 1} option ${chr(65 + cIdx)}`}
                                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white outline-none focus:border-sky-500"
                                  value={opt}
                                  onChange={(e) => handleChoiceChange(idx, cIdx, e.target.value)}
                                />
                                <label className="ml-auto flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
                                  <input
                                    type="radio"
                                    name={`correct-answer-${idx}`}
                                    checked={q.key === cIdx}
                                    onChange={() => handleQuestionChange(idx, 'key', cIdx)}
                                  />
                                  Correct
                                </label>
                              </>
                            ) : (
                              <span>{opt}</span>
                            )}
                            {q.key === cIdx && (
                              <span className="ml-auto rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                Correct Key
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Model Answer & Rubric */}
                    {isTeacher && <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-sky-300 flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" />
                          AI Model Answer & Grounded Marking Scheme
                        </span>
                        <span className="text-[11px] text-slate-500">Evidence grounded</span>
                      </div>

                      {isEditing ? (
                        <div className="space-y-3 pt-1">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">Model Answer</label>
                            <textarea
                              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white outline-none focus:border-sky-500"
                              rows={3}
                              value={q.model_answer || q.rubric || ''}
                              onChange={(e) => handleQuestionChange(idx, 'model_answer', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">Marking Rubric</label>
                            <textarea
                              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white outline-none focus:border-sky-500"
                              rows={2}
                              value={q.rubric || ''}
                              onChange={(e) => handleQuestionChange(idx, 'rubric', e.target.value)}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs leading-relaxed text-slate-300 space-y-1">
                          {q.model_answer && (
                            <p className="whitespace-pre-wrap"><strong className="text-slate-200">Answer:</strong> {q.model_answer}</p>
                          )}
                          {q.rubric && (
                            <p className="whitespace-pre-wrap text-slate-400"><strong className="text-slate-300">Rubric:</strong> {q.rubric}</p>
                          )}
                        </div>
                      )}
                    </div>}
                  </article>
                )
              })}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <span className="text-xs text-slate-400">
                  {editedQuestions.filter((q) => q.approved === true).length} of {editedQuestions.length} question{editedQuestions.length === 1 ? '' : 's'} approved
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditedQuestions(JSON.parse(JSON.stringify(paperQuestions)))
                          setIsEditing(false)
                        }}
                        disabled={savingQuestions}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveAndApproveAll(false)}
                        disabled={savingQuestions}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                      >
                        {savingQuestions ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Save Changes
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                    >
                      <Edit3 className="h-4 w-4" />
                      Edit Questions &amp; Answers
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSaveAndApproveAll(true)}
                    disabled={savingQuestions}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {savingQuestions ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    Approve All &amp; Save
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <article className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-sm leading-relaxed text-slate-200">
              {isEditing ? (
                <div className="space-y-2">
                  <label htmlFor="paper-content-editor" className="block text-xs font-semibold text-slate-300">
                    Paper content
                  </label>
                  <textarea
                    id="paper-content-editor"
                    className="min-h-64 w-full rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-white outline-none focus:border-sky-500"
                    placeholder="This paper has no structured question data. Paste or write the paper content here, then select Save Changes."
                    value={editedPaperContent}
                    onChange={(event) => setEditedPaperContent(event.target.value)}
                  />
                  {!editedPaperContent && (
                    <p className="text-xs text-amber-300">No paper content or editable questions were returned for this paper.</p>
                  )}
                </div>
              ) : editedPaperContent ? (
                <div className="whitespace-pre-wrap">{editedPaperContent}</div>
              ) : (
                <p className="text-slate-400">This paper has no saved questions or content to display.</p>
              )}
              {isTeacher && (
                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-800 pt-4">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditedPaperContent(selectedPaper.content || '')
                          setIsEditing(false)
                        }}
                        disabled={savingQuestions}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveAndApproveAll(false)}
                        disabled={savingQuestions}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                      >
                        {savingQuestions ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                        Save Changes
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit Content
                    </button>
                  )}
                </div>
              )}
            </article>
            )
          ) : (
            <div className="mt-2">
              <PaperAttemptPanel paper={selectedPaper} />
            </div>
          )}
        </section>
      ) : activeTab === 'history' ? (
        // VIEW: SAVED PAPERS LIST (History)
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <History className="h-4 w-4 text-sky-400" />
              Assessment History for {subject.name}
            </h3>
            <span className="text-xs text-slate-500">{papers.length} paper{papers.length === 1 ? '' : 's'} recorded</span>
          </div>

          {loadingPapers ? (
            <div className="flex items-center justify-center py-10 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              Loading assessment history…
            </div>
          ) : papers.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-8 text-center space-y-3">
              <FileText className="h-8 w-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-300">No assessments created for {subject.name} yet.</p>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Assessment
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {papers.map((paper) => (
                <div
                  key={paper.id}
                  onClick={() => openPaperDetail(paper)}
                  className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-950/80 p-5 transition hover:border-sky-500/40 hover:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-300">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm text-white group-hover:text-sky-300 transition">
                          {paper.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(paper.created_at).toLocaleDateString()} · {paper.subject_name}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-sky-300 transition" />
                  </div>
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-400">
                    {paper.content.split('\n')[0] || paper.prompt}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-[11px]">
                    <span className="text-slate-500">
                      {paper.sources?.length || 0} source{paper.sources?.length === 1 ? '' : 's'}
                    </span>
                    <span className="font-semibold text-sky-400">Open & Review →</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        // VIEW: CREATE ASSESSMENT
        <section className="rounded-2xl border border-sky-500/20 bg-gradient-to-br from-sky-950/25 via-slate-900 to-slate-950 p-5 sm:p-7 space-y-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-sky-400/20 bg-sky-400/10 p-2.5 text-sky-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Create Assessment from Selected Resources</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">
                Select from this subject's uploaded curriculum PDFs and study notes. AI will extract chunks, generate questions, provide model answers, and save to your assessment library.
              </p>
            </div>
          </div>

          {/* Resource selector */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <BookOpen className="h-4 w-4 text-sky-300" />
                Select Subject Resources
              </div>
              <span className="text-xs text-slate-500">
                {selectedResources.length} selected · {(selectedBytes / (1024 * 1024)).toFixed(1)} MB · tick Past paper resources to use as samples
              </span>
            </div>
            {loadingResources ? (
              <p className="text-sm text-slate-500">Loading resources…</p>
            ) : resources.length === 0 ? (
              <p className="text-sm text-amber-300">Upload PDFs in the "Resources" tab to ground assessments.</p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {resources.map((resource) => {
                  const selected = selectedIds.includes(resource.id)
                  const disabled = !selected && selectedIds.length >= MAX_FILES
                  return (
                    <label key={resource.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition ${selected ? 'border-sky-500/30 bg-sky-500/5' : 'border-slate-800 bg-slate-900/50'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={disabled || generating}
                        onChange={() => toggleResource(resource)}
                        className="h-4 w-4 accent-sky-500"
                      />
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{resource.name}</span>
                <span className="shrink-0 text-xs text-slate-500">{resource.category || (resource.kind === 'text' ? 'Notes' : 'PDF')}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Assessment Title</label>
                <input
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                  placeholder={`e.g. ${subject.name} Mid-Term Assessment`}
                  disabled={generating}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-500"
                />
              </div>
              <fieldset disabled={generating} className="space-y-2">
                <legend className="mb-1.5 text-xs font-medium text-slate-300">Question types (select all that apply)</legend>
                <div className="flex flex-wrap gap-3">
                  {[['mcq','MCQ'],['structured','Structured'],['essay','Essay']].map(([type,label]) => <label key={type} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200"><input type="checkbox" checked={questionTypes.includes(type)} onChange={event => setQuestionTypes(current => event.target.checked ? [...current,type] : current.filter(item => item !== type))} />{label}</label>)}
                </div>
              </fieldset>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Number of Questions</label>
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                  disabled={generating}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"
                >
                  <option value="3">3 questions (quick check)</option>
                  <option value="5">5 questions</option>
                  <option value="10">10 questions</option>
                  <option value="15">15 questions</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  disabled={generating}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-sky-500"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Question Language</label>
                <select value={medium} onChange={(e) => setMedium(e.target.value)} disabled={generating} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white">
                  <option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Unit or Topic Focus (required)</label>
              <input
                value={focus}
                required
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g. Unit 1: Cell Biology, Cell Theory, or Osmosis"
                disabled={generating}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={!canGenerate || generating || questionTypes.length === 0}
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-600/20 transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating with AI & Indexing…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Assessment
                  </>
                )}
              </button>

              <span className="text-xs text-slate-500">
                Grounds strictly on selected {selectedResources.length} document{selectedResources.length === 1 ? '' : 's'}.
              </span>
            </div>
          </form>
        </section>
      )}
    </div>
  )
}

function chr(code) {
  return String.fromCharCode(code)
}
