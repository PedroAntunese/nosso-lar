import { ArrowDownLeft, ArrowUpRight, Sprout } from 'lucide-react'
import type { EntryRowData } from '../../app/utils/view_types'
import { ENTRY_TONE } from '~/lib/entry_tone'
import { dayMonth, formatSigned } from '~/lib/format'

const TYPE_STYLE: Record<EntryRowData['type'], { icon: typeof Sprout; label: string }> = {
  deposit: { icon: ArrowDownLeft, label: 'Aporte' },
  yield: { icon: Sprout, label: 'Rendimento' },
  withdrawal: { icon: ArrowUpRight, label: 'Saque' },
}

export function EntryRow({
  entry,
  onSelect,
}: {
  entry: EntryRowData
  /** Se informado, a linha vira um botão (abrir o lançamento para editar). */
  onSelect?: () => void
}) {
  const { icon: Icon, label } = TYPE_STYLE[entry.type]
  const tone = ENTRY_TONE[entry.type]
  const who = entry.author === 'you' ? 'você' : 'seu par'

  const content = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${tone.circle}`}
      >
        <Icon className="size-5" aria-label={label} />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm font-semibold">{entry.title}</p>
        <p className="truncate text-xs text-muted">
          {entry.accountName} · {dayMonth(entry.occurredOn)} · {who}
        </p>
      </div>
      <p className={`shrink-0 text-sm font-semibold tabular-nums ${tone.text}`}>
        {formatSigned(entry.type, entry.amountCents)}
      </p>
    </>
  )

  return (
    <li>
      {onSelect ? (
        <button
          type="button"
          data-needs-online
          onClick={onSelect}
          aria-label={`Editar ${label.toLowerCase()} de ${dayMonth(entry.occurredOn)}`}
          className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-surface"
        >
          {content}
        </button>
      ) : (
        <div className="flex items-center gap-3 py-2.5">{content}</div>
      )}
    </li>
  )
}
