import React from 'react'
import { ArrowUpRight, AudioLines, BrainCircuit, Sparkles } from 'lucide-react'

export function CompanionDashboardCard({ onConnect }) {
  return (
    <section className="relative isolate overflow-hidden rounded-[28px] border border-cyan-400/20 bg-gradient-to-br from-slate-900 via-indigo-950/80 to-slate-950 p-6 shadow-2xl shadow-indigo-950/25 sm:p-8">
      <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-200 shadow-lg shadow-cyan-950/40">
            <BrainCircuit size={34} strokeWidth={1.5} />
            <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
          </div>
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-cyan-300"><Sparkles size={14} /> Personal learning companion</div>
            <h2 className="text-2xl font-semibold text-white">Your AI Study Buddy</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">A friendly tutor that remembers your goals, learns from your practice results, and helps you choose what to study next.</p>
            <span className="mt-3 inline-flex items-center gap-2 text-xs text-slate-400"><AudioLines size={14} className="text-cyan-300" /> Text chat ready · Voice available with your consent</span>
          </div>
        </div>
        <button type="button" onClick={onConnect} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-cyan-300">
          Connect with AI Companion <ArrowUpRight size={17} />
        </button>
      </div>
    </section>
  )
}
