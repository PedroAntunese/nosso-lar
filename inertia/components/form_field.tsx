import type { InputHTMLAttributes } from 'react'

interface FormFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string
  value: string
  onChange: (value: string) => void
  /** Mensagem de erro do servidor (já em português). */
  error?: string
}

/** Campo de texto com rótulo e erro, no visual do app. */
export function FormField({ label, value, onChange, error, id, ...input }: FormFieldProps) {
  const fieldId = id ?? `field-${input.name}`
  const errorId = `${fieldId}-error`

  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-xs font-medium text-muted">
        {label}
      </label>
      <input
        {...input}
        id={fieldId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`h-12 w-full rounded-2xl border bg-surface px-4 text-sm text-ink placeholder:text-muted/70 focus:border-accent ${
          error ? 'border-danger' : 'border-line'
        }`}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
