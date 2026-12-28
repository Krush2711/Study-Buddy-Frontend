import type { ReactNode } from 'react'
import { AlertTriangle, Check, Clock, StickyNote } from 'lucide-react'
import { cn } from '../../utils/cn'

/* ------------------------------------------------------------------ */
/*  Dedicated panels: Important points, Best practices,               */
/*  Common mistakes, Revision tips.                                   */
/* ------------------------------------------------------------------ */

type PanelTone = 'brand' | 'success' | 'warning' | 'info'

interface KnowledgePanelProps {
  title: string
  items: string[]
  tone: PanelTone
  icon: ReactNode
  /** Search query used to highlight matches inside each item. */
  search?: string
}

const TONE_CLASSES: Record<PanelTone, string> = {
  brand: 'text-[var(--brand)]',
  success: 'text-[var(--success)]',
  warning: 'text-[var(--warning)]',
  info: 'text-[var(--info)]',
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&': return '&amp;'
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '"': return '&quot;'
      case "'": return '&#39;'
      default: return char
    }
  })
}

function highlightText(text: string, query?: string): string {
  if (!query) return escapeHtml(text)
  const re = new RegExp(`(${escapeRegExp(query)})`, 'gi')
  const parts = text.split(re)
  return parts
    .map((part) => {
      if (part.length === 0) return ''
      return re.test(part)
        ? `<mark class="bg-[var(--brand-soft)] text-[var(--brand)] rounded-[0.25rem] px-0.5">${escapeHtml(part)}</mark>`
        : escapeHtml(part)
    })
    .join('')
}

function escapeRegExp(query: string): string {
  return query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function KnowledgePanel({
  title,
  items,
  tone,
  icon,
  search,
}: KnowledgePanelProps) {
  if (!items?.length) return null

  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center gap-2">
        <span className={cn('shrink-0', TONE_CLASSES[tone])} aria-hidden="true">
          {icon}
        </span>
        <h3 className="text-[0.875rem] font-semibold text-ink">{title}</h3>
        <span className="ml-auto shrink-0 rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-[0.7rem] font-medium text-ink-2">
          {items.length}
        </span>
      </div>
      <ul className="space-y-2.5">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2.5">
            <span
              className={cn(
                'mt-[0.35rem] shrink-0 h-1.5 w-1.5 rounded-full flex-shrink-0',
                TONE_CLASSES[tone].replace('text-', 'bg-'),
              )}
              aria-hidden="true"
            />
            <p
              className="whitespace-pre-wrap break-words text-[0.875rem] leading-relaxed text-ink-2"
              style={{ overflowWrap: 'anywhere' }}
              dangerouslySetInnerHTML={{ __html: highlightText(item, search) }}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ImportantPointsPanel({
  items,
  search,
}: {
  items?: string[]
  search?: string
}) {
  return (
    <KnowledgePanel
      title="Important points"
      items={items ?? []}
      tone="brand"
      icon={<StickyNote size={15} aria-hidden="true" />}
      search={search}
    />
  )
}

export function BestPracticesPanel({
  items,
  search,
}: {
  items?: string[]
  search?: string
}) {
  return (
    <KnowledgePanel
      title="Best practices"
      items={items ?? []}
      tone="success"
      icon={<Check size={15} aria-hidden="true" />}
      search={search}
    />
  )
}

export function CommonMistakesPanel({
  items,
  search,
}: {
  items?: string[]
  search?: string
}) {
  return (
    <KnowledgePanel
      title="Common mistakes"
      items={items ?? []}
      tone="warning"
      icon={<AlertTriangle size={15} aria-hidden="true" />}
      search={search}
    />
  )
}

export function RevisionTipsPanel({
  items,
  search,
}: {
  items?: string[]
  search?: string
}) {
  return (
    <KnowledgePanel
      title="Revision tips"
      items={items ?? []}
      tone="info"
      icon={<Clock size={15} aria-hidden="true" />}
      search={search}
    />
  )
}
