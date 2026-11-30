import React from 'react'

import {
  Sparkles,
  GraduationCap,
  BookOpen,
  ArrowDownRight
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext.jsx'
import { SubjectsPage } from '../subjects/SubjectsPage.jsx'
import { StudentMasteryPanel } from './StudentMasteryPanel.jsx'
import { StudentTuitionClasses } from './StudentTuitionClasses.jsx'
import { CompanionDashboardCard } from '../companion/CompanionDashboardCard.jsx'

export const DashboardPage = ({
  onNavigate,
  onOpenSubject
}) => {

  const { user } = useAuth()

  const firstName =
    user?.full_name?.trim().split(/\s+/)[0] || 'Student'

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-slate-950 text-slate-100">

      {/* Ambient Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">

        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/10 blur-[140px]" />

        <div className="absolute top-60 -right-40 h-96 w-96 rounded-full bg-sky-500/5 blur-[140px]" />

        <div className="absolute bottom-0 -left-40 h-96 w-96 rounded-full bg-purple-600/5 blur-[140px]" />

      </div>

      <div className="relative mx-auto w-full max-w-7xl space-y-10 px-5 py-8 sm:px-8 sm:py-10 lg:px-10">

        {/* Dashboard Heading */}
        <div className="flex flex-wrap items-center justify-between gap-4">

          <div className="space-y-1">

            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">

              <span>Workspace</span>

              <span>/</span>

              <span className="text-indigo-300">
                Dashboard
              </span>

            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Learning Dashboard
            </h1>

          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/5 px-4 py-2">

            <span className="relative flex h-2 w-2">

              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />

              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />

            </span>

            <span className="text-xs font-medium text-emerald-300">
              Workspace active
            </span>

          </div>

        </div>

        {/* Modern Welcome Banner */}
        <section className="relative isolate overflow-hidden rounded-[28px] border border-indigo-500/20 bg-gradient-to-br from-indigo-950/80 via-slate-900 to-sky-950/60 shadow-2xl shadow-indigo-950/20">

          {/* Background Grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.035]"
            style={{
              backgroundImage:
                'linear-gradient(#818cf8 1px, transparent 1px), linear-gradient(90deg, #818cf8 1px, transparent 1px)',
              backgroundSize: '32px 32px'
            }}
          />

          {/* Background Glow */}
          <div className="pointer-events-none absolute -right-10 -top-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-[100px]" />

          <div className="pointer-events-none absolute bottom-0 right-24 h-40 w-40 rounded-full bg-cyan-500/10 blur-[80px]" />

          {/* Banner Content */}
          <div className="relative grid min-h-[260px] items-center gap-8 p-7 sm:p-10 md:grid-cols-[1fr_280px]">

            <div className="z-10 space-y-5">

              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-200">

                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />

                Your personal learning space

              </div>

              <div className="space-y-2">

                <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">

                  Welcome back,

                  <span className="mt-1 block bg-gradient-to-r from-sky-300 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                    {firstName}.
                  </span>

                </h2>

                <p className="max-w-md text-sm leading-relaxed text-slate-400 sm:text-base">
                  Build your knowledge, organize your study
                  materials and prepare smarter with your
                  AI-powered learning workspace.
                </p>

              </div>

              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('my-subjects')
                    ?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start'
                    })
                }
                className="group inline-flex items-center gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-4 py-2.5 text-sm font-semibold text-indigo-200 transition-all hover:bg-indigo-500/20"
              >

                <BookOpen className="h-4 w-4" />

                Explore my subjects

                <ArrowDownRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" />

              </button>

            </div>

            {/* Animated Decorative Illustration */}
            <div
              aria-hidden="true"
              className="relative hidden h-56 items-center justify-center md:flex"
            >

              <div className="absolute h-52 w-52 rounded-full bg-indigo-500/10 blur-3xl" />

              {/* Rotating Outer Ring */}
              <div className="absolute h-52 w-52 animate-[spin_24s_linear_infinite] rounded-full border border-dashed border-indigo-400/30 motion-reduce:animate-none">

                <div className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-cyan-400 shadow-[0_0_16px_#22d3ee]" />

                <div className="absolute bottom-3 right-8 h-2 w-2 rounded-full bg-purple-400 shadow-[0_0_12px_#a78bfa]" />

              </div>

              {/* Inner Orbital Ring */}
              <div className="absolute h-40 w-40 animate-[spin_18s_linear_infinite_reverse] rounded-full border border-sky-400/20 motion-reduce:animate-none">

                <div className="absolute bottom-0 left-1/2 h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_14px_#818cf8]" />

              </div>

              {/* Central Animated Icon */}
              <div className="relative flex h-28 w-28 animate-float-slow items-center justify-center rounded-[32px] border border-indigo-400/25 bg-gradient-to-br from-indigo-500/20 to-sky-500/10 shadow-[0_0_55px_rgba(99,102,241,0.18)] backdrop-blur-xl motion-reduce:animate-none">

                <GraduationCap
                  className="h-14 w-14 text-indigo-300"
                  strokeWidth={1.3}
                />

                <Sparkles className="absolute -right-4 -top-4 h-7 w-7 animate-pulse text-cyan-300 motion-reduce:animate-none" />

              </div>

            </div>

          </div>

        </section>

        <CompanionDashboardCard onConnect={() => onNavigate('companion')} />

        {/* Subject Management */}
        <section
          id="my-subjects"
          className="scroll-mt-24"
        >

          <SubjectsPage
            embedded={true}
            onNavigate={onNavigate}
            onOpenSubject={onOpenSubject}
          />

        </section>

        {/* Learning Mastery and Revision */}
        <StudentMasteryPanel />

        {/* Tuition Classes */}
        <StudentTuitionClasses />

        {/* Dashboard Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-600">

          <div className="flex items-center gap-2">

            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />

            Powered by NeuroLearn AI

          </div>

          <span>
            Learn smarter. Build your future.
          </span>

        </div>

      </div>

    </div>
  )
}
