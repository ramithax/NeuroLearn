import React, { useEffect, useState } from 'react'
import { Check, Copy, Eye, EyeOff, KeyRound, Pencil, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api.js'
import { useConfirm } from '../../components/ui/confirm-dialog.jsx'

const field = 'h-11 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white outline-none focus:border-indigo-400'

export function TuitionClassManager() {
  const confirm = useConfirm()
  const [subjects, setSubjects] = useState([])
  const [classes, setClasses] = useState([])
  const [papersByClass, setPapersByClass] = useState({})
  const [paperSelection, setPaperSelection] = useState({})
  const [form, setForm] = useState({ subject_id: '', name: '', enrollment_password: '' })
  const [creatingNewSubject, setCreatingNewSubject] = useState(false)
  const [newSubjectName, setNewSubjectName] = useState('')
  const [credentials, setCredentials] = useState(null)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editingClass, setEditingClass] = useState('')
  const [editValues, setEditValues] = useState({ name: '', enrollment_password: '' })
  const [showEditPassword, setShowEditPassword] = useState(false)
  const [copiedCodeId, setCopiedCodeId] = useState('')

  async function copyClassCode(id, code) {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCodeId(id)
      toast.success(`Class ID ${code} copied`)
      window.setTimeout(() => setCopiedCodeId(current => (current === id ? '' : current)), 1800)
    } catch {
      toast.info(`Class ID: ${code}`)
    }
  }

  async function load() {
    try {
      const [subjectRows, classRows] = await Promise.all([api.get('/subjects'), api.get('/tuition/classes/teacher')])
      setSubjects(subjectRows)
      setClasses(classRows)
      setForm(value => ({ ...value, subject_id: value.subject_id || subjectRows[0]?.id || '' }))
      const paperRows = await Promise.all(classRows.map(async tuition => [tuition.id, await api.listModelPapers(tuition.subject_id)]))
      setPapersByClass(Object.fromEntries(paperRows))
      setPaperSelection(current => Object.fromEntries(paperRows.map(([id, papers]) => [id, current[id] || papers[0]?.id || ''])))
    } catch (error) { toast.error(error.message) }
  }
  useEffect(() => { load() }, [])
  useEffect(() => {
    if (!passwordVisible) return undefined
    const timer = window.setTimeout(() => setPasswordVisible(false), 15000)
    return () => window.clearTimeout(timer)
  }, [passwordVisible, credentials])

  async function createClass(event) {
    event.preventDefault(); setCredentials(null); setBusy(true)
    try {
      let subjectId = form.subject_id
      const useCustomSubject = !subjects.length || creatingNewSubject
      if (useCustomSubject) {
        const trimmedSubject = newSubjectName.trim()
        if (trimmedSubject.length < 2) {
          toast.error('Enter a subject name with at least 2 characters.')
          setBusy(false)
          return
        }
        const existing = subjects.find(
          subject => subject.name.trim().toLowerCase() === trimmedSubject.toLowerCase()
        )
        if (existing) {
          subjectId = existing.id
        } else {
          const createdSubject = await api.post('/subjects', {
            name: trimmedSubject,
            color: '#6366f1',
          })
          subjectId = createdSubject.id
        }
      }
      if (!subjectId) {
        toast.error('Select or enter a subject first.')
        setBusy(false)
        return
      }
      const created = await api.post('/tuition/classes', {
        ...form,
        subject_id: subjectId,
      })
      setCredentials({ ...created, password: form.enrollment_password })
      setPasswordVisible(false)
      setCreatingNewSubject(false)
      setNewSubjectName('')
      setForm({ subject_id: subjectId, name: '', enrollment_password: '' })
      toast.success(`Class ${created.name} created`)
      await load()
    } catch (error) { toast.error(error.message) }
    finally { setBusy(false) }
  }

  async function publish(event, tuition) {
    event.preventDefault()
    const paperId = paperSelection[tuition.id]
    if (!paperId) return
    try {
      const result = await api.post(`/tuition/classes/${tuition.id}/papers/${paperId}`, {})
      toast.success(`${result.title} is now available to students in ${tuition.name}.`); await load()
    } catch (error) { toast.error(error.message) }
  }

  async function saveClass(event, tuition) {
    event.preventDefault()
    const payload = { name: editValues.name.trim() }
    if (editValues.enrollment_password) payload.enrollment_password = editValues.enrollment_password
    try {
      await api.patch(`/tuition/classes/${tuition.id}`, payload)
      if (payload.enrollment_password) {
        setCredentials({ ...tuition, name: payload.name, password: payload.enrollment_password })
        setPasswordVisible(false)
      }
      setEditingClass('')
      setShowEditPassword(false)
      toast.success(`Class ${payload.name} updated.`)
      await load()
    } catch (error) { toast.error(error.message) }
  }

  async function removeClass(tuition) {
    const confirmed = await confirm({
      title: 'Delete class?',
      description: `Delete "${tuition.name}"? Enrollments will be removed and papers unpublished. Subject resources and student attempts will be kept.`,
      confirmLabel: 'Delete class',
      variant: 'danger',
    })
    if (!confirmed) return
    try {
      await api.delete(`/tuition/classes/${tuition.id}`)
      toast.success(`${tuition.name} deleted.`); await load()
    } catch (error) { toast.error(error.message) }
  }

  return <section className="space-y-7 rounded-3xl border border-slate-700/80 bg-slate-900/70 p-5 shadow-xl sm:p-7">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-300">Teacher tools</p>
      <h2 className="mt-1 text-xl font-semibold text-white">Tuition classes</h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">Create classes, share enrollment credentials, and publish practice papers for each class.</p>
    </header>

    <div className="rounded-2xl border border-indigo-500/20 bg-slate-950/70 p-4 sm:p-5">
      <div className="mb-4"><h3 className="font-semibold text-white">Create a class</h3><p className="mt-1 text-xs text-slate-400">Choose a subject and set the password students will use with their class ID.</p></div>
      <form onSubmit={createClass} className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1.2fr_1fr_auto]">
        {!subjects.length || creatingNewSubject ? (
          <div className="flex min-w-0 gap-2">
            <input
              aria-label="Subject name"
              className={field}
              required
              minLength={2}
              maxLength={100}
              placeholder="Subject name, e.g. Biology"
              value={newSubjectName}
              onChange={event => setNewSubjectName(event.target.value)}
            />
            {subjects.length > 0 && (
              <button
                type="button"
                onClick={() => { setCreatingNewSubject(false); setNewSubjectName('') }}
                className="shrink-0 rounded-xl border border-slate-700 px-3 text-xs text-slate-300 hover:bg-slate-800"
              >
                List
              </button>
            )}
          </div>
        ) : (
          <select
            aria-label="Subject"
            className={field}
            required
            value={form.subject_id}
            onChange={event => {
              if (event.target.value === '__new__') {
                setCreatingNewSubject(true)
                setNewSubjectName('')
              } else {
                setForm({ ...form, subject_id: event.target.value })
              }
            }}
          >
            <option value="">Select a subject…</option>
            {subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
            <option value="__new__">+ New subject…</option>
          </select>
        )}
        <input className={field} required minLength={2} placeholder="Class name, e.g. Biology · March" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })}/>
        <input className={field} required minLength={6} placeholder="Enrollment password" value={form.enrollment_password} onChange={event => setForm({ ...form, enrollment_password: event.target.value })}/>
        <button disabled={busy} className="h-11 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50">{busy ? 'Creating…' : 'Create class'}</button>
      </form>
      {credentials && (
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
          <div>
            <p className="text-sm font-semibold text-emerald-200">Enrollment credentials · {credentials.name}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-emerald-100">
              <span className="inline-flex items-center gap-2">
                Class ID: <code className="select-all rounded bg-emerald-950/60 px-2 py-0.5 font-mono font-bold tracking-wider">{credentials.code}</code>
                <button
                  type="button"
                  onClick={() => void copyClassCode(`cred-${credentials.id}`, credentials.code)}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300/20 px-2 py-0.5 text-xs hover:bg-emerald-300/10"
                >
                  {copiedCodeId === `cred-${credentials.id}` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedCodeId === `cred-${credentials.id}` ? 'Copied' : 'Copy'}
                </button>
              </span>
              <span className="inline-flex items-center gap-2">
                Password: <strong className="select-all font-mono">{passwordVisible ? credentials.password : '••••••••'}</strong>
                <button
                  type="button"
                  onClick={() => setPasswordVisible(value => !value)}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300/20 px-2 py-0.5 text-xs font-medium hover:bg-emerald-300/10"
                >
                  {passwordVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {passwordVisible ? 'Hide' : 'Show'}
                </button>
              </span>
            </div>
            <p className="mt-2 text-xs text-emerald-100/70">The password hides automatically after 15 seconds.</p>
          </div>
          <button
            type="button"
            onClick={() => setCredentials(null)}
            aria-label="Dismiss credentials"
            className="rounded-lg p-1 text-emerald-200/70 hover:bg-emerald-300/10 hover:text-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>

    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3"><div><h3 className="font-semibold text-white">Your classes</h3><p className="mt-1 text-xs text-slate-400">Select and publish practice papers for each class.</p></div><span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400">{classes.length} classes</span></div>
      {!classes.length && <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">Create your first tuition class above.</div>}
      <div className="grid min-w-0 grid-cols-1 gap-4">
        {classes.map(tuition => <article key={tuition.id} className="min-w-0 space-y-4 rounded-2xl border border-slate-700 bg-slate-950/80 p-4 sm:p-5">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="min-w-0">
              <h4 className="font-semibold text-white">{tuition.name}</h4>
              <p className="mt-1 text-xs text-slate-400">{tuition.subject_name}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-10 items-center gap-2 rounded-xl border border-sky-500/25 bg-sky-500/5 px-3">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Class ID</span>
                <code className="select-all font-mono text-xs font-bold tracking-wider text-sky-200">{tuition.code}</code>
                <button
                  type="button"
                  onClick={() => void copyClassCode(tuition.id, tuition.code)}
                  title="Copy Class ID"
                  aria-label={`Copy Class ID ${tuition.code}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-sky-400/20 bg-sky-500/10 px-2 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/20"
                >
                  {copiedCodeId === tuition.id ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedCodeId === tuition.id ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = editingClass === tuition.id ? '' : tuition.id
                  setEditingClass(next)
                  setShowEditPassword(false)
                  setEditValues({ name: tuition.name, enrollment_password: '' })
                }}
                aria-expanded={editingClass === tuition.id}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                  editingClass === tuition.id
                    ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit / reset password</span>
              </button>
              <button
                type="button"
                title="Delete class"
                aria-label={`Delete ${tuition.name}`}
                onClick={() => removeClass(tuition)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-rose-500/25 bg-rose-500/5 text-rose-300 transition hover:bg-rose-500/15"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </header>

          {editingClass === tuition.id && (
            <form onSubmit={event => saveClass(event, tuition)} className="space-y-3 rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
                  <KeyRound className="h-4 w-4" />
                  <span>Edit class details &amp; reset enrollment password</span>
                </div>
                <button
                  type="button"
                  onClick={() => { setEditingClass(''); setShowEditPassword(false) }}
                  aria-label="Close edit form"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-300">
                  Class name
                  <input
                    className={`${field} mt-1.5`}
                    required
                    minLength={2}
                    value={editValues.name}
                    onChange={event => setEditValues({ ...editValues, name: event.target.value })}
                  />
                </label>
                <label className="text-xs text-slate-300">
                  New enrollment password <span className="text-slate-500">(optional)</span>
                  <div className="relative mt-1.5">
                    <input
                      className={`${field} pr-10`}
                      type={showEditPassword ? 'text' : 'password'}
                      minLength={6}
                      placeholder="Leave blank to keep current password"
                      value={editValues.enrollment_password}
                      onChange={event => setEditValues({ ...editValues, enrollment_password: event.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(value => !value)}
                      aria-label={showEditPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      {showEditPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500">
                  Save changes
                </button>
                <button
                  type="button"
                  onClick={() => { setEditingClass(''); setShowEditPassword(false) }}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {credentials?.id === tuition.id && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span className="font-semibold text-emerald-200">Updated password saved</span>
                <span>Class ID: <code className="select-all font-mono font-bold">{tuition.code}</code></span>
                <span className="inline-flex items-center gap-1.5">
                  Password: <strong className="select-all font-mono">{passwordVisible ? credentials.password : '••••••••'}</strong>
                  <button
                    type="button"
                    onClick={() => setPasswordVisible(value => !value)}
                    className="rounded border border-emerald-300/20 px-2 py-0.5 text-[11px] hover:bg-emerald-300/10"
                  >
                    {passwordVisible ? 'Hide' : 'Show'}
                  </button>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCredentials(null)}
                aria-label="Dismiss updated password"
                className="rounded p-1 text-emerald-200/70 hover:bg-emerald-300/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Published papers <span className="text-slate-500">({tuition.published_papers?.length || 0})</span></h5>
            {tuition.published_papers?.length ? <ul className="mt-2 space-y-1.5">{tuition.published_papers.map(paper => <li key={paper.id} className="text-sm text-slate-200">{paper.title}</li>)}</ul> : <p className="mt-2 text-xs text-slate-500">No papers published to this class yet.</p>}
          </section>
          <form onSubmit={event => publish(event, tuition)} className="space-y-2">
            <label className="block text-xs font-medium text-slate-400">Publish a practice paper</label>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row"><select required className={field} value={paperSelection[tuition.id] || ''} onChange={event => setPaperSelection({ ...paperSelection, [tuition.id]: event.target.value })}><option value="">Choose a paper</option>{(papersByClass[tuition.id] || []).map(paper => <option key={paper.id} value={paper.id}>{paper.title}</option>)}</select><button disabled={!paperSelection[tuition.id]} className="h-11 shrink-0 rounded-xl border border-sky-500/30 px-5 text-sm font-semibold text-sky-200 hover:bg-sky-500/10 disabled:opacity-40">Publish paper</button></div>
          </form>
        </article>)}
      </div>
    </div>
  </section>
}
