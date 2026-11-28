import { ArrowDownLeft, ArrowUpRight, Sprout } from 'lucide-react'
import type { DemoEntry } from '../../app/services/demo_data'
import { dayMonth, formatSigned } from '~/lib/format'

const TYPE_STYLE: Record<
  DemoEntry['type'],
  { icon: typeof Sprout; circle: string; label: string }
> = {
  deposit: { icon: ArrowDownLeft, circle: 'bg-positive/15 text-positive', label: 'Aporte' },
  yield: { icon: Sprout, circle: 'bg-accent/20 text-accent-soft', label: 'Rendimento' },
  withdrawal: { icon: ArrowUpRight, circle: 'bg-surface-2 text-ink', label: 'Saque' },
}

export function EntryRow({ entry }: { entry: DemoEntry }) {
  const { icon: Icon, circle, label } = TYPE_STYLE[entry.type]
  const who = entry.author === 'you' ? 'você' : 'seu par'

  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${circle}`}>
        <Icon className="size-5" aria-label={label} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{entry.title}</p>
        <p className="truncate text-xs text-muted">
          {entry.accountName} · {dayMonth(entry.occurredOn)} · {who}
        </p>
      </div>
      <p
        className={`shrink-0 text-sm font-semibold tabular-nums ${
          entry.type === 'withdrawal' ? 'text-ink' : 'text-positive'
        }`}
      >
        {formatSigned(entry.type, entry.amountCents)}
      </p>
    </li>
  )
}
