import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertIcon, CheckIcon, CloseIcon } from '../components/icons'
import { ToastContext, type ToastKind } from './toastState'

const VISIBLE_FOR_MS = 5000

interface Toast {
  id: number
  message: string
  kind: ToastKind
}

/** Owns the list of messages and draws them in the corner, above everything else. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = nextId.current++
      setToasts((current) => [...current, { id, message, kind }])
      setTimeout(() => dismiss(id), VISIBLE_FOR_MS)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-lg border border-line bg-surface p-3.5 text-sm text-ink shadow-overlay"
          >
            <span className={toast.kind === 'error' ? 'text-danger' : 'text-success'}>
              {toast.kind === 'error' ? <AlertIcon /> : <CheckIcon />}
            </span>
            <p className="flex-1 pt-0.5">{toast.message}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
              className="rounded p-0.5 text-ink-muted transition-colors hover:text-ink"
            >
              <CloseIcon className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
