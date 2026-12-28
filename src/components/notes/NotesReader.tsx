import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpenCheck,
  Clock,
  Code,
  Eye,
  EyeOff,
  LayoutList,
  X,
} from 'lucide-react'
import { cn } from '../../utils/cn'
import { Button, IconButton } from '../ui/Button'
import { Badge, DataRow } from '../ui/Surface'
import { EmptyState, ProgressBar } from '../ui/Feedback'
import { SearchInput } from '../ui/SearchInput'
import { SegmentedControl } from '../ui/SegmentedControl'
import { formatRelative } from '../../utils/format'
import { useAuth } from '../../context/AuthContext'
import type { DetailedNotesDocument } from '../../services/api/types'
import { ExampleRenderer } from './CodeBlock'
import { NotesSection } from './NotesSection'
import { NotesToc } from './NotesToc'
import {
  ImportantPointsPanel,
  BestPracticesPanel,
  CommonMistakesPanel,
  RevisionTipsPanel,
} from './NotesPanels'

/* ------------------------------------------------------------------ */
/*  NotesReader                                                       */
/*                                                                    */
/*  Replacement for the plain paragraph-based detailed-notes view.    */
/*  Receives the existing DetailedNotesDocument object exactly as it    */
/*  arrives from GET /api/knowledge/notes — no new API calls, no      */
/*  backend or contract changes.                                      */
/* ------------------------------------------------------------------ */

type Tab = 'read' | 'examples' | 'revision'

const FONT_SIZES = [0.875, 1, 1.125, 1.375] as const

function loadCompleted(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return new Set(JSON.parse(raw))
  } catch {
    // Private mode or quota exceeded — fall back to no tracked sections.
  }
  return new Set()
}

function loadFontSize(key: string): number {
  try {
    const raw = localStorage.getItem(key)
    const value = raw ? Number(raw) : NaN
    if (Number.isFinite(value) && value > 0) return value
  } catch {
    // Fall back to the default size.
  }
  return 1
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word.length > 0).length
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

export function NotesReader({ note }: { note: DetailedNotesDocument }) {
  const { user } = useAuth()
  const userId = note.userId || (user?.id ?? 'anonymous')
  const docId = note.rawDocumentId || note.id || 'untitled'
  const completionKey = `sb:reader:completion:${userId}:${docId}`
  const sizeKey = `sb:reader:font-size:${userId}`

  const sections = useMemo(() => note.sections ?? [], [note.sections])
  const examples = useMemo(() => note.examples ?? [], [note.examples])
  const wordCount = useMemo(
    () =>
      countWords(note.overview ?? '') +
      sections.reduce(
        (total, section) =>
          total + countWords(`${section.heading} ${section.content}`),
        0,
      ),
    [note.overview, sections],
  )

  const revisionCount =
    (note.importantPoints ?? []).length +
    (note.bestPractices ?? []).length +
    (note.commonMistakes ?? []).length +
    (note.revisionTips ?? []).length

  const [completed, setCompleted] = useState<Set<string>>(() =>
    loadCompleted(completionKey),
  )
  const [fontSize, setFontSize] = useState(() => loadFontSize(sizeKey))
  const [activeTab, setActiveTab] = useState<Tab>('read')
  const [openSections, setOpenSections] = useState<Set<number>>(() =>
    new Set(sections.map((_, index) => index)),
  )
  const [search, setSearch] = useState('')
  const [focusMode, setFocusMode] = useState(false)
  const [mobileTocOpen, setMobileTocOpen] = useState(false)

  /* -------------------------------------------------------------- */
  /*  Persistence                                                   */
  /* -------------------------------------------------------------- */

  // Persist section-completion tracking scoped to user + document.
  useEffect(() => {
    try {
      localStorage.setItem(completionKey, JSON.stringify([...completed]))
    } catch {
      // Ignore quota/private-mode failures.
    }
  }, [completionKey, completed])

  // Persist the user's reading font-size preference.
  useEffect(() => {
    try {
      localStorage.setItem(sizeKey, String(fontSize))
    } catch {
      // Ignore quota/private-mode failures.
    }
  }, [sizeKey, fontSize])

  // Reset expand state when a different note is opened.
  useEffect(() => {
    setOpenSections(new Set(sections.map((_, index) => index)))
  }, [sections.length])

  /* -------------------------------------------------------------- */
  /*  Table of contents tracking                                    */
  /* -------------------------------------------------------------- */

  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map())
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null)

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSectionId(entry.target.id)
        }
      },
      { rootMargin: '-26% 0px -60% 0px', threshold: 0 },
    )
    sectionRefs.current.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  // When searching, expand matching sections and scroll to the first match.
  useEffect(() => {
    if (!search) return
    const query = search.toLowerCase()
    let firstMatch: HTMLElement | null = null
    setOpenSections((previous) => {
      const next = new Set(previous)
      sections.forEach((section, index) => {
        const haystack = `${section.heading}\n${section.content}`.toLowerCase()
        if (haystack.includes(query)) {
          next.add(index)
          const element = sectionRefs.current.get(`section-${index}`)
          if (element && !firstMatch) firstMatch = element
        }
      })
      return next
    })
    if (firstMatch) {
      const frame = requestAnimationFrame(() => {
        firstMatch!.scrollIntoView({ block: 'center', inline: 'nearest' })
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [search, sections])

  /* -------------------------------------------------------------- */
  /*  Derived state                                                 */
  /* -------------------------------------------------------------- */

  const completedCount = useMemo(() => {
    let count = 0
    for (let index = 0; index < sections.length; index++) {
      if (completed.has(`section-${index}`)) count++
    }
    return count
  }, [completed, sections.length])

  const reviewPercent = sections.length
    ? Math.round((completedCount / sections.length) * 100)
    : 0

  const allExpanded = sections.length > 0 && openSections.size === sections.length

  /* -------------------------------------------------------------- */
  /*  Handlers                                                      */
  /* -------------------------------------------------------------- */

  const toggleSection = useCallback((index: number) => {
    setOpenSections((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }, [])

  const toggleCompletion = useCallback((index: number) => {
    setCompleted((previous) => {
      const next = new Set(previous)
      const key = `section-${index}`
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const expandAll = useCallback(() => {
    setOpenSections(new Set(sections.map((_, index) => index)))
  }, [sections.length])

  const collapseAll = useCallback(() => setOpenSections(new Set()), [])

  const goToSection = useCallback(
    (id: string) => {
      setActiveSectionId(id)
      const element = document.getElementById(id)
      element?.scrollIntoView({ block: 'center', inline: 'nearest' })
      setMobileTocOpen(false)
    },
    [],
  )

  const increaseFontSize = useCallback(() => {
    setFontSize((current) => {
      const currentIndex = FONT_SIZES.indexOf(
        current as (typeof FONT_SIZES)[number],
      )
      return FONT_SIZES[Math.min(FONT_SIZES.length - 1, currentIndex + 1)]
    })
  }, [])

  const decreaseFontSize = useCallback(() => {
    setFontSize((current) => {
      const currentIndex = FONT_SIZES.indexOf(
        current as (typeof FONT_SIZES)[number],
      )
      return FONT_SIZES[Math.max(0, currentIndex - 1)]
    })
  }, [])


  /* -------------------------------------------------------------- */
  /*  Controls bar                                                  */
  /* -------------------------------------------------------------- */

  const ControlsBar = ({ variant }: { variant: 'desktop' | 'mobile' }) => {
    const isMobile = variant === 'mobile'
    const sizeLabel = `${Math.round(16 * fontSize)}px`

    return (
      <div
        className={cn(
          'flex gap-3',
          isMobile ? 'flex-col sm:flex-row sm:items-end' : 'flex-col gap-2',
        )}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search notes…"
          label="Search within this note"
          shortcut={isMobile}
          className="w-full sm:w-auto"
        />
        <div
          className={cn(
            'flex items-center gap-2 w-full',
            isMobile ? 'sm:flex-row sm:w-auto' : 'flex-col sm:flex-row sm:w-auto',
          )}
        >
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              onClick={decreaseFontSize}
              className="!w-8 !px-0"
              aria-label="Decrease reading font size"
            >
              −
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="!w-8 text-ink-2"
              disabled
              aria-label={sizeLabel}
            >
              {sizeLabel}
            </Button>
            <Button
              size="sm"
              onClick={increaseFontSize}
              className="!w-8 !px-0"
              aria-label="Increase reading font size"
            >
              +
            </Button>
          </div>
          <div className="flex gap-1.5 sm:flex-1 sm:justify-end">
            <Button
              size="sm"
              onClick={allExpanded ? collapseAll : expandAll}
              disabled={sections.length === 0}
              className="flex-1 sm:flex-none"
            >
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </Button>
            <IconButton
              label={focusMode ? 'Exit focus mode' : 'Focus reading mode'}
              onClick={() => setFocusMode((prev) => !prev)}
            >
              {focusMode ? <EyeOff size={15} /> : <Eye size={15} />}
            </IconButton>
            {isMobile && (
              <IconButton
                label="Contents"
                onClick={() => setMobileTocOpen(true)}
              >
                <LayoutList size={15} />
              </IconButton>
            )}
          </div>
        </div>
      </div>
    )
  }

  /* -------------------------------------------------------------- */
  /*  Tab panels                                                    */
  /* -------------------------------------------------------------- */

  const readPanel = (
    <section aria-label="Read notes" className="space-y-5">
      {sections.length === 0 ? (
        <EmptyState
          icon={<LayoutList size={22} aria-hidden="true" />}
          title="No learning sections"
          description="This note has no sections to read yet."
        />
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[0.875rem] font-semibold uppercase tracking-[0.055em] text-ink-3">
              Learning sections
            </h2>
            <span className="text-[0.75rem] text-ink-3">
              {completedCount} of {sections.length} sections reviewed
            </span>
          </div>
          {reviewPercent > 0 && (
            <div className="mb-4">
              <ProgressBar
                value={reviewPercent}
                label={`${completedCount} of ${sections.length} sections reviewed`}
              />
            </div>
          )}
          {sections.map((section, index) => (
            <NotesSection
              key={index}
              index={index}
              heading={section.heading}
              content={section.content}
              isOpen={openSections.has(index)}
              onToggle={toggleSection}
              onComplete={toggleCompletion}
              completed={completed.has(`section-${index}`)}
              search={search}
              registerRef={(id, element) => {
                if (element) sectionRefs.current.set(id, element)
                else sectionRefs.current.delete(id)
              }}
            />
          ))}
        </>
      )}
    </section>
  )

  const examplesPanel = (
    <section aria-label="Examples" className="space-y-4">
      {examples.length === 0 ? (
        <EmptyState
          icon={<Code size={22} aria-hidden="true" />}
          title="No examples"
          description="This note has no worked examples."
        />
      ) : (
        <>
          {examples.map((example, index) => (
            <section key={index} className="rounded-md border border-[var(--line)] bg-surface overflow-hidden">
              <div className="border-b border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-left">
                <span className="font-mono text-[0.7rem] font-medium text-ink-3">
                  Example {index + 1}
                </span>
              </div>
              <div className="p-3 sm:p-4">
                <ExampleRenderer text={example} />
              </div>
            </section>
          ))}
        </>
      )}
    </section>
  )

  const revisionPanel = (
    <section aria-label="Revision" className="space-y-6">
      {revisionCount === 0 ? (
        <EmptyState
          icon={<Clock size={22} aria-hidden="true" />}
          title="No revision material"
          description={
            "This note has no important points, best practices, common mistakes, or revision tips."
          }
        />
      ) : (
        <>
          <ImportantPointsPanel items={note.importantPoints} search={search} />
          <BestPracticesPanel items={note.bestPractices} search={search} />
          <CommonMistakesPanel items={note.commonMistakes} search={search} />
          <RevisionTipsPanel items={note.revisionTips} search={search} />
        </>
      )}
    </section>
  )

  const panels: Record<Tab, JSX.Element> = {
    read: readPanel,
    examples: examplesPanel,
    revision: revisionPanel,
  }

  return (
    <article
      className={cn('reader', focusMode && 'reader--focus')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setFocusMode(false)
          setMobileTocOpen(false)
        }
      }}
    >
      <div className="flex lg:flex-row gap-8">
        {/* Desktop: sticky contents sidebar + controls */}
        <aside
          className={cn(
            'hidden lg:flex lg:w-[260px] flex-shrink-0 sticky top-4 z-10',
            focusMode ? 'hidden' : '',
          )}
        >
          <div className="max-h-[calc(100vh-1rem)] overflow-y-auto pr-4 space-y-6">
            <ControlsBar variant="desktop" />
            <NotesToc
              sections={sections}
              activeId={activeSectionId}
              onGoTo={goToSection}
            />
          </div>
        </aside>

        {/* Reading column — limited to a comfortable prose width */}
        <div className="flex-1 w-full max-w-[780px] mx-auto">
          <header className="reader-header mb-6 sm:mb-8">
            <div className="flex items-center gap-2">
              <BookOpenCheck size={17} className="text-[var(--brand)]" aria-hidden="true" />
              <h1 className="text-[1.75rem] sm:text-[2.25rem] font-semibold text-ink tracking-tight">
                {note.title || note.fileName || 'Untitled notes'}
              </h1>
            </div>
            <Badge tone="brand">Detailed notes</Badge>
            <div className="grid gap-2 sm:grid-cols-3 mt-4 text-[0.8125rem] text-ink-2">
              <DataRow label="File" mono>
                {note.fileName}
              </DataRow>
              <DataRow label="Created">
                {note.createdAt ? formatRelative(note.createdAt) : '—'}
              </DataRow>
              <DataRow label="Sections">{sections.length}</DataRow>
              <DataRow label="Length">{wordCount} words</DataRow>
            </div>
          </header>

          {note.overview && (
            <section className="mb-6 rounded-[var(--radius-card)] border border-[var(--line)] bg-surface p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-3">
                <Clock size={15} className="text-ink-3" aria-hidden="true" />
                <h2 className="text-[0.875rem] font-semibold uppercase tracking-[0.055em] text-ink-3">
                  Overview
                </h2>
              </div>
              <div
                className="whitespace-pre-wrap leading-[1.8] text-ink-2"
                style={{
                  overflowWrap: 'anywhere' as const,
                  fontSize: `${fontSize}rem`,
                }}
                dangerouslySetInnerHTML={{
                  __html: highlightText(note.overview, search),
                }}
              />
            </section>
          )}

          {/* Mobile controls bar */}
          <ControlsBar variant="mobile" />

          <div className="mb-4">
            <SegmentedControl
              label="View"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'read', label: 'Read notes', count: sections.length },
                {
                  value: 'examples',
                  label: 'Examples',
                  count: examples.length,
                },
                { value: 'revision', label: 'Revision', count: revisionCount },
              ]}
            />
          </div>

          <div className="reader-content" style={{ fontSize: `${fontSize}rem` }}>
            {panels[activeTab]}
          </div>
        </div>
      </div>

      {focusMode && (
        <div className="fixed right-4 bottom-4 z-40">
          <IconButton
            label="Exit focus mode"
            variant="secondary"
            onClick={() => setFocusMode(false)}
          >
            <EyeOff size={18} aria-hidden="true" />
          </IconButton>
        </div>
      )}

      {/* Mobile table of contents sheet */}
      {mobileTocOpen && (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-label="Contents"
          onClick={() => setMobileTocOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setMobileTocOpen(false)
          }}
        >
          <div
            className="absolute inset-0 bg-[rgba(40,24,15,0.45)] backdrop-blur-sm"
            aria-hidden="true"
          />
          <div
            className={cn(
              'absolute left-4 top-4 right-4 sm:left-[20%] sm:top-[8%] sm:right-[20%] sm:bottom-[8%]',
              'bg-surface border border-[var(--line)] rounded-[var(--radius-panel)] p-6 sm:p-8 shadow-[var(--shadow-float)] flex flex-col',
            )}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[1.125rem] sm:text-[1.375rem] font-semibold text-ink">
                Contents
              </h2>
              <IconButton
                label="Close contents"
                variant="ghost"
                onClick={() => setMobileTocOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </IconButton>
            </div>
            <NotesToc
              sections={sections}
              activeId={activeSectionId}
              onGoTo={goToSection}
            />
          </div>
        </div>
      )}
    </article>
  )
}
