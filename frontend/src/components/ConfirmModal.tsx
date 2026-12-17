import { useState } from 'react'
import { AlertCircle, Loader2, Trash2 } from 'lucide-react'

interface ConfirmModalProps {
  isOpen: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => Promise<void> | void
  onClose: () => void
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Excluir',
  cancelText = 'Cancelar',
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  async function handleConfirm() {
    setLoading(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível concluir. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-negative-50 text-negative-600">
          <Trash2 className="h-5 w-5" />
        </span>
        <h2 id="confirm-modal-title" className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{message}</p>
        {error && (
          <div className="mt-4 flex gap-2.5 rounded-xl border border-negative-100 bg-negative-50 p-3.5 text-sm text-negative-700" role="alert">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" disabled={loading} onClick={onClose} className="btn-secondary">
            {cancelText}
          </button>
          <button type="button" disabled={loading} onClick={handleConfirm} className="btn-danger">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
