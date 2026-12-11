/** A problem with the whole form, such as the server rejecting it. Announced to screen readers. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null

  return (
    <p role="alert" className="rounded-md bg-danger-soft px-3 py-2.5 text-sm text-danger">
      {message}
    </p>
  )
}
