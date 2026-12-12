import { createContext } from 'react'

export type ToastKind = 'success' | 'error'

export interface ToastContextValue {
  /** Shows a short message that goes away by itself. */
  showToast: (message: string, kind?: ToastKind) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)
