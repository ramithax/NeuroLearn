import React from 'react'
import { Toaster as Sonner } from 'sonner'
import { CheckCircle2, Info, AlertTriangle, OctagonAlert, Loader2 } from 'lucide-react'

export function Toaster(props) {
  return (
    <Sonner
      theme="dark"
      position="top-right"
      duration={4500}
      closeButton
      richColors
      className="toaster group"
      icons={{
        success: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
        info: <Info className="h-4 w-4 text-sky-400" />,
        warning: <AlertTriangle className="h-4 w-4 text-amber-400" />,
        error: <OctagonAlert className="h-4 w-4 text-rose-400" />,
        loading: <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            'group toast rounded-2xl border border-slate-700/80 bg-slate-900/95 text-slate-100 shadow-2xl shadow-black/50 backdrop-blur-xl',
          title: 'text-sm font-medium text-slate-100',
          description: 'text-xs text-slate-400',
          actionButton: 'rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white',
          cancelButton: 'rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300',
          closeButton: 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white',
        },
      }}
      {...props}
    />
  )
}
