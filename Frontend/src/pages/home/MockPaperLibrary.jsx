import React, { useRef, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, FileText, X, CheckCircle2 } from 'lucide-react'
import { mockPapers } from './mockPapers.js'
import { useConfirm } from '../../components/ui/confirm-dialog.jsx'

export function MockPaperLibrary({ subject, onClose }) {
  const confirm = useConfirm()
  const dialog = useRef(null)
  const [paper, setPaper] = useState(null)
  const [answers, setAnswers] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const papers = mockPapers[subject.id] || []
  useEffect(() => { const el = dialog.current; el.showModal(); return () => { if (el.open) el.close() } }, [])
  const start = (item) => { setPaper(item); setAnswers({}); setSubmitted(false); dialog.current.scrollTop = 0 }
  const confirmDiscard = async () => {
    if (!paper || submitted || !Object.keys(answers).length) return true
    return confirm({
      title: 'Discard attempt?',
      description: 'Your current answers for this practice paper will be lost.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep working',
      variant: 'warning',
    })
  }
  const back = async () => { if (await confirmDiscard()) setPaper(null) }
  const close = async () => { if (await confirmDiscard()) onClose() }
  const score = paper?.questions.filter(q => answers[q.id] === q.answer).length || 0
  return (
    <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-3xl border border-indigo-500/30 bg-slate-950 p-0 text-slate-100 shadow-2xl backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm" aria-labelledby="mock-title">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-800 bg-slate-950/95 p-6 backdrop-blur">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-sky-400">Demo question bank · {subject.code}</p><h2 id="mock-title" className="mt-2 text-xl font-semibold text-white sm:text-2xl">{subject.title}</h2><p className="mt-1 text-xs text-slate-400">Original sample questions, not official past papers.</p></div>
        <button type="button" onClick={close} aria-label="Close paper library" className="rounded-xl p-2 text-slate-400 hover:bg-slate-800"><X size={20}/></button>
      </header>
      <div className="space-y-5 p-6">
        {!paper ? <><h3 className="font-semibold">Available model papers</h3>{papers.map(item => <article key={item.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-indigo-500/50"><div className="rounded-xl bg-indigo-500/15 p-3 text-indigo-300"><FileText size={24}/></div><div className="flex-1"><h4 className="font-semibold">{item.title}</h4><p className="mt-1 text-xs text-slate-400">{item.difficulty} · {item.questions.length} MCQs · Suggested {item.minutes} min</p></div><button type="button" onClick={() => start(item)} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-500">Start paper <ArrowRight size={16}/></button></article>)}<div className="rounded-xl border border-slate-800 p-4 text-sm text-slate-400"><BookOpen className="mr-2 inline text-sky-400" size={16}/> Study tip: review the correct answers after each attempt.</div></> : <>
          <button type="button" onClick={back} className="flex items-center gap-2 text-sm text-indigo-300"><ArrowLeft size={16}/> Back to papers</button>
          <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/10 p-5"><h3 className="text-xl font-semibold">{paper.title}</h3><p className="mt-2 text-sm text-slate-400">{submitted ? `Result: ${score}/${paper.questions.length} · ${Math.round(score / paper.questions.length * 100)}%` : `${Object.keys(answers).length}/${paper.questions.length} answered · Untimed practice`}</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all" style={{width:`${(submitted ? score : Object.keys(answers).length)/paper.questions.length*100}%`}}/></div></div>
          {paper.questions.map((q,i) => <fieldset key={q.id} disabled={submitted} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"><legend className="px-2 text-xs font-semibold text-sky-300">Question {i+1}</legend><p className="font-medium">{q.question}</p>{q.options.map((option,j) => <label key={j} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${submitted && j===q.answer?'border-emerald-500/50 bg-emerald-500/10':submitted && answers[q.id]===j?'border-rose-500/50 bg-rose-500/10':answers[q.id]===j?'border-indigo-500 bg-indigo-500/15':'border-slate-700 bg-slate-950 hover:border-indigo-400'}`}><input type="radio" name={`${paper.id}-${q.id}`} checked={answers[q.id]===j} onChange={()=>setAnswers(old=>({...old,[q.id]:j}))} className="accent-indigo-500"/><span>{String.fromCharCode(65+j)}. {option}</span></label>)}{submitted && <p className="flex items-start gap-2 text-sm text-emerald-300"><CheckCircle2 size={16} className="shrink-0"/>{q.explanation}</p>}</fieldset>)}
          {!submitted ? <button type="button" disabled={Object.keys(answers).length!==paper.questions.length} onClick={()=>{setSubmitted(true);dialog.current.scrollTop=0}} className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 p-3 font-semibold disabled:opacity-40">Submit paper</button> : <button type="button" onClick={()=>start(paper)} className="w-full rounded-xl bg-indigo-600 p-3 font-semibold">Try again</button>}
        </>}
      </div>
    </dialog>
  )
}
