import { useId, type SelectHTMLAttributes } from 'react'

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
}

export function SelectField({ label, className = '', children, ...selectProps }: SelectFieldProps) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        className={`h-10 w-full rounded-md border border-field bg-surface px-3 text-sm text-ink ${className}`}
        {...selectProps}
      >
        {children}
      </select>
    </div>
  )
}
