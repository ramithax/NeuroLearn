import React, { useState } from 'react'
import {
  Sparkles,
  Send,
  Loader2,
  BookOpen,
  CheckCircle,
  HelpCircle,
  FileQuestion,
  FileText,
  AlertCircle
} from 'lucide-react'
import { aiApi } from '../../services/api'

function mapSubjectName(name) {
  if (!name) return 'Physics'
  const lower = String(name).toLowerCase()
  if (lower.includes('phys')) return 'Physics'
  if (lower.includes('chem')) return 'Chemistry'
  if (lower.includes('bio')) return 'Biology'
  if (lower.includes('math') || lower.includes('comb')) return 'Combined Mathematics'
  if (lower.includes('ict') || lower.includes('comp') || lower.includes('tech')) return 'ICT'
  if (lower.includes('econ')) return 'Economics'
  if (lower.includes('bus')) return 'Business Studies'
  if (lower.includes('acc')) return 'Accounting'
  if (lower.includes('eng')) return 'English'
  if (lower.includes('sin')) return 'Sinhala'
  if (lower.includes('tam')) return 'Tamil'
  if (lower.includes('hist')) return 'History'
  if (lower.includes('geo')) return 'Geography'
  return 'Physics'
}

export const SubjectAiPapers = ({ subject }) => {
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState('paper') // 'paper' or 'explain'
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState(null)
  const [error, setError] = useState('')
  const [serverSources, setServerSources] = useState([])
  const [checkingSources, setCheckingSources] = useState(true)

  React.useEffect(() => {
    let cancelled = false
    aiApi.listKnowledgeSources()
      .then((docs) => {
        if (!cancelled && Array.isArray(docs)) {
          const targetSub = mapSubjectName(subject?.name)
          const matched = docs.filter((d) =>
            d.subject?.toLowerCase() === targetSub.toLowerCase() ||
            d.title?.toLowerCase().includes(targetSub.toLowerCase())
          )
          setServerSources(matched)
        }
      })
      .catch((err) => console.warn('Could not check knowledge sources:', err.message))
      .finally(() => {
        if (!cancelled) setCheckingSources(false)
      })
    return () => { cancelled = true }
  }, [subject?.name])

  const handleGenerate = async (e) => {
    e?.preventDefault()
    const activeSubject = subject?.name || 'Physics'
    const subjectName = mapSubjectName(activeSubject)
    const questionText = prompt.trim() || (mode === 'paper'
      ? `Generate 3 practice model questions with detailed marking criteria for ${activeSubject} based strictly on the uploaded resource book.`
      : `Explain the fundamental core principles and key units for ${activeSubject} based strictly on the uploaded resource book.`)

    setLoading(true)
    setError('')
    setResponse(null)

    try {
      if (mode === 'explain') {
        const res = await aiApi.explain({
          concept: questionText,
          subject: subjectName,
          medium: 'en'
        })
        setResponse({
          content: res.explanation || res.answer || JSON.stringify(res),
          citations: res.citations || res.sources || []
        })
      } else {
        const res = await aiApi.chat({
          question: questionText,
          task_type: 'chat',
          subject: subjectName,
          medium: 'en'
        })
        setResponse({
          content: res.response || res.answer || res.text || JSON.stringify(res),
          citations: res.citations || res.sources || []
        })
      }
    } catch (err) {
      setError(err.message || 'Failed to connect to AI API. Ensure the AI service is running.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-sky-500/25 bg-sky-950/20 p-5">
        <div className="flex items-center gap-2 text-sky-300 font-semibold text-sm mb-1">
          <Sparkles className="h-4 w-4" />
          AI Exam Paper & Explanation Generator
        </div>
        <p className="text-xs text-slate-400">
          Generates exam-style questions or in-depth concept explanations grounded on your uploaded syllabus and textbooks.
        </p>

        {serverSources.length > 0 ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>
              Connected to <strong>{serverSources[0].title}</strong> ({serverSources[0].page_count || 0} pages indexed in Supabase OCR).
            </span>
          </div>
        ) : !checkingSources ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              No resource books synced to AI server yet for {subject?.name || 'Physics'}. Go to <strong>Upload Resources</strong> tab and click <strong>'Sync to AI Server'</strong> on your uploaded PDF.
            </span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode('paper')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'paper'
                ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Practice Model Questions
          </button>
          <button
            type="button"
            onClick={() => setMode('explain')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'explain'
                ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Curriculum Concept Explainer
          </button>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              mode === 'paper'
                ? `e.g. Generate 3 short questions on Cell Division with answer scheme...`
                : `e.g. Explain Mitosis vs Meiosis with key differences...`
            }
            disabled={loading}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 transition shadow-lg shadow-sky-600/20 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Generate
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {response && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
              <FileQuestion className="h-4 w-4" />
              Generated {mode === 'paper' ? 'Practice Questions' : 'Concept Explanation'}
            </div>
            <span className="text-xs text-slate-500">Subject: {subject.name}</span>
          </div>

          <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
            {response.content}
          </div>

          {response.citations && response.citations.length > 0 && (
            <div className="mt-4 rounded-xl border border-indigo-500/25 bg-indigo-950/20 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300 mb-2">
                <BookOpen className="h-3.5 w-3.5" />
                Grounded Citations from Uploaded Knowledge Base
              </div>
              <ul className="space-y-1 text-xs text-slate-400">
                {response.citations.map((cite, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <span className="text-indigo-400">•</span>
                    <span>{cite.title || cite.source || 'Curriculum Reference'} (Page {cite.page_number || cite.page || 'N/A'})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export const SubjectAiFeedback = ({ subject }) => {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [error, setError] = useState('')

  const handleEvaluate = async (e) => {
    e.preventDefault()
    if (!answer.trim()) return

    setLoading(true)
    setError('')
    setFeedback(null)

    try {
      const subjectName = mapSubjectName(subject?.name || 'Physics')
      const markingPrompt = `Question: ${question.trim() || 'General subject concept'}\nStudent Answer: ${answer.trim()}\n\nPlease mark and evaluate this answer against standard curriculum criteria. Provide:\n1. Marks awarded (e.g. out of 10)\n2. Key strengths\n3. Missing points or misconceptions\n4. Diagnostic guidance for improvement.`

      const res = await aiApi.chat({
        question: markingPrompt,
        task_type: 'marking',
        subject: subjectName,
        medium: 'en'
      })

      setFeedback(res.response || res.answer || JSON.stringify(res))
    } catch (err) {
      setError(err.message || 'Failed to connect to AI Marking service.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-rose-500/25 bg-rose-950/20 p-5">
        <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm mb-1">
          <CheckCircle className="h-4 w-4" />
          AI Diagnostic Marking & Feedback
        </div>
        <p className="text-xs text-slate-400">
          Enter an exam question and your written response to receive immediate rubric-aligned diagnostic evaluation, point-by-point marking, and tips to improve.
        </p>

        <form onSubmit={handleEvaluate} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Exam Question or Prompt
            </label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Explain how enzymes catalyze biochemical reactions."
              disabled={loading}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Your Written Answer
            </label>
            <textarea
              rows={4}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your answer here..."
              required
              disabled={loading}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm text-white placeholder:text-slate-500 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !answer.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 transition shadow-lg shadow-rose-600/20 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Evaluating Answer...
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4" />
                Evaluate My Answer
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
              <FileText className="h-4 w-4" />
              Diagnostic Evaluation Report
            </div>
            <span className="text-xs text-slate-500">Subject: {subject.name}</span>
          </div>

          <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
            {feedback}
          </div>
        </div>
      )}
    </div>
  )
}
