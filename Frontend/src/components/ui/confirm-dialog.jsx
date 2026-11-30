import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertTriangle, HelpCircle, Trash2 } from 'lucide-react'

const ConfirmContext = createContext(null)

const VARIANTS = {
  danger: {
    Icon: Trash2,
    badge: 'border-rose-500/25 bg-rose-500/10 text-rose-400',
    button: 'bg-rose-600 text-white hover:bg-rose-500',
  },
  warning: {
    Icon: AlertTriangle,
    badge: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    button: 'bg-amber-600 text-white hover:bg-amber-500',
  },
  default: {
    Icon: HelpCircle,
    badge: 'border-indigo-500/25 bg-indigo-500/10 text-indigo-300',
    button: 'bg-indigo-600 text-white hover:bg-indigo-500',
  },
}

/**
 * Provides an async confirmation modal styled in the app's dark shadcn dialog aesthetic.
 */
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null)
  const dialogRef = useRef(null)
  const resolverRef = useRef(null)

  const settle = useCallback((accepted) => {
    const resolve = resolverRef.current
    resolverRef.current = null
    setRequest(null)
    resolve?.(accepted)
  }, [])

  const confirm = useCallback((options) => {
    if (resolverRef.current) {
      resolverRef.current(false)
      resolverRef.current = null
    }
    const config = typeof options === 'string' ? { title: 'Confirm action', description: options } : options
    return new Promise((resolve) => {
      resolverRef.current = resolve
      setRequest({
        title: config?.title || 'Confirm action',
        description: config?.description || '',
        confirmLabel: config?.confirmLabel || 'Confirm',
        cancelLabel: config?.cancelLabel || 'Cancel',
        variant: config?.variant || 'default',
      })
    })
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (request && !dialog.open) {
      dialog.showModal()
    } else if (!request && dialog.open) {
      dialog.close()
    }
  }, [request])

  const style = VARIANTS[request?.variant] || VARIANTS.default
  const { Icon } = style

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        onCancel={(event) => {
          event.preventDefault()
          settle(false)
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) settle(false)
        }}
        aria-labelledby="confirm-dialog-title"
        aria-describedby={request?.description ? 'confirm-dialog-desc' : undefined}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-700/90 bg-slate-900 p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
      >
        {request && (
          <div className="space-y-5">
            <div className="flex items-start gap-4">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${style.badge}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 id="confirm-dialog-title" className="text-lg font-semibold text-white">
                  {request.title}
                </h2>
                {request.description && (
                  <p id="confirm-dialog-desc" className="mt-1.5 text-sm leading-relaxed text-slate-400">
                    {request.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => settle(false)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-700 px-4 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                {request.cancelLabel}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => settle(true)}
                className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold transition ${style.button}`}
              >
                {request.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  )
}

/**
 * Returns an async confirm(options) helper backed by ConfirmProvider.
 */
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) {
    throw new Error('useConfirm must be used within ConfirmProvider')
  }
  return ctx
}
