import { useCallback, useMemo } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '../../utils/cn'

/* ------------------------------------------------------------------ */
/*  One numbered, expandable learning section                         */
/* ------------------------------------------------------------------ */

interface NotesSectionProps {
  index: number
  heading: string
  content: string
  isOpen: boolean
  onToggle: (index: number) => void
  onComplete: (index: number) => void
  completed: boolean
  /** Highlight query applied to heading and content. */
  search: string
  /** Registers the section element so the TOC can track scroll position. */
  registerRef: (id: string, element: HTMLElement | null) => void
}

const containerStyles = 'rounded-md border border-[var(--line)] bg-surface p-0'

export function NotesSection({
  index,
  heading,
  content,
  isOpen,
  onToggle,
  onComplete,
  completed,
  search,
  registerRef,
}: NotesSectionProps) {
  const id = `section-${index}`
  const contentId = `${id}-content`

  const elementRef = useCallback((node: HTMLElement | null) => {
    registerRef(id, node)
  }, [id, registerRef])

  const paragraphs = useMemo(
    () => content.split(/\n\n+/).filter((block) => block.trim().length > 0),
    [content],
  )

  return (
    <div
      ref={elementRef}
      id={id}
      className={cn(containerStyles, isOpen ? '' : 'border-transparent')}
    >
      <button
        type="button"
        onClick={() => onToggle(index)}
        aria-expanded={isOpen}
        aria-controls={contentId}
        className={cn(
          'flex w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left text-inherit transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2',
          isOpen
            ? 'bg-[var(--surface-2)] text-ink'
            : 'bg-transparent text-ink-2 hover:text-ink hover:bg-[var(--surface-2)]',
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              'shrink-0 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[var(--brand-soft)] text-[var(--brand)] text-[0.75rem] font-semibold',
              isOpen ? 'ring-2 ring-[var(--brand)] ring-offset-2' : '',
            )}
          >
            {index + 1}
          </span>
          <h3
            className="text-[0.9375rem] sm:text-[1rem] font-semibold text-inherit tracking-tight"
            dangerouslySetInnerHTML={{ __html: highlightText(heading, search) }}
          />
        </div>
        <span
          className={cn(
            'shrink-0 flex h-3.5 w-3.5 items-center justify-center transition-transform duration-200',
            isOpen ? 'rotate-180' : '',
          )}
          aria-hidden="true"
        >
          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
      </button>

      <div id={contentId} hidden={!isOpen} className="mt-3 space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id={`complete-${id}`}
            checked={completed}
            onChange={() => onComplete(index)}
            className={cn(
              'shrink-0 rounded border-[var(--line-strong)] text-[var(--brand)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]',
              completed && 'bg-[var(--brand)] border-[var(--brand)]',
            )}
          />
          <label
            htmlFor={`complete-${id}`}
            className="text-[0.75rem] font-medium text-ink-3 select-none cursor-pointer"
          >
            Mark section complete
          </label>
          {completed ? (
            <span className="ml-auto shrink-0 flex items-center gap-1 text-[0.75rem] font-medium text-[var(--success)]">
              <span aria-hidden="true">✓</span>
              Reviewed
            </span>
          ) : null}
        </div>

        <div className="space-y-2">
          {paragraphs.map((paragraph, paragraphIndex) => {
            const trimmed = paragraph.trim()
            if (trimmed.length === 0) return null
            return (
              <p
                key={paragraphIndex}
                className="whitespace-pre-wrap text-[0.9375rem] leading-[1.8] text-ink-2"
                style={{ overflowWrap: 'anywhere' }}
                dangerouslySetInnerHTML={{ __html: highlightText(trimmed, search) }}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* Wraps search matches in <mark>. Content is trusted server-generated text. */
function highlightText(text: string, query: string): string {
  if (!query) return escapeHtml(text)
  const re = new RegExp(`(${escapeRegExp(query)})`, 'gi')
  const parts = text.split(re)
  return parts
    .map((part) => {
      if (part.length === 0) return ''
      if (re.test(part)) {
        return `<mark class="bg-[var(--brand-soft)] text-[var(--brand)] rounded-[0.25rem] px-0.5">${escapeHtml(part)}</mark>`
      }
      return escapeHtml(part)
    })
    .join('')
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

function escapeRegExp(query: string): string {
  return query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
