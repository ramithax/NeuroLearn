import React, {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'

import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Loader2,
  Layers,
  FolderOpen,
  FileText,
  Target,
  Sparkles,
  CheckCircle2
} from 'lucide-react'

import { api } from '../../services/api'
import { toast } from 'sonner'

const COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#0ea5e9',
  '#14b8a6',
  '#f59e0b',
  '#f43f5e'
]

const EMPTY_FORM = {
  name: '',
  description: '',
  color: COLORS[0]
}

const getColor = (color) =>
  /^#[0-9a-f]{6}$/i.test(color || '')
    ? color
    : COLORS[0]

export const SubjectsPage = ({
  onNavigate,
  onOpenSubject,
  embedded = false
}) => {

  // Subject data
  const [subjects, setSubjects] = useState([])

  // Search and sorting
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('az')

  // Form state
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [showModal, setShowModal] = useState(false)

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null)

  // Loading states
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  // Notifications
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')

  const formDialogRef = useRef(null)
  const deleteDialogRef = useRef(null)

  // Load subjects from backend
  const loadSubjects = useCallback(async () => {

    setError('')
    setIsLoading(true)

    try {

      const data = await api.get('/subjects')

      setSubjects(data)

    } catch (requestError) {

      const msg = requestError.message || 'Unable to load subjects.'
      setError(msg)
      toast.error(msg)

    } finally {

      setIsLoading(false)

    }

  }, [])

  useEffect(() => {

    loadSubjects()

  }, [loadSubjects])

  // Open and close native modal
  useEffect(() => {

    const dialog = formDialogRef.current

    if (!dialog) return

    if (showModal && !dialog.open) {
      dialog.showModal()
    }

    if (!showModal && dialog.open) {
      dialog.close()
    }

  }, [showModal])

  // Delete modal
  useEffect(() => {

    const dialog = deleteDialogRef.current

    if (!dialog) return

    if (deleteTarget && !dialog.open) {
      dialog.showModal()
    }

    if (!deleteTarget && dialog.open) {
      dialog.close()
    }

  }, [deleteTarget])

  // Open create subject modal
  const openCreateModal = () => {

    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setShowModal(true)

  }

  // Open edit subject modal
  const openEditModal = (subject) => {

    setEditingId(subject.id)

    setForm({
      name: subject.name,
      description: subject.description || '',
      color: getColor(subject.color)
    })

    setFormError('')
    setShowModal(true)

  }

  // Close modal
  const closeModal = () => {

    if (isSaving) return

    setShowModal(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError('')

  }

  // Create or update subject
  const handleSubmit = async (event) => {

    event.preventDefault()

    if (isSaving) return

    if (form.name.trim().length < 2) {

      setFormError(
        'Subject name must contain at least 2 characters.'
      )

      return

    }

    setIsSaving(true)
    setFormError('')

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      color: form.color
    }

    try {

      if (editingId !== null) {

        const updated = await api.patch(
          `/subjects/${editingId}`,
          payload
        )

        setSubjects((current) =>
          current.map((subject) =>
            subject.id === updated.id
              ? updated
              : subject
          )
        )

        toast.success('Subject updated successfully.')

      } else {

        const created = await api.post(
          '/subjects',
          payload
        )

        setSubjects((current) => [
          ...current,
          created
        ])

        setSearchQuery('')

        toast.success('New subject created successfully.')

      }

      setShowModal(false)
      setEditingId(null)
      setForm(EMPTY_FORM)

    } catch (requestError) {

      setFormError(
        requestError.message ||
        'Unable to save subject.'
      )

    } finally {

      setIsSaving(false)

    }

  }

  // Delete subject
  const handleDelete = async () => {

    if (!deleteTarget || deletingId !== null) {
      return
    }

    const subject = deleteTarget

    setDeletingId(subject.id)

    try {

      await api.delete(
        `/subjects/${subject.id}`
      )

      setSubjects((current) =>
        current.filter(
          (item) => item.id !== subject.id
        )
      )

      setDeleteTarget(null)

      toast.success('Subject deleted successfully.')

    } catch (requestError) {

      toast.error(
        requestError.message ||
        'Unable to delete subject.'
      )

      setDeleteTarget(null)

    } finally {

      setDeletingId(null)

    }

  }

  // Filter and sort subjects
  const filteredSubjects = subjects

    .filter((subject) => {

      const query =
        searchQuery.trim().toLowerCase()

      return (

        subject.name.toLowerCase().includes(query) ||

        (subject.description || '')
          .toLowerCase()
          .includes(query)

      )

    })

    .sort((a, b) => {

      if (sortOrder === 'za') {

        return b.name.localeCompare(a.name)

      }

      return a.name.localeCompare(b.name)

    })

  // Dashboard overview
  const overviewCards = [
    {
      title: 'Total subjects',
      value: isLoading ? '—' : subjects.length,
      subtitle: error
        ? 'Unable to confirm latest total'
        : 'Subjects in your workspace',
      icon: Layers,
      iconStyle: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
    },
    {
      title: 'Model papers',
      value: '—',
      subtitle: 'AI generation coming next',
      icon: FileText,
      iconStyle: 'bg-sky-500/10 text-sky-300 border-sky-500/20'
    },
    {
      title: 'Learning mastery',
      value: '—',
      subtitle: 'Available after assessments',
      icon: Target,
      iconStyle: 'bg-purple-500/10 text-purple-300 border-purple-500/20'
    }
  ]

  return (

    <div
      className={
        embedded
          ? 'text-slate-100'
          : 'min-h-[calc(100vh-4rem)] bg-slate-950 px-5 py-10 text-slate-100 sm:px-8 lg:px-10'
      }
    >

      <div className="mx-auto w-full max-w-7xl space-y-8">

        {/* Back Button */}
        {!embedded && (

          <button
            type="button"
            onClick={() => onNavigate?.('dashboard')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-indigo-300"
          >

            <ArrowLeft className="h-4 w-4" />

            Back to dashboard

          </button>

        )}

        {/* Overview Statistics */}
        {embedded && (

          <div className="grid gap-4 sm:grid-cols-3">

            {overviewCards.map((item) => {

              const Icon = item.icon

              return (

                <div
                  key={item.title}
                  className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-indigo-500/25 hover:shadow-xl"
                >

                  <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-indigo-500/5 blur-3xl" />

                  <div className="relative flex items-start justify-between">

                    <div>

                      <p className="text-xs font-medium text-slate-400">
                        {item.title}
                      </p>

                      <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
                        {item.value}
                      </p>

                    </div>

                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-110 ${item.iconStyle}`}
                    >

                      <Icon className="h-5 w-5" />

                    </div>

                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    {item.subtitle}
                  </p>

                </div>

              )

            })}

          </div>

        )}

        {/* Subjects Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">

          <div className="flex items-center gap-3">

            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-300">

              <BookOpen className="h-6 w-6" />

            </div>

            <div>

              <div className="flex items-center gap-2.5">

                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  My subjects
                </h2>

                <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-400">
                  {isLoading ? '…' : subjects.length}
                </span>

              </div>

              <p className="mt-1 text-sm text-slate-500">
                Organize your knowledge and keep learning.
              </p>

            </div>

          </div>

          {/* New Subject Button */}
          <button
            type="button"
            onClick={openCreateModal}
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-indigo-500/40"
          >

            <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" />

            New subject

          </button>

        </header>

        {/* Search and Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">

          <div className="relative flex-1">

            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />

            <input
              type="text"
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search your subjects..."
              aria-label="Search subjects"
              className="w-full rounded-xl border border-slate-800 bg-slate-900/60 py-3 pl-11 pr-10 text-sm text-slate-100 outline-none transition-all placeholder:text-slate-500 focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/10"
            />

            {searchQuery && (

              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-white"
              >

                <X className="h-4 w-4" />

              </button>

            )}

          </div>

          <select
            value={sortOrder}
            onChange={(event) =>
              setSortOrder(event.target.value)
            }
            aria-label="Sort subjects"
            className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-300 outline-none transition-colors focus:border-indigo-500/50"
          >

            <option value="az">
              Name: A to Z
            </option>

            <option value="za">
              Name: Z to A
            </option>

          </select>

        </div>

        {/* Loading Skeletons */}
        {isLoading ? (

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

            {[1, 2, 3].map((item) => (

              <div
                key={item}
                className="animate-pulse space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
              >

                <div className="h-12 w-12 rounded-xl bg-slate-800" />

                <div className="h-5 w-2/3 rounded-md bg-slate-800" />

                <div className="h-3 w-full rounded-md bg-slate-800" />

                <div className="h-10 w-full rounded-xl bg-slate-800" />

              </div>

            ))}

          </div>

        ) : error && subjects.length === 0 ? (

          <div className="rounded-3xl border border-slate-800 bg-slate-900/40 px-6 py-16 text-center">

            <FolderOpen className="mx-auto h-10 w-10 text-slate-500" />

            <p className="mt-4 text-slate-300">
              Could not load your subjects.
            </p>

            <button
              type="button"
              onClick={loadSubjects}
              className="mt-4 text-sm font-semibold text-indigo-300 hover:text-indigo-200"
            >
              Try again
            </button>

          </div>

        ) : subjects.length === 0 ? (

          /* Empty Workspace */
          <div className="relative overflow-hidden rounded-3xl border border-dashed border-indigo-500/25 bg-gradient-to-br from-indigo-950/20 via-slate-900/40 to-slate-950 px-6 py-16 text-center">

            <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2 rounded-full bg-indigo-500/10 blur-3xl" />

            <div className="relative">

              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-300">

                <FolderOpen
                  className="h-9 w-9"
                  strokeWidth={1.5}
                />

              </div>

              <h3 className="mt-6 text-xl font-semibold text-white">
                Your learning journey starts here
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
                Create your first subject, add learning resources
                and build your personalized AI learning workspace.
              </p>

              <button
                type="button"
                onClick={openCreateModal}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition-all hover:bg-indigo-500"
              >

                <Plus className="h-4 w-4" />

                Create first subject

              </button>

            </div>

          </div>

        ) : filteredSubjects.length === 0 ? (

          /* No Search Results */
          <div className="rounded-3xl border border-slate-800 bg-slate-900/40 px-6 py-16 text-center">

            <Search className="mx-auto h-10 w-10 text-slate-500" />

            <h3 className="mt-4 font-semibold text-white">
              No matching subjects
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Try searching with another subject name.
            </p>

            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 text-sm font-semibold text-indigo-300 hover:text-indigo-200"
            >
              Clear search
            </button>

          </div>

        ) : (

          /* Modern Subject Cards */
          <div className="grid auto-rows-fr gap-5 sm:grid-cols-2 lg:grid-cols-3">

            {filteredSubjects.map((subject) => {

              const color = getColor(subject.color)

              return (

                <article
                  key={subject.id}
                  className="group relative flex min-h-[245px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
                  style={{
                    '--subject-color': color
                  }}
                >

                  {/* Colored Top Accent */}
                  <div
                    className="absolute inset-x-0 top-0 h-1"
                    style={{
                      background: `linear-gradient(90deg, ${color}, ${color}20)`
                    }}
                  />

                  {/* Ambient Card Glow */}
                  <div
                    className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full opacity-10 blur-3xl transition-opacity duration-300 group-hover:opacity-25"
                    style={{
                      backgroundColor: color
                    }}
                  />

                  <div className="relative flex flex-1 flex-col p-5 sm:p-6">

                    <div className="flex items-start justify-between gap-3">

                      {/* Subject Icon */}
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110"
                        style={{
                          backgroundColor: `${color}15`,
                          borderColor: `${color}30`,
                          color
                        }}
                      >

                        <BookOpen
                          className="h-7 w-7"
                          strokeWidth={1.7}
                        />

                      </div>

                      {/* Edit and Delete Actions */}
                      <div className="flex items-center gap-1">

                        <button
                          type="button"
                          title="Edit subject"
                          aria-label={`Edit ${subject.name}`}
                          onClick={() =>
                            openEditModal(subject)
                          }
                          className="rounded-lg p-2 text-slate-500 transition-all hover:bg-indigo-500/10 hover:text-indigo-300"
                        >

                          <Pencil className="h-4 w-4" />

                        </button>

                        <button
                          type="button"
                          title="Delete subject"
                          aria-label={`Delete ${subject.name}`}
                          onClick={() =>
                            setDeleteTarget(subject)
                          }
                          disabled={deletingId === subject.id}
                          className="rounded-lg p-2 text-slate-500 transition-all hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-50"
                        >

                          <Trash2 className="h-4 w-4" />

                        </button>

                      </div>

                    </div>

                    {/* Subject Information */}
                    <div className="mb-5 mt-5 flex-1">

                      <span
                        className="text-[10px] font-semibold uppercase tracking-[0.15em]"
                        style={{ color }}
                      >
                        Subject workspace
                      </span>

                      <h3 className="mt-1.5 break-words text-lg font-semibold tracking-tight text-white">

                        {subject.name}

                      </h3>

                      <p className="mt-2 line-clamp-2 break-words text-sm leading-relaxed text-slate-400">

                        {subject.description ||
                          'Add learning materials and start your study journey.'}

                      </p>

                    </div>

                    {/* Card Footer */}
                    <div className="border-t border-slate-800/80 pt-4">

                      {onOpenSubject ? (

                        <button
                          type="button"
                          onClick={() =>
                            onOpenSubject(subject)
                          }
                          className="flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition-all duration-300 hover:brightness-125"
                          style={{
                            backgroundColor: `${color}10`,
                            borderColor: `${color}25`,
                            color
                          }}
                        >

                          Open workspace

                          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />

                        </button>

                      ) : (

                        <button
                          type="button"
                          onClick={() =>
                            openEditModal(subject)
                          }
                          className="flex w-full items-center justify-between rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800"
                        >

                          Manage subject

                          <Pencil className="h-4 w-4" />

                        </button>

                      )}

                    </div>

                  </div>

                </article>

              )

            })}

            {/* Create Subject Card */}
            {!searchQuery.trim() && (

              <button
                type="button"
                onClick={openCreateModal}
                className="group flex min-h-[245px] flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-700 bg-slate-900/20 p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-indigo-500/50 hover:bg-indigo-500/5"
              >

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-300 transition-transform duration-300 group-hover:scale-110">

                  <Plus className="h-7 w-7" />

                </div>

                <div>

                  <h3 className="font-semibold text-slate-200">
                    Add a new subject
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    Expand your learning workspace
                  </p>

                </div>

              </button>

            )}

          </div>

        )}

        {/* ====================================== */}
        {/* CREATE / EDIT SUBJECT MODAL            */}
        {/* ====================================== */}

        <dialog
          ref={formDialogRef}
          onCancel={(event) => {
            event.preventDefault()
            closeModal()
          }}
          onClick={(event) => {

            if (event.target === event.currentTarget) {
              closeModal()
            }

          }}
          className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-0 text-slate-100 shadow-2xl shadow-black/50 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm"
        >

          <div className="relative overflow-hidden p-6 sm:p-8">

            {/* Modal Glow */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-500/10 blur-3xl" />

            {/* Modal Header */}
            <div className="relative mb-7 flex items-start justify-between gap-3">

              <div className="flex items-start gap-3">

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-300">

                  {editingId !== null ? (

                    <Pencil className="h-5 w-5" />

                  ) : (

                    <BookOpen className="h-6 w-6" />

                  )}

                </div>

                <div>

                  <h2 className="text-xl font-semibold tracking-tight text-white">

                    {editingId !== null
                      ? 'Edit subject'
                      : 'Create a new subject'}

                  </h2>

                  <p className="mt-1 text-xs leading-relaxed text-slate-400">

                    {editingId !== null
                      ? 'Update your subject information.'
                      : 'Set up your personalized learning space.'}

                  </p>

                </div>

              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                aria-label="Close modal"
                className="rounded-xl p-2 text-slate-500 transition-all hover:bg-slate-800 hover:text-white"
              >

                <X className="h-5 w-5" />

              </button>

            </div>

            <form
              onSubmit={handleSubmit}
              className="relative space-y-5"
            >

              {/* Subject Name */}
              <label className="block space-y-2">

                <span className="text-sm font-medium text-slate-300">

                  Subject name

                  <span className="ml-1 text-rose-400">
                    *
                  </span>

                </span>

                <input
                  autoFocus
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={isSaving}
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value
                    }))
                  }
                  placeholder="e.g. Machine Learning"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />

              </label>

              {/* Subject Description */}
              <label className="block space-y-2">

                <span className="flex items-center justify-between text-sm font-medium text-slate-300">

                  Description

                  <span className="text-xs font-normal text-slate-500">
                    Optional
                  </span>

                </span>

                <textarea
                  rows={3}
                  maxLength={500}
                  disabled={isSaving}
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value
                    }))
                  }
                  placeholder="What will you be studying in this subject?"
                  className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-relaxed text-white outline-none transition-all placeholder:text-slate-600 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />

                <span className="block text-right text-xs text-slate-500">
                  {form.description.length}/500
                </span>

              </label>

              {/* Subject Color */}
              <div className="space-y-3">

                <span className="text-sm font-medium text-slate-300">
                  Subject accent color
                </span>

                <div className="flex flex-wrap items-center gap-3">

                  {COLORS.map((color) => (

                    <button
                      key={color}
                      type="button"
                      disabled={isSaving}
                      aria-label={`Select color ${color}`}
                      aria-pressed={form.color === color}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          color
                        }))
                      }
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition-all hover:scale-110 ${
                        form.color === color
                          ? 'ring-2 ring-white ring-offset-4 ring-offset-slate-900'
                          : ''
                      }`}
                      style={{
                        backgroundColor: color
                      }}
                    >

                      {form.color === color && (

                        <CheckCircle2 className="h-4 w-4 text-white" />

                      )}

                    </button>

                  ))}

                </div>

              </div>

              {/* Live Subject Preview */}
              <div className="space-y-2">

                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Preview
                </p>

                <div
                  className="flex items-center gap-3 rounded-xl border p-4 transition-colors"
                  style={{
                    borderColor: `${form.color}30`,
                    backgroundColor: `${form.color}08`
                  }}
                >

                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: `${form.color}20`,
                      color: form.color
                    }}
                  >

                    <BookOpen className="h-5 w-5" />

                  </div>

                  <div className="min-w-0">

                    <p className="truncate text-sm font-semibold text-white">
                      {form.name.trim() || 'Your subject name'}
                    </p>

                    <p className="mt-1 truncate text-xs text-slate-500">
                      {form.description.trim() ||
                        'Your personalized learning workspace'}
                    </p>

                  </div>

                  <Sparkles
                    className="ml-auto h-4 w-4 shrink-0"
                    style={{ color: form.color }}
                  />

                </div>

              </div>

              {/* Form Error */}
              {formError && (

                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-300"
                >

                  {formError}

                </div>

              )}

              {/* Form Buttons */}
              <div className="flex gap-3 border-t border-slate-800 pt-5">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="flex-1 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
                >

                  Cancel

                </button>

                <button
                  type="submit"
                  disabled={
                    isSaving ||
                    form.name.trim().length < 2
                  }
                  className="flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >

                  {isSaving ? (

                    <Loader2 className="h-4 w-4 animate-spin" />

                  ) : editingId !== null ? (

                    <Pencil className="h-4 w-4" />

                  ) : (

                    <Plus className="h-4 w-4" />

                  )}

                  {isSaving
                    ? 'Saving...'
                    : editingId !== null
                      ? 'Save changes'
                      : 'Create subject'}

                </button>

              </div>

            </form>

          </div>

        </dialog>

        {/* ====================================== */}
        {/* DELETE CONFIRMATION MODAL              */}
        {/* ====================================== */}

        <dialog
          ref={deleteDialogRef}
          onCancel={(event) => {

            event.preventDefault()

            if (deletingId === null) {
              setDeleteTarget(null)
            }

          }}
          onClick={(event) => {

            if (
              event.target === event.currentTarget &&
              deletingId === null
            ) {
              setDeleteTarget(null)
            }

          }}
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm"
        >

          {deleteTarget && (

            <div className="space-y-5">

              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-400">

                <Trash2 className="h-6 w-6" />

              </div>

              <div>

                <h2 className="text-xl font-semibold text-white">
                  Delete subject?
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-slate-400">

                  Are you sure you want to delete

                  {' '}

                  <strong className="break-words font-semibold text-white">
                    {deleteTarget.name}
                  </strong>

                  ? This action cannot be undone.

                </p>

              </div>

              <div className="flex gap-3">

                <button
                  type="button"
                  disabled={deletingId !== null}
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
                >

                  Cancel

                </button>

                <button
                  type="button"
                  disabled={deletingId !== null}
                  onClick={handleDelete}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
                >

                  {deletingId !== null ? (

                    <>

                      <Loader2 className="h-4 w-4 animate-spin" />

                      Deleting...

                    </>

                  ) : (

                    'Delete subject'

                  )}

                </button>

              </div>

            </div>

          )}

        </dialog>

      </div>

    </div>

  )
}
