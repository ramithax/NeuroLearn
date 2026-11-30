import React, { useEffect, useState } from 'react'
import { AlertTriangle, BrainCircuit, Loader2, Sparkles, Target } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api.js'

const LEVEL_STYLES = {
  weak: 'border-rose-500/25 bg-rose-500/10 text-rose-200',
  developing: 'border-amber-500/25 bg-amber-500/10 text-amber-200',
  strong: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
}

export function StudentLearningGapPanel({ subject, lesson, onOpenPapers }) {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [adaptiveResult, setAdaptiveResult] = useState(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    api.getLearningGaps(subject.id, lesson?.id)
      .then((data) => { if (active) setReport(data) })
      .catch((err) => { if (active) toast.error(err.message || 'Could not load your learning-gap report.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [subject.id, lesson?.id])

  async function createPractice() {
    setGenerating(true)
    setAdaptiveResult(null)
    try {
      const result = await api.generateAdaptivePractice(subject.id, lesson?.id)
      setAdaptiveResult(result)
      toast.success(`Created “${result.paper.title}”.`)
    } catch (err) {
      toast.error(err.message || 'Could not create targeted practice.')
    } finally {
      setGenerating(false)
    }
  }

  const hasPracticeTargets = report?.topics?.some((topic) => topic.level !== 'strong')

  return (
    <section className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.04] p-5 sm:p-6" aria-labelledby="learning-gap-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-violet-200">
            <BrainCircuit className="h-5 w-5" />
            <h3 id="learning-gap-title" className="font-semibold">Your learning gaps</h3>
          </div>
          <p className="max-w-2xl text-sm text-slate-400">
            See which tagged topics need work and which answer patterns may signal a misconception.
          </p>
        </div>
        <button
          type="button"
          onClick={createPractice}
          disabled={loading || generating || !hasPracticeTargets}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {generating ? 'Creating practice…' : 'Generate 5 targeted questions'}
        </button>
      </div>

      {loading ? (
        <p className="mt-5 text-sm text-slate-400">Analyzing your submitted answers…</p>
      ) : report?.topics?.length ? (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {report.topics.map((topic) => (
            <article key={topic.topic} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <Target className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                  <div>
                    <h4 className="font-medium text-white">{topic.topic}</h4>
                    <p className="mt-1 text-xs text-slate-400">{topic.diagnosis}</p>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${LEVEL_STYLES[topic.level] || LEVEL_STYLES.developing}`}>
                  {topic.accuracy}% · {topic.level}
                </span>
              </div>
              <p className="mt-3 text-xs text-slate-500">Based on {topic.attempted_questions} objective answer{topic.attempted_questions === 1 ? '' : 's'}.</p>
              {topic.misconceptions?.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {topic.misconceptions.map((item) => (
                    <li key={item.description} className="flex gap-2 text-xs text-amber-200/90">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{item.description}{item.occurrences > 1 ? ` · seen ${item.occurrences} times` : ''}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
          Submit a topic-tagged multiple-choice assessment to get a topic-level diagnosis. Older questions without topic tags are grouped under their paper focus.
        </div>
      )}

      {report?.unmapped_answers > 0 && (
        <p className="mt-3 text-xs text-slate-500">{report.unmapped_answers} answer{report.unmapped_answers === 1 ? '' : 's'} used the paper focus because the question had no topic tag.</p>
      )}
      {adaptiveResult && (
        <div className="mt-5 rounded-xl border border-violet-400/20 bg-violet-500/5 p-4">
          <h4 className="font-semibold text-violet-100">Start with a short review</h4>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">{adaptiveResult.explanation}</p>
          {adaptiveResult.exercises?.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
              {adaptiveResult.exercises.map((exercise, index) => <li key={`${index}-${exercise}`}>{exercise}</li>)}
            </ul>
          )}
          <button type="button" onClick={onOpenPapers} className="mt-4 rounded-lg border border-violet-400/30 px-3 py-2 text-sm font-medium text-violet-100 hover:bg-violet-500/10">
            Open the 5-question assessment
          </button>
        </div>
      )}
      {report?.topics?.length > 0 && !hasPracticeTargets && (
        <p className="mt-4 text-sm text-emerald-300">Your tagged topics are currently strong. Complete another assessment to refresh your diagnosis.</p>
      )}
    </section>
  )
}
