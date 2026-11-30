import React from 'react'
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import { TeacherReviewQueue } from './TeacherReviewQueue.jsx'
import { TuitionClassManager } from './TuitionClassManager.jsx'

const teacherActions = [
  {
    title: 'Manage Subjects',
    description: 'Create and organize the subjects you teach, upload syllabus and materials, and create assessments.',
    icon: BookOpen,
    color: 'purple',
    page: 'subjects',
  },
]

const actionStyles = {
  purple: 'border-purple-500/25 bg-purple-950/20 text-purple-300 hover:border-purple-500/50',
}

export const TeacherDashboardPage = ({ onNavigate }) => {
  const { user } = useAuth()

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-950 px-5 py-10 text-slate-100 sm:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-7xl space-y-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-sky-500/25 bg-gradient-to-r from-sky-950/40 via-slate-900 to-indigo-950/40 p-6 shadow-xl sm:flex-row sm:items-center sm:p-8 lg:col-span-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300">
                <Sparkles className="h-3.5 w-3.5" />
                Teacher Dashboard
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Welcome, {user?.full_name}!
              </h1>
              <p className="text-sm text-slate-400">Manage learning content, assessments, and student feedback.</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-sky-500/30 bg-slate-900/90 px-4 py-2 text-xs font-medium text-slate-300">
              <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-sky-400" />
              Teacher Account Active
            </div>
          </div>

          <div className="lg:col-span-4">
            {teacherActions.map(({ title, description, icon: Icon, color, page }) => (
              <button
                key={title}
                type="button"
                onClick={() => onNavigate?.(page)}
                className={`flex h-full w-full flex-col justify-between gap-3 rounded-3xl border p-6 text-left transition cursor-pointer hover:-translate-y-0.5 ${actionStyles[color]}`}
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/25 bg-current/10">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-white">{title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold">
                  Open
                  <ArrowRight className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </div>

        <TeacherReviewQueue />

        <TuitionClassManager />
      </div>
    </div>
  )
}
