import { useMemo } from 'react'
import { CopyButton } from '../ui/SearchInput'
import { cn } from '../../utils/cn'

/* ------------------------------------------------------------------ */
/*  Code example rendering                                            */
/*                                                                    */
/*  Notes examples are free-form strings. Some contain fenced code    */
/*  blocks (```lang ... ```), some are plain prose. This component    */
/*  splits an example on fences, renders fenced parts as syntax-      */
/*  highlighted code samples with copy buttons, and renders the rest  */
/*  as ordinary paragraphs. It never assumes an example is code.      */
/* ------------------------------------------------------------------ */

interface CodeSampleProps {
  text: string
  /** Language hint from the fence, e.g. `sql`, `python`, `javascript`. */
  lang?: string | null
}

type Language = 'js' | 'py' | 'sql' | 'html' | 'css' | 'cstyle' | null

/* Small keyword sets for the languages StudyBuddy notes commonly contain.
   Kept deliberately small so common false positives stay unhighlighted. */
const JS_KEYWORDS = new Set([
  'abstract', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends',
  'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof',
  'let', 'new', 'null', 'return', 'super', 'switch', 'this', 'throw', 'true',
  'try', 'typeof', 'var', 'void', 'while', 'with', 'yield',
])
const PY_KEYWORDS = new Set([
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def',
  'del', 'elif', 'else', 'except', 'false', 'finally', 'for', 'from', 'global',
  'if', 'import', 'in', 'is', 'lambda', 'none', 'nonlocal', 'not', 'or', 'pass',
  'raise', 'return', 'true', 'try', 'while', 'with', 'yield',
])
const SQL_KEYWORDS = new Set([
  'add', 'alter', 'all', 'and', 'any', 'as', 'asc', 'between', 'by', 'create',
  'database', 'delete', 'distinct', 'drop', 'exists', 'false', 'from', 'full',
  'group', 'having', 'in', 'index', 'inner', 'insert', 'into', 'is', 'join',
  'left', 'like', 'not', 'null', 'on', 'or', 'order', 'outer', 'primary',
  'references', 'right', 'select', 'set', 'table', 'true', 'union', 'update',
  'values', 'where',
])
const CSS_KEYWORDS = new Set([
  'absolute', 'auto', 'baseline', 'block', 'bold', 'border', 'box', 'center',
  'column', 'content', 'cursor', 'dashed', 'display', 'flex', 'float', 'font',
  'hidden', 'inherit', 'initial', 'inline', 'italic', 'margin', 'none', 'normal',
  'nowrap', 'relative', 'rem', 'repeat', 'row', 'solid', 'space', 'static',
  'stretch', 'text', 'unset', 'wrap',
])

function detectLanguage(text: string): Language {
  const fence = text.match(/^```(\w*)/m)
  if (fence?.[1]) {
    const hint = fence[1].toLowerCase()
    if (hint === 'js' || hint === 'javascript' || hint === 'ts' || hint === 'typescript') return 'js'
    if (hint === 'py' || hint === 'python') return 'py'
    if (hint === 'sql') return 'sql'
    if (hint === 'html') return 'html'
    if (hint === 'css') return 'css'
    if (hint === 'c' || hint === 'cpp' || hint === 'c++' || hint === 'c#' || hint === 'csharp' || hint === 'java') return 'cstyle'
    if (hint === 'sh' || hint === 'bash') return 'cstyle'
    return null
  }
  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH)\b/m.test(text)) return 'sql'
  if (/\bdef\b|\bimport\s+\w|\bprint\(|^from\s+\w/m.test(text)) return 'py'
  if (/\bfunction\b|=>|const\s+\w|let\s+\w|var\s+\w|document\./.test(text)) return 'js'
  if (/<[a-z][\s>\/]/i.test(text)) return 'html'
  if (/\{[^{}]*:\s*[^;]*;/.test(text)) return 'css'
  return null
}

function keywordsFor(lang: Language): Set<string> | null {
  if (lang === 'js') return JS_KEYWORDS
  if (lang === 'py') return PY_KEYWORDS
  if (lang === 'sql') return SQL_KEYWORDS
  if (lang === 'css') return CSS_KEYWORDS
  if (lang === 'cstyle') return JS_KEYWORDS
  return null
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

/* One pass over the code: comments, strings, numbers, keywords, then
   whitespace and everything else. Runs on escaped text so entities
   produced by earlier replacements can never be re-tokenized.
   Sticky patterns anchored at the current index make this a simple
   scanner without one giant master regex. */
const TOKEN_PATTERNS: Array<{ type: string; pattern: RegExp }> = [
  { type: 'comment', pattern: /\/\/[^\n]*|#.*|\/\*[\s\S]*?\*\//gy },
  { type: 'string', pattern: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`/gy },
  { type: 'number', pattern: /\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|0[xX][0-9a-fA-F]+\b/gy },
  { type: 'word', pattern: /\b[a-zA-Z_$][\w$]*/gy },
]
const SPACE_PATTERN = /[^\S\n]+/gy
const OTHER_PATTERN = /./gy

function tokenize(text: string, lang: Language): Array<{ type: string; html: string }> {
  const keywords = keywordsFor(lang)
  const tokens: Array<{ type: string; html: string }> = []
  let index = 0
  while (index < text.length) {
    let matched = false
    for (const { type, pattern } of TOKEN_PATTERNS) {
      pattern.lastIndex = index
      const match = pattern.exec(text)
      if (match) {
        const raw = match[0]
        const subtype =
          type === 'word' && keywords && keywords.has(raw.toLowerCase())
            ? 'keyword'
            : type
        tokens.push({ type: subtype, html: escapeHtml(raw) })
        index += raw.length
        matched = true
        break
      }
    }
    if (matched) continue
    SPACE_PATTERN.lastIndex = index
    const spaceMatch = SPACE_PATTERN.exec(text)
    if (spaceMatch) {
      tokens.push({ type: 'plain', html: escapeHtml(spaceMatch[0]) })
      index += spaceMatch[0].length
      continue
    }
    OTHER_PATTERN.lastIndex = index
    const otherMatch = OTHER_PATTERN.exec(text)
    if (otherMatch) {
      tokens.push({ type: 'plain', html: escapeHtml(otherMatch[0]) })
      index += otherMatch[0].length
    }
  }
  return tokens
}

const TOKEN_CLASSES: Record<string, string> = {
  keyword: 'text-[var(--brand)] font-semibold',
  string: 'text-[var(--success)]',
  comment: 'text-ink-3 italic opacity-90',
  number: 'text-[var(--warning)]',
  word: 'text-ink-2',
  plain: 'text-ink-2',
}

export function CodeSample({ text, lang }: CodeSampleProps) {
  const detected = useMemo(() => (lang ?? detectLanguage(text)) as Language, [
    lang,
    text,
  ])
  const tokens = useMemo(() => tokenize(text, detected), [text, detected])

  return (
    <div className="overflow-x-auto rounded-md border border-[var(--line)] bg-[var(--surface-2)]">
      <div
        className={cn(
          'flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface-3)/50] px-3 py-2 text-left',
        )}
      >
        <span className="shrink-0 font-mono text-[0.6875rem] font-medium text-ink-3">
          {detected ? detected.toUpperCase() : 'Text'}
        </span>
        <CopyButton text={text} label="Copy code" className="shrink-0" />
      </div>
      <pre className="overflow-x-auto p-3 text-[0.8125rem] leading-relaxed text-ink-2 font-mono">
        <code className="whitespace-pre" spellCheck={false}>
          {tokens.map((token, index) => (
            <span key={index} className={TOKEN_CLASSES[token.type]}>
              {token.html}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}

/* Splits an example string into prose and fenced code parts. */
interface ExamplePart {
  type: 'prose' | 'code'
  text: string
  lang?: string | null
}

export function splitExample(text: string): ExamplePart[] {
  const parts: ExamplePart[] = []
  const FENCE_RE = /```(\w*)\n([\s\S]*?)\n?```/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = FENCE_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'prose', text: text.slice(lastIndex, match.index) })
    }
    parts.push({ type: 'code', text: match[2], lang: match[1] || undefined })
    lastIndex = FENCE_RE.lastIndex
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'prose', text: text.slice(lastIndex) })
  }
  return parts.filter((part) => part.type === 'code' || part.text.trim().length > 0)
}

export function ExampleRenderer({ text }: { text: string }) {
  const parts = useMemo(() => splitExample(text), [text])

  if (parts.length === 0) return null

  return (
    <>
      {parts.map((part, index) => {
        if (part.type === 'prose') {
          return (
            <p
              key={index}
              className="whitespace-pre-wrap break-words text-[0.875rem] leading-relaxed text-ink-2"
              style={{ overflowWrap: 'anywhere' as const }}
            >
              {part.text}
            </p>
          )
        }
        return <CodeSample key={index} text={part.text} lang={part.lang} />
      })}
    </>
  )
}
