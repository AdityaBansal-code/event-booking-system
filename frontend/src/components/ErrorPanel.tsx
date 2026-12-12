import { Button } from './Button'

/** A failed load, with the reason and a way to try again. */
export function ErrorPanel({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-danger/20 bg-danger-soft p-5 text-danger">
      <p>{message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
