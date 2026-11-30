import React, {
  useEffect,
  useRef,
  useState
} from 'react'

import {
  Upload,
  FileText,
  Trash2
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext.jsx'
import { api } from '../../services/api.js'
import { toast } from 'sonner'
import { useConfirm } from '../../components/ui/confirm-dialog.jsx'

const MAX_BYTES = 20 * 1024 * 1024

const CATEGORIES = [
  'Lecture notes',
  'Past paper',
  'Syllabus',
  'Other'
]

// Open IndexedDB
function openDatabase() {

  return new Promise((resolve, reject) => {

    const request = indexedDB.open(
      'neurolearn-local-resources',
      1
    )

    request.onupgradeneeded = () => {

      const store = request.result.createObjectStore(
        'pdfs',
        { keyPath: 'id' }
      )

      store.createIndex('scope', 'scope')

    }

    request.onsuccess = () =>
      resolve(request.result)

    request.onerror = () =>
      reject(request.error)

  })
}

// Database transaction
async function transaction(mode, operation) {

  const db = await openDatabase()

  try {

    return await new Promise((resolve, reject) => {

      const tx = db.transaction('pdfs', mode)

      let request

      tx.oncomplete = () =>
        resolve(request?.result)

      tx.onerror = () =>
        reject(tx.error)

      tx.onabort = () =>
        reject(
          tx.error ||
          new Error('Storage operation cancelled.')
        )

      request = operation(
        tx.objectStore('pdfs')
      )

    })

  } finally {

    db.close()

  }
}

// Read resources
const listFiles = (scope) =>
  transaction(
    'readonly',
    (store) => store.index('scope').getAll(scope)
  )

export const listSubjectResources = async (owner, subjectId, lessonId = null) => {
  if (owner == null || subjectId == null) return Promise.resolve([])
  const local = await listFiles(JSON.stringify([owner, subjectId]))
  if (!lessonId) return local
  try {
    const serverItems = await api.listCourseMaterials(subjectId, lessonId)
    const serverIds = new Set(serverItems.map((item) => item.id))
    return local.filter((item) => serverIds.has(item.serverId) || item.lessonId === lessonId)
  } catch {
    return local.filter((item) => item.lessonId === lessonId)
  }
}

// Save resources
const saveFile = (resource) =>
  transaction(
    'readwrite',
    (store) => store.add(resource)
  )

// Delete resource
const removeFile = (id) =>
  transaction(
    'readwrite',
    (store) => store.delete(id)
  )

// Format file size
const formatSize = (bytes) => {

  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`

}

function ResourceManager({ scope, subjectId, lessonId, owner }) {

  const confirm = useConfirm()
  const [resources, setResources] = useState([])
  const [mode, setMode] = useState('pdf')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [previewId, setPreviewId] = useState(null)

  const [category, setCategory] = useState(
    CATEGORIES[0]
  )
  const [medium, setMedium] = useState('en')

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const input = useRef(null)
  const lock = useRef(false)

  // Load saved resources
  useEffect(() => {

    let cancelled = false

    listSubjectResources(owner, subjectId, lessonId)

      .then((rows) => {

        if (!cancelled) {
          setResources(rows)
        }

      })

      .catch((err) => {

        if (!cancelled) {
          toast.error(
            err.message ||
            'Unable to read saved resources.'
          )
        }

      })

      .finally(() => {

        if (!cancelled) {
          setLoading(false)
        }

      })

    return () => {
      cancelled = true
    }

  }, [scope, owner, subjectId, lessonId])

  // Add PDF files
  const addFiles = async (files) => {

    if (
      lock.current ||
      loading ||
      !files.length
    ) {
      return
    }

    lock.current = true

    setBusy(true)

    const issues = []

    let added = 0

    try {

      for (const file of files) {

        try {

          // Validate file type and size
          if (
            !/\.pdf$/i.test(file.name) ||
            file.size > MAX_BYTES ||
            file.size < 5
          ) {
            throw new Error(
              'Choose a PDF up to 20 MB.'
            )
          }

          // Check PDF header
          const header = await file
            .slice(0, 1024)
            .text()

          if (!header.includes('%PDF-')) {
            throw new Error(
              'Invalid PDF header.'
            )
          }

          const resource = {
            id: crypto.randomUUID(),
            scope,
            kind: 'pdf',
            lessonId,
            name: file.name,
            size: file.size,
            category,
            createdAt: new Date().toISOString(),

            blob: new Blob(
              [file],
              { type: 'application/pdf' }
            )
          }

          const formData = new FormData()
          formData.set('subject_id', subjectId)
          if (lessonId) formData.set('lesson_id', lessonId)
          formData.set('medium', medium)
          formData.set('file', file, file.name)
          const saved = await api.post('/classroom/materials', formData, { isFormData: true })
          resource.serverId = saved.id

          await saveFile(resource)

          setResources((old) => [
            ...old,
            resource
          ])

          added++

        } catch (err) {

          issues.push(
            `${file.name}: ${
              err.message || 'Could not save file.'
            }`
          )

        }
      }

      if (added) {

        toast.success(
          `${added} PDF${
            added === 1 ? '' : 's'
          } added successfully.`
        )

      }

      if (issues.length) {
        toast.error(issues.join(' '))
      }

    } finally {

      lock.current = false

      setBusy(false)

      if (input.current) {
        input.current.value = ''
      }

    }
  }

  // Save pasted text
  const addText = async (event) => {

    event.preventDefault()

    if (
      lock.current ||
      loading ||
      !title.trim() ||
      !text.trim()
    ) {
      return
    }

    lock.current = true

    setBusy(true)

    try {

      const content = text.trim()

      const resource = {
        id: crypto.randomUUID(),
        scope,
        kind: 'text',
        lessonId,
        name: title.trim(),
        text: content,
        size: new Blob([content]).size,
        category,
        createdAt: new Date().toISOString()
      }

      const saved = await api.post('/classroom/materials/text', {
        subject_id: subjectId,
        lesson_id: lessonId,
        title: resource.name,
        text: content,
      })
      resource.serverId = saved.id

      await saveFile(resource)

      setResources((old) => [
        ...old,
        resource
      ])

      setTitle('')
      setText('')

      toast.success(
        'Text resource saved successfully.'
      )

    } catch (err) {

      toast.error(
        err.message || 'Could not save text.'
      )

    } finally {

      lock.current = false
      setBusy(false)

    }
  }

  // Delete resource
  const deleteResource = async (resource) => {

    if (lock.current) {
      return
    }

    const confirmed = await confirm({
      title: 'Remove resource?',
      description: `Remove "${resource.name}" from your saved resources?`,
      confirmLabel: 'Remove',
      variant: 'danger',
    })

    if (!confirmed) {
      return
    }

    lock.current = true

    setBusy(true)

    try {

      if (resource.serverId) {
        await api.delete(`/classroom/materials/${encodeURIComponent(resource.serverId)}`)
      }

      await removeFile(resource.id)

      setResources((old) =>
        old.filter(
          (item) => item.id !== resource.id
        )
      )

      if (previewId === resource.id) {
        setPreviewId(null)
      }

      toast.success('Resource removed.')

    } catch (err) {

      toast.error(
        err.message ||
        'Could not remove resource.'
      )

    } finally {

      lock.current = false
      setBusy(false)

    }
  }

  // Open PDF in a new tab
  const openResource = (resource) => {

    api.recordLearningActivity({
      activity_type: 'opened_material',
      subject_id: subjectId,
      lesson_id: lessonId || null,
      topic: resource.name,
    }).catch(() => {})

    const url = URL.createObjectURL(
      resource.blob
    )

    const link = document.createElement('a')

    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'

    link.click()

    setTimeout(
      () => URL.revokeObjectURL(url),
      60000
    )

  }

  return (

    <div className="mt-6 space-y-6">

      {/* Upload PDF / Paste Text Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-800 bg-slate-950 p-1.5">

        {[
          ['pdf', 'Upload PDF', Upload],
          ['text', 'Paste Text', FileText]
        ].map(([id, label, Icon]) => (

          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            disabled={busy}
            onClick={() => {
              setMode(id)
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition ${
              mode === id
                ? 'bg-amber-500/15 text-amber-300'
                : 'text-slate-400 hover:bg-slate-800'
            }`}
          >

            <Icon className="h-4 w-4" />

            {label}

          </button>

        ))}

      </div>

      {/* Resource Category */}
      <div className="flex flex-wrap items-center justify-between gap-3">

        <label className="flex items-center gap-3 text-sm text-slate-400">

          Resource type

          <select
            value={category}
            disabled={busy}
            onChange={(event) =>
              setCategory(event.target.value)
            }
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white"
          >

            {CATEGORIES.map((item) => (

              <option key={item} value={item}>
                {item}
              </option>

            ))}

          </select>

        </label>

        {mode === 'pdf' && <label className="flex items-center gap-3 text-sm text-slate-400">PDF language
          <select value={medium} disabled={busy} onChange={event => setMedium(event.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"><option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option></select>
        </label>}

        <span className="text-xs text-slate-400">

          {mode === 'pdf'
            ? 'PDF only · 20 MB per file'
            : 'Plain text · Up to 100,000 characters'}

        </span>

      </div>

      {/* PDF Upload Area */}
      {mode === 'pdf' ? (

        <>

          <input
            ref={input}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            hidden
            onChange={(event) =>
              addFiles(
                Array.from(
                  event.target.files || []
                )
              )
            }
          />

          <div
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() =>
              setDragging(false)
            }
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)

              addFiles(
                Array.from(
                  event.dataTransfer.files
                )
              )
            }}
            className={`rounded-2xl border border-dashed px-6 py-10 text-center transition ${
              dragging
                ? 'border-amber-400 bg-amber-500/15'
                : 'border-amber-500/30 bg-amber-500/5'
            }`}
          >

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">

              <Upload className="h-7 w-7" />

            </div>

            <h3 className="mt-4 font-semibold text-white">
              Drag and drop your PDFs here
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              Add learning materials to this lesson.
            </p>

            <button
              type="button"
              disabled={busy || loading}
              onClick={() =>
                input.current?.click()
              }
              className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >

              {busy ? 'Saving...' : 'Browse PDFs'}

            </button>

          </div>

        </>

      ) : (

        /* Paste Text Area */

        <form
          onSubmit={addText}
          className="space-y-4 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5 sm:p-6"
        >

          <div>

            <h3 className="font-semibold text-white">
              Add text resource
            </h3>

            <p className="mt-1 text-sm text-slate-400">
              Copy and paste lecture notes, questions
              or study materials directly here.
            </p>

          </div>

          {/* Text Title */}
          <label className="block space-y-2">

            <span className="text-sm text-slate-300">
              Resource title
            </span>

            <input
              required
              maxLength={150}
              value={title}
              disabled={busy}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              placeholder="e.g. Chapter 1 - Introduction"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
            />

          </label>

          {/* Text Content */}
          <label className="block space-y-2">

            <span className="text-sm text-slate-300">
              Paste your text
            </span>

            <textarea
              required
              rows={10}
              maxLength={100000}
              value={text}
              disabled={busy}
              onChange={(event) =>
                setText(event.target.value)
              }
              placeholder="Paste or type your learning material here..."
              className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-relaxed text-white outline-none focus:border-amber-500"
            />

          </label>

          {/* Word Count and Save Button */}
          <div className="flex flex-wrap items-center justify-between gap-3">

            <span className="text-xs text-slate-400">

              {text.trim()
                ? text.trim().split(/\s+/).length
                : 0}

              {' '}words ·{' '}

              {text.length.toLocaleString()}

              {' '}/ 100,000 characters

            </span>

            <button
              type="submit"
              disabled={
                busy ||
                loading ||
                !title.trim() ||
                !text.trim()
              }
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >

              {busy
                ? 'Saving...'
                : 'Save Text Resource'}

            </button>

          </div>

        </form>

      )}

      {/* Resource List Header */}
      <div className="flex items-center justify-between">

        <h3 className="font-semibold text-white">
          Uploaded resources
        </h3>

        <span className="text-sm text-slate-400">
          {resources.length} resources
        </span>

      </div>

      {/* Resource List */}
      {loading ? (

        <p className="text-sm text-slate-400">
          Loading resources...
        </p>

      ) : !resources.length ? (

        <p className="rounded-xl border border-slate-800 p-5 text-center text-sm text-slate-500">
          No learning resources added yet.
        </p>

      ) : (

        <div className="space-y-3">

          {[...resources]

            .sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            )

            .map((resource) => (

              <div
                key={resource.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >

                <div className="flex flex-wrap items-center gap-3">

                  <FileText
                    className={`h-6 w-6 shrink-0 ${
                      resource.kind === 'text'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  />

                  <div className="min-w-0 flex-1">

                    <p className="break-all text-sm font-medium text-white">
                      {resource.name}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">

                      {resource.kind === 'text'
                        ? 'Text'
                        : 'PDF'}

                      {' · '}

                      {resource.category}

                      {' · '}

                      {formatSize(resource.size)}

                    </p>

                  </div>

                  {/* View Resource */}
                  <button
                    type="button"
                    onClick={() => {

                      if (resource.kind === 'text') {

                        setPreviewId((old) =>
                          old === resource.id
                            ? null
                            : resource.id
                        )
                        if (previewId !== resource.id) {
                          api.recordLearningActivity({ activity_type: 'opened_material', subject_id: subjectId, lesson_id: lessonId || null, topic: resource.name }).catch(() => {})
                        }

                      } else {

                        openResource(resource)

                      }

                    }}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-sky-300 hover:bg-slate-800"
                  >

                    {resource.kind === 'text'
                      ? previewId === resource.id
                        ? 'Hide Text'
                        : 'View Text'
                      : 'Open PDF'}

                  </button>

                  {/* Delete Resource */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      deleteResource(resource)
                    }
                    aria-label={`Delete ${resource.name}`}
                    className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10 disabled:opacity-50"
                  >

                    <Trash2 className="h-4 w-4" />

                  </button>

                </div>

                {/* Text Preview */}
                {resource.kind === 'text' &&
                  previewId === resource.id && (

                    <div className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-900 p-4 text-sm leading-relaxed text-slate-200">

                      {resource.text}

                    </div>

                  )}

              </div>

            ))}

        </div>

      )}

      <p className="text-xs text-slate-500">
        Resources are saved in this browser and linked to this lesson on the server for charts, papers, and class sharing.
      </p>

    </div>

  )
}

// Separate resources by user and subject
export function SubjectResources({ subject, lesson }) {

  const { user } = useAuth()

  const owner = user?.id ?? user?.email

  if (!lesson?.id) {
    return <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">Create or select a lesson before adding its resources.</p>
  }

  if (
    owner == null ||
    subject?.id == null
  ) {

    return (
      <p className="mt-6 text-sm text-rose-300">
        Unable to identify this account or subject.
      </p>
    )

  }

  const scope = JSON.stringify([
    owner,
    subject.id
  ])

  return (
    <ResourceManager
      key={scope}
      scope={scope}
      subjectId={subject.id}
      lessonId={lesson.id}
      owner={owner}
    />
  )
}
