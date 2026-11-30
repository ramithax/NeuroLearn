import React, { useEffect, useState } from 'react'

import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  BookOpen,
  FolderOpen,
  Upload,
  FileText,
  Target,
  Sparkles,
  LayoutDashboard,
  Layers,
  Clock,
  CheckCircle2,
  Zap,
  GitBranch,
  Plus
} from 'lucide-react'

import { SubjectResources } from './SubjectResources.jsx'
import { SubjectAiPaperGenerator } from './SubjectAiPaperGenerator.jsx'
import { SubjectDiagnosticFeedback } from './SubjectDiagnosticFeedback.jsx'
import { SubjectLearningAgent } from './SubjectLearningAgent.jsx'
import { LessonConceptMap } from './LessonConceptMap.jsx'
import { api } from '../../services/api.js'

const FEATURES = [
  {
    id: 'map',
    title: 'Concept Map',
    heading: 'Lesson concept map',
    description: 'Turn lesson PDFs into a topic chart.',
    subtitle: 'Explore topics, concepts, objectives, relationships, source pages, and relative weight.',
    icon: GitBranch,
    color: '#c084fc',
    style: 'border-violet-500/20 bg-violet-500/5 text-violet-300',
    activeStyle: 'border-violet-500/40 bg-violet-500/10 text-violet-300'
  },
  {
    id: 'agent',
    title: 'Learning Agent',
    heading: 'Learning Agent',
    description: 'Let the agent choose a learning action.',
    subtitle: 'The agent selects tools, uses your course material, and shows each decision.',
    icon: Sparkles,
    color: '#c084fc',
    style: 'border-violet-500/20 bg-violet-500/5 text-violet-300',
    activeStyle: 'border-violet-500/40 bg-violet-500/10 text-violet-300'
  },
  {
    id: 'resources',
    title: 'Resources',
    heading: 'Learning Resources',
    description: 'Upload PDFs and save study notes.',
    subtitle:
      'Build your subject knowledge base with PDFs, notes and pasted text.',
    icon: FolderOpen,
    color: '#fbbf24',
    style:
      'border-amber-500/20 bg-amber-500/5 text-amber-300',
    activeStyle:
      'border-amber-500/40 bg-amber-500/10 text-amber-300'
  },
  {
    id: 'papers',
    title: 'AI Model Papers',
    heading: 'AI Model Papers',
    description: 'Generate practice assessments.',
    subtitle:
      'Prepare for examinations using documents and notes uploaded to this subject.',
    icon: FileText,
    color: '#38bdf8',
    style:
      'border-sky-500/20 bg-sky-500/5 text-sky-300',
    activeStyle:
      'border-sky-500/40 bg-sky-500/10 text-sky-300'
  },
  {
    id: 'feedback',
    title: 'Diagnostic Feedback',
    heading: 'Diagnostic Feedback',
    description: 'Track performance and mastery.',
    subtitle:
      'Discover your strengths and identify areas that need improvement.',
    icon: Target,
    color: '#fb7185',
    style:
      'border-rose-500/20 bg-rose-500/5 text-rose-300',
    activeStyle:
      'border-rose-500/40 bg-rose-500/10 text-rose-300'
  }
]

export const SubjectWorkspacePage = ({
  subject,
  onBack
}) => {

  const [active, setActive] = useState('resources')
  const [lessons, setLessons] = useState([])
  const [lesson, setLesson] = useState(null)
  const [lessonsLoading, setLessonsLoading] = useState(true)
  const [showLessonForm, setShowLessonForm] = useState(false)
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonBusy, setLessonBusy] = useState(false)
  const [lessonError, setLessonError] = useState('')

  useEffect(() => {
    let activeRequest = true
    setLessonsLoading(true)
    api.listLessons(subject.id)
      .then((rows) => {
        if (!activeRequest) return
        setLessons(rows)
        setLesson((current) => rows.find((row) => row.id === current?.id) || rows[0] || null)
      })
      .catch((error) => { if (activeRequest) setLessonError(error.message || 'Could not load lessons.') })
      .finally(() => { if (activeRequest) setLessonsLoading(false) })
    return () => { activeRequest = false }
  }, [subject.id])

  async function addLesson(event) {
    event.preventDefault()
    if (!lessonTitle.trim() || lessonBusy) return
    setLessonBusy(true)
    setLessonError('')
    try {
      const created = await api.createLesson(subject.id, { title: lessonTitle.trim() })
      setLessons((current) => [...current, created])
      setLesson(created)
      setLessonTitle('')
      setShowLessonForm(false)
      setActive('resources')
    } catch (error) {
      setLessonError(error.message || 'Could not create the lesson.')
    } finally {
      setLessonBusy(false)
    }
  }

  const selected = FEATURES.find(
    (feature) => feature.id === active
  )

  const ActiveIcon = selected.icon

  const subjectColor =
    /^#[0-9a-f]{6}$/i.test(subject?.color || '')
      ? subject.color
      : '#6366f1'

  return (

    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-slate-950 text-slate-100">

      {/* ====================================== */}
      {/* AMBIENT BACKGROUND                     */}
      {/* ====================================== */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >

        <div
          className="absolute -left-40 top-40 h-96 w-96 rounded-full opacity-[0.07] blur-[140px]"
          style={{
            backgroundColor: subjectColor
          }}
        />

        <div className="absolute -right-40 top-0 h-96 w-96 rounded-full bg-sky-500/5 blur-[140px]" />

        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-indigo-500/5 blur-[140px]" />

      </div>

      <div className="relative mx-auto w-full max-w-7xl space-y-8 px-5 py-6 sm:px-8 sm:py-8 lg:px-10">

        {/* ====================================== */}
        {/* BREADCRUMB NAVIGATION                  */}
        {/* ====================================== */}

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">

            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 text-slate-500 transition-colors hover:text-indigo-300"
            >

              <LayoutDashboard className="h-3.5 w-3.5" />

              Dashboard

            </button>

            <ChevronRight className="h-3.5 w-3.5 text-slate-700" />

            <button
              type="button"
              onClick={onBack}
              className="text-slate-500 transition-colors hover:text-indigo-300"
            >
              My subjects
            </button>

            <ChevronRight className="h-3.5 w-3.5 text-slate-700" />

            <span className="font-semibold text-indigo-300">
              {subject.name}
            </span>

          </div>

          <button
            type="button"
            onClick={onBack}
            className="group inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-xs font-medium text-slate-300 transition-all hover:border-indigo-500/25 hover:bg-indigo-500/10 hover:text-indigo-300"
          >

            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />

            Back to subjects

          </button>

        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-2 shadow-xl">
          <span className="rounded-xl bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-200">{subject.name}</span>
          <label className="sr-only" htmlFor="lesson-select">Select lesson</label>
          <select
            id="lesson-select"
            value={lesson?.id || ''}
            onChange={(event) => setLesson(lessons.find((item) => item.id === event.target.value) || null)}
            disabled={lessonsLoading || lessons.length === 0}
            className="max-w-[min(70vw,24rem)] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {lessons.length === 0 && <option value="">No lessons yet</option>}
            {lessons.map((item, index) => <option key={item.id} value={item.id}>Lesson {index + 1} · {item.title}</option>)}
          </select>
          <span className="rounded-full border border-slate-700 px-3 py-2 text-xs text-slate-400">
            {lesson ? `Lesson ${lessons.findIndex((item) => item.id === lesson.id) + 1} of ${lessons.length}` : `${lessons.length} lessons`}
          </span>
          <button type="button" onClick={() => setShowLessonForm((shown) => !shown)} className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3 py-2 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/20">
            <Plus className="h-4 w-4" /> Add lesson
          </button>
          {lesson && <>
            <button type="button" onClick={() => setActive('resources')} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-amber-400/40 hover:text-amber-200"><Upload className="h-4 w-4" /> Add PDF</button>
            <button type="button" onClick={() => setActive('map')} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-violet-400/40 hover:text-violet-200"><GitBranch className="h-4 w-4" /> Concept map</button>
            <button type="button" onClick={() => setActive('papers')} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-sky-400/40 hover:text-sky-200"><BookOpen className="h-4 w-4" /> Papers</button>
          </>}
        </div>

        {showLessonForm && <form onSubmit={addLesson} className="flex flex-wrap items-end gap-3 rounded-2xl border border-indigo-400/20 bg-slate-900/80 p-4">
          <label className="min-w-[220px] flex-1 text-xs font-medium text-slate-300">New lesson title<input autoFocus value={lessonTitle} onChange={(event) => setLessonTitle(event.target.value)} maxLength={160} placeholder="e.g. Chemical bonding" className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-400" /></label>
          <button type="submit" disabled={!lessonTitle.trim() || lessonBusy} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{lessonBusy ? 'Creating…' : 'Create lesson'}</button>
          {lessonError && <p role="alert" className="basis-full text-sm text-rose-300">{lessonError}</p>}
        </form>}

        {/* ====================================== */}
        {/* MODERN SUBJECT HERO                    */}
        {/* ====================================== */}

        <section className="relative isolate overflow-hidden rounded-[28px] border border-indigo-500/20 bg-gradient-to-br from-indigo-950/70 via-slate-900 to-sky-950/50 shadow-2xl shadow-indigo-950/20">

          {/* Grid Background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                'linear-gradient(#818cf8 1px, transparent 1px), linear-gradient(90deg, #818cf8 1px, transparent 1px)',
              backgroundSize: '30px 30px'
            }}
          />

          {/* Subject Accent Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-24 h-80 w-80 rounded-full opacity-20 blur-[100px]"
            style={{
              backgroundColor: subjectColor
            }}
          />

          <div className="pointer-events-none absolute bottom-0 right-1/3 h-40 w-40 rounded-full bg-cyan-500/10 blur-[80px]" />

          {/* Hero Content */}
          <div className="relative flex min-h-[210px] flex-wrap items-center justify-between gap-8 p-6 sm:p-10">

            <div className="flex min-w-0 flex-1 flex-col gap-5 sm:flex-row sm:items-center">

              {/* Subject Icon */}
              <div
                className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] border shadow-xl sm:h-24 sm:w-24"
                style={{
                  backgroundColor: `${subjectColor}15`,
                  borderColor: `${subjectColor}40`,
                  color: subjectColor,
                  boxShadow:
                    `0 0 35px ${subjectColor}15`
                }}
              >

                <BookOpen
                  className="h-10 w-10"
                  strokeWidth={1.5}
                />

                <Sparkles className="absolute -right-2 -top-2 h-5 w-5 animate-pulse text-cyan-300 motion-reduce:animate-none" />

              </div>

              {/* Subject Details */}
              <div className="min-w-0 space-y-3">

                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">

                  <Layers className="h-3 w-3 text-cyan-400" />

                  Personal learning workspace

                </div>

                <h1 className="break-words text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">

                  {subject.name}

                  <span
                    style={{
                      color: subjectColor
                    }}
                  >
                    .
                  </span>

                </h1>

                <p className="max-w-xl break-words text-sm leading-relaxed text-slate-400 sm:text-base">

                  {subject.description ||
                    'Manage your learning materials, generate practice papers and track your understanding.'}

                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/15 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">

                    <span className="relative flex h-2 w-2">

                      <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />

                      <span className="relative h-2 w-2 rounded-full bg-emerald-400" />

                    </span>

                    Workspace active

                  </span>

                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">

                    <Sparkles className="h-3 w-3 text-indigo-400" />

                    AI-powered learning

                  </span>

                </div>

              </div>

            </div>

            {/* Animated Orbital Illustration */}
            <div
              aria-hidden="true"
              className="relative mr-4 hidden h-40 w-48 shrink-0 items-center justify-center lg:flex"
            >

              <div
                className="absolute h-40 w-40 rounded-full opacity-20 blur-3xl"
                style={{
                  backgroundColor: subjectColor
                }}
              />

              {/* Outer Rotating Ring */}
              <div className="absolute h-44 w-44 animate-[spin_24s_linear_infinite] rounded-full border border-dashed border-indigo-400/30 motion-reduce:animate-none">

                <div className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-cyan-400 shadow-[0_0_15px_#22d3ee]" />

                <div className="absolute bottom-4 right-4 h-2 w-2 rounded-full bg-purple-400 shadow-[0_0_12px_#a78bfa]" />

              </div>

              {/* Inner Rotating Ring */}
              <div className="absolute h-32 w-32 animate-[spin_16s_linear_infinite_reverse] rounded-full border border-sky-400/20 motion-reduce:animate-none">

                <div className="absolute bottom-0 left-1/2 h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_15px_#38bdf8]" />

              </div>

              {/* Center Floating Icon */}
              <div
                className="relative flex h-20 w-20 animate-float-slow items-center justify-center rounded-3xl border backdrop-blur-xl motion-reduce:animate-none"
                style={{
                  borderColor: `${subjectColor}40`,
                  backgroundColor: `${subjectColor}15`,
                  color: subjectColor,
                  boxShadow:
                    `0 0 45px ${subjectColor}20`
                }}
              >

                <Layers
                  className="h-10 w-10"
                  strokeWidth={1.3}
                />

              </div>

            </div>

          </div>

        </section>

        {/* ====================================== */}
        {/* MAIN WORKSPACE LAYOUT                  */}
        {/* ====================================== */}

        {lessonsLoading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">Loading this subject’s lessons…</div>
        ) : !lesson ? (
          <section className="rounded-3xl border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-indigo-300" />
            <h2 className="mt-4 text-xl font-semibold text-white">Start with a lesson</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">Create a lesson under {subject.name}. Add its PDFs and notes, then build a topic chart, generate papers, and review progress in that lesson.</p>
            {lessonError && <p role="alert" className="mt-3 text-sm text-rose-300">{lessonError}</p>}
            {!showLessonForm && <button type="button" onClick={() => setShowLessonForm(true)} className="mt-5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500">Create your first lesson</button>}
          </section>
        ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">

          {/* ====================================== */}
          {/* SIDEBAR NAVIGATION                     */}
          {/* ====================================== */}

          <aside className="space-y-4 lg:sticky lg:top-24">

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 shadow-xl">

              <div className="px-3 pb-4 pt-2">

                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">

                  Workspace

                </p>

              </div>

              <nav
                aria-label="Subject workspace navigation"
                className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1"
              >

                {FEATURES.map((feature) => {

                  const Icon = feature.icon

                  const isActive = active === feature.id

                  return (

                    <button
                      key={feature.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        setActive(feature.id)
                      }
                      className={`group relative flex items-center gap-3 overflow-hidden rounded-xl border p-3 text-left transition-all duration-300 ${
                        isActive
                          ? feature.activeStyle
                          : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800/60'
                      }`}
                    >

                      {/* Active Indicator */}
                      {isActive && (

                        <div
                          className="absolute bottom-3 left-0 top-3 w-0.5 rounded-full"
                          style={{
                            backgroundColor: feature.color,
                            boxShadow:
                              `0 0 10px ${feature.color}`
                          }}
                        />

                      )}

                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${
                          isActive
                            ? 'border border-current/20 bg-current/10'
                            : 'bg-slate-800/80'
                        }`}
                        style={
                          isActive
                            ? {
                                color: feature.color
                              }
                            : undefined
                        }
                      >

                        <Icon
                          className="h-5 w-5"
                          strokeWidth={1.7}
                        />

                      </div>

                      <div className="min-w-0 flex-1">

                        <p
                          className={`text-xs font-semibold ${
                            isActive
                              ? 'text-white'
                              : 'text-slate-300'
                          }`}
                        >

                          {feature.title}

                        </p>

                        <p className="mt-1 text-[10px] leading-relaxed text-slate-500">

                          {feature.description}

                        </p>

                      </div>

                      <ChevronRight
                        className={`hidden h-3.5 w-3.5 shrink-0 transition-transform lg:block ${
                          isActive
                            ? ''
                            : 'opacity-0 group-hover:opacity-100'
                        }`}
                      />

                    </button>

                  )

                })}

              </nav>

            </div>

            {/* Learning Workflow Card */}
            <div className="hidden space-y-4 rounded-2xl border border-indigo-500/15 bg-gradient-to-br from-indigo-950/25 to-slate-900/60 p-5 lg:block">

              <div className="flex items-center gap-2">

                <Zap className="h-4 w-4 text-indigo-300" />

                <h3 className="text-xs font-semibold text-slate-200">

                  Your learning flow

                </h3>

              </div>

              <div className="space-y-4">

                {[
                  {
                    number: '01',
                    label: 'Add learning materials',
                    description: 'Build your knowledge base'
                  },
                  {
                    number: '02',
                    label: 'Generate model papers',
                    description: 'Practice what you learned'
                  },
                  {
                    number: '03',
                    label: 'Review your feedback',
                    description: 'Improve your weak areas'
                  }
                ].map((step) => (

                  <div
                    key={step.number}
                    className="flex items-start gap-3"
                  >

                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-indigo-500/20 bg-indigo-500/10 text-[10px] font-semibold text-indigo-300">

                      {step.number}

                    </div>

                    <div>

                      <p className="text-xs font-medium text-slate-300">

                        {step.label}

                      </p>

                      <p className="mt-1 text-[10px] leading-relaxed text-slate-500">

                        {step.description}

                      </p>

                    </div>

                  </div>

                ))}

              </div>

            </div>

          </aside>

          {/* ====================================== */}
          {/* MAIN CONTENT PANEL                     */}
          {/* ====================================== */}

          <main className="min-w-0">

            <section className="relative overflow-hidden rounded-[24px] border border-slate-800 bg-slate-900/70 shadow-xl">

              {/* Colored Top Accent */}
              <div
                className="absolute inset-x-0 top-0 h-0.5 transition-colors duration-500"
                style={{
                  background:
                    `linear-gradient(90deg, ${selected.color}, ${selected.color}10, transparent)`
                }}
              />

              {/* Panel Header */}
              <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 p-5 sm:p-7">

                <div className="flex items-start gap-4">

                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-colors duration-300"
                    style={{
                      backgroundColor:
                        `${selected.color}12`,
                      borderColor:
                        `${selected.color}25`,
                      color: selected.color
                    }}
                  >

                    <ActiveIcon
                      className="h-6 w-6"
                      strokeWidth={1.7}
                    />

                  </div>

                  <div>

                    <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">

                      {selected.heading}

                    </h2>

                    <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-slate-400 sm:text-sm">

                      {selected.subtitle}

                    </p>

                  </div>

                </div>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-semibold"
                  style={{
                    color: selected.color,
                    borderColor:
                      `${selected.color}25`,
                    backgroundColor:
                      `${selected.color}08`
                  }}
                >

                  {active === 'resources' ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Ready to use
                    </>
                  ) : active === 'papers' ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Ready to generate
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Live Diagnostics
                    </>
                  )}
                </span>

              </header>

              {/* Resource Management */}
              {active === 'resources' && (

                <div className="p-5 sm:p-7">

                  <SubjectResources subject={subject} lesson={lesson} />

                </div>

              )}

              {/* AI Model Papers */}
              {active === 'papers' && (

                <div className="p-5 sm:p-7">
                  <SubjectAiPaperGenerator subject={subject} lesson={lesson} />
                </div>

              )}

              {/* Diagnostic Feedback */}
              {active === 'feedback' && (
                <div className="space-y-6 p-5 sm:p-7">
                  <SubjectDiagnosticFeedback subject={subject} lesson={lesson} onOpenPapers={() => setActive('papers')} />
                </div>
              )}

              {active === 'agent' && (
                <div className="p-5 sm:p-7">
                  <SubjectLearningAgent subject={subject} lesson={lesson} />
                </div>
              )}

              {active === 'map' && <div className="p-5 sm:p-7"><LessonConceptMap lesson={lesson} /></div>}

            </section>

            {/* Workspace Footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-slate-600">

              <div className="flex items-center gap-2">

                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />

                Powered by NeuroLearn AI

              </div>

              <span>

                Your subject. Your pace. Your progress.

              </span>

            </div>

          </main>

        </div>
        )}

      </div>

    </div>
  )
}
