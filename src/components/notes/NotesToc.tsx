import { cn } from '../../utils/cn'

/* ------------------------------------------------------------------ */
/*  Sticky table of contents generated dynamically from the sections. */
/* ------------------------------------------------------------------ */

interface NotesTocProps {
  sections: Array<{ heading: string }>
  activeId: string | null
  onGoTo: (id: string) => void
}

export function NotesToc({ sections, activeId, onGoTo }: NotesTocProps) {
  if (!sections.length) return null

  return (
    <section className="mt-4">
      <h2 className="text-micro mb-3">Contents</h2>
      <nav aria-label="Sections" className="space-y-1">
        {sections.map((section, index) => {
          const id = `section-${index}`
          const active = activeId === id
          return (
            <a
              key={id}
              id={`toc-${id}`}
              href={`#${id}`}
              title={section.heading}
              onClick={(event) => {
                event.preventDefault()
                onGoTo(id)
              }}
              className={cn(
                'block rounded-md px-2.5 py-1.75 text-[0.85rem] transition-colors',
                active
                  ? 'bg-[var(--brand-soft)] text-[var(--brand)] font-medium shadow-[var(--shadow-thumb)]'
                  : 'text-ink-2 hover:bg-[var(--surface-2)] hover:text-[var(--brand)]',
              )}
            >
              <span className="shrink-0 text-[0.7rem] font-medium text-ink-3">
                {index + 1}
              </span>
              <span>{section.heading}</span>
            </a>
          )
        })}
      </nav>
    </section>
  )
}

/* Minimal mobile-only sheet trigger icon is rendered by the caller. */
