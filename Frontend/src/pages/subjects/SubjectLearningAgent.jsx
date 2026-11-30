import React, { useEffect, useState } from 'react'
import { Bot, Play, LoaderCircle, BookOpen, Sparkles, CircleDot } from 'lucide-react'
import { api } from '../../services/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { listSubjectResources } from './SubjectResources.jsx'

export function SubjectLearningAgent({ subject, lesson }) {
  const { user } = useAuth()
  const [resources, setResources] = useState([])
  const [resourceId, setResourceId] = useState('')
  const [medium, setMedium] = useState('en')
  const [topic, setTopic] = useState('')
  const [goal, setGoal] = useState('explain_and_practice')
  const [run, setRun] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    listSubjectResources(user?.id ?? user?.email, subject?.id, lesson?.id)
      .then(items => {
        if (active) {
          setResources(items)
          setResourceId(current => items.some(item => item.id === current) ? current : items[0]?.id || '')
        }
      })
      .catch(e => active && setError(e.message || 'Could not load subject resources.'))
    return () => { active = false }
  }, [user?.id, user?.email, subject?.id, lesson?.id])

  async function start() {
    if (!topic.trim() || !resourceId) return
    setBusy(true); setError(''); setRun(null)
    try {
      const resource = resources.find(item => item.id === resourceId)
      const form = new FormData()
      form.set('subject_id', subject.id)
      if (lesson?.id) form.set('lesson_id', lesson.id)
      form.set('topic', topic.trim())
      form.set('goal', goal)
      form.set('medium', medium)
      form.set('resource_title', resource.name)
      if (resource.kind === 'text') form.set('resource_text', resource.text || '')
      else form.set('resource_file', new File([resource.blob], resource.name, { type: 'application/pdf' }))
      const result = await api.runLearningAgent(form)
      setRun(result)
      if (goal !== 'practice') api.recordLearningActivity({ activity_type: 'requested_explanation', subject_id: subject.id, lesson_id: lesson?.id || null, topic: topic.trim() }).catch(() => {})
    }
    catch (e) { setError(e.message || 'Agent run failed.') }
    finally { setBusy(false) }
  }

  return <div className="space-y-6">
    <div className="rounded-2xl border border-violet-400/20 bg-violet-500/5 p-5 sm:p-7">
      <div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-violet-400/10 p-3 text-violet-300"><Bot /></span><div><h3 className="font-semibold text-white">{lesson?.title || 'Learning Agent'}</h3><p className="text-sm text-slate-400">Choose a saved lesson document and topic. The model selects the next learning action using that document’s content.</p></div></div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-5">
        <input value={topic} onChange={e => setTopic(e.target.value)} placeholder="Topic, e.g. photosynthesis" className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-violet-400" />
        <select value={resourceId} onChange={e => setResourceId(e.target.value)} className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white"><option value="">Select a document</option>{resources.map(r => <option key={r.id} value={r.id}>{r.name} · {r.category}</option>)}</select>
        <select value={medium} onChange={e => setMedium(e.target.value)} className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white"><option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option></select>
        <select value={goal} onChange={e => setGoal(e.target.value)} className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white"><option value="explain_and_practice">Explain and practice</option><option value="explain">Explain</option><option value="practice">Practice</option></select>
        <button onClick={start} disabled={busy || !topic.trim() || !resourceId} className="inline-flex min-w-0 w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4"/>}{busy ? 'Agent running' : 'Run agent'}</button>
      </div>
      {!resources.length && <p className="mt-3 text-xs text-amber-300">Upload a document under this lesson’s Resources first. It will appear here to select.</p>}
      {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
    </div>
    {run && <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-5 sm:p-7">
      <div className="flex items-center gap-2 text-sm font-semibold text-violet-200"><Sparkles className="h-4 w-4"/>Agent decision trace</div>
      <p className={`text-xs ${run.decision_source === 'model' ? 'text-emerald-300' : 'text-amber-300'}`}>{run.decision_source === 'model' ? 'Actions selected by the configured language model.' : 'Fallback decision policy active. Configure a hosted model to demonstrate model-selected actions.'}</p>
      <ol className="space-y-3">{run.trace.map((step, i) => <li key={i} className="flex gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3"><CircleDot className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300"/><div><p className="text-sm font-medium capitalize text-white">{i + 1}. {step.action}</p><p className="text-xs text-slate-400">{step.reason}</p>{step.result && <p className="mt-1 text-xs text-slate-500">{JSON.stringify(step.result)}</p>}</div></li>)}</ol>
      {run.sources?.length > 0 && <div><h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white"><BookOpen className="h-4 w-4"/>Retrieved curriculum evidence</h4>{run.sources.map((s,i)=><p key={i} className="mb-2 rounded-lg bg-slate-900 p-3 text-xs text-slate-300">{s.document}, p. {s.page}: {s.excerpt}</p>)}</div>}
      {run.explanation && <div className="rounded-xl border border-sky-400/15 bg-sky-400/5 p-4"><h4 className="mb-2 text-sm font-semibold text-sky-200">Explanation</h4><p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{run.explanation}</p></div>}
      {run.practice && <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-4"><h4 className="mb-2 text-sm font-semibold text-emerald-200">Practice question</h4><p className="text-sm text-slate-200">{run.practice.text}</p>{run.practice.options?.map((o,i)=><p key={i} className="mt-1 text-xs text-slate-400">{String.fromCharCode(65+i)}. {o}</p>)}</div>}
      {!run.sources?.length && <p className="text-xs text-amber-300">No saved course material was retrieved. Add material for grounded evidence.</p>}
    </div>}
  </div>
}
