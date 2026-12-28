import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Info, Loader2, X } from 'lucide-react'
import { config } from '../services/api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Button } from './ui/Button'
import { Modal } from './ui/Overlay'

/**
 * Google sign-in.
 *
 * Flow:
 *  1. Open GET /api/login-google in a popup and let Google run its challenge.
 *  2. Google redirects the popup to /api/auth/google-response, which redirects
 *     the browser on to this origin's /auth/callback route with the session in
 *     the URL fragment.
 *  3. The popup's callback page (AuthCallbackPage) adopts the session, posts it
 *     back to this window and closes itself.
 *
 * No cookies cross the windows: the handoff is a same-origin window message, so
 * the flow works regardless of third-party cookie settings or CORS.
 */
const HANDOFF_TIMEOUT_MS = 3 * 60 * 1000

interface AuthHandoffMessage {
  source: 'studybuddy-auth'
  status: 'success'
  token: string
  refreshToken?: string | null
  user: { id: string; email: string; fullName?: string }
}

export function GoogleButton({ disabled }: { disabled?: boolean }) {
  const { adoptSession } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [pending, setPending] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const popupRef = useRef<Window | null>(null)
  const cancelledRef = useRef(false)

  const stop = useCallback(() => {
    cancelledRef.current = true
    setPending(false)
    popupRef.current?.close()
    popupRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      cancelledRef.current = true
      popupRef.current?.close()
    }
  }, [])

  const start = useCallback(() => {
    cancelledRef.current = false
    setPending(true)
    setBlocked(false)

    const popup = window.open(
      config.googleAuthUrl,
      'studybuddy-google',
      'width=520,height=660,menubar=no,toolbar=no',
    )

    if (!popup) {
      setPending(false)
      setBlocked(true)
      return
    }
    popupRef.current = popup

    let finished = false
    let watchdog: number | null = null
    const handleMessageRef = { current: (_event: MessageEvent) => {} }

    const cleanup = () => {
      if (watchdog !== null) {
        window.clearInterval(watchdog)
        watchdog = null
      }
      window.removeEventListener('message', handleMessageRef.current)
      popupRef.current = null
    }

    const finish = (message: AuthHandoffMessage) => {
      if (finished || cancelledRef.current) return
      finished = true

      cleanup()
      popup.close()
      adoptSession(
        message.token,
        {
          id: message.user.id,
          fullName: message.user.fullName ?? message.user.email.split('@')[0],
          email: message.user.email,
        },
        message.refreshToken ?? undefined,
      )
      toast.success(
        'Signed in with Google',
        `Welcome, ${message.user.fullName ?? message.user.email}.`,
      )
      setPending(false)
      navigate('/app', { replace: true })
    }

    // The popup posts its session back here from /auth/callback (same origin),
    // so no cookie exchange is involved.
    handleMessageRef.current = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      if (event.source !== popup) return

      const data = event.data as AuthHandoffMessage | null
      if (!data || data.source !== 'studybuddy-auth' || data.status !== 'success') {
        return
      }
      finish(data)
    }
    window.addEventListener('message', handleMessageRef.current)

    // Watchdog: give up if the handoff never arrives, and stop promptly once
    // the user dismisses the popup without completing sign-in.
    const startedAt = Date.now()
    let closedAt: number | null = null
    watchdog = window.setInterval(() => {
      if (cancelledRef.current) {
        cleanup()
        return
      }

      if (popup.closed) {
        closedAt ??= Date.now()
        if (Date.now() - closedAt > 4000) {
          finished = true
          cleanup()
          setPending(false)
          toast.error(
            'Google sign-in was not completed',
            'The Google window closed before a session was created. Try again.',
          )
          return
        }
      }

      if (Date.now() - startedAt > HANDOFF_TIMEOUT_MS) {
        finished = true
        cleanup()
        popup.close()
        setPending(false)
        toast.error(
          'Google sign-in timed out',
          'Finish signing in with Google, then try again.',
        )
      }
    }, 1000)
  }, [adoptSession, navigate, toast])

  return (
    <>
      <Button
        variant="secondary"
        block
        disabled={disabled || pending}
        onClick={start}
        iconLeft={
          pending ? (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          ) : (
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.2h6.5c-.1 1.1-.8 2.7-2.3 3.8l3.6 2.8c2.1-1.9 3.7-4.8 3.7-8.6Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.2 0 5.9-1.1 7.8-2.9l-3.6-2.8c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.9-5l-3.7 2.9C3.3 21.3 7.3 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.1 14.5c-.2-.7-.4-1.5-.4-2.5s.1-1.7.4-2.5L1.4 6.6C.5 8.2 0 10 0 12s.5 3.8 1.4 5.4l3.7-2.9Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.8c1.8 0 3 .8 3.7 1.4l2.7-2.6C16.9 1.8 14.2.7 12 .7 7.3.7 3.3 3.4 1.4 6.6l3.7 2.9c1-2.9 3.7-4.7 6.9-4.7Z"
              />
            </svg>
          )
        }
      >
        {pending ? 'Waiting for Google…' : 'Continue with Google'}
      </Button>

      {pending ? (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-[0.625rem] bg-[var(--surface-2)] px-3 py-2.5 text-[0.8125rem] leading-relaxed text-ink-2"
        >
          <Loader2
            size={14}
            className="mt-0.5 shrink-0 animate-spin text-brand"
            aria-hidden="true"
          />
          <span>
            Finish signing in in the Google window. If it did not open, allow
            pop-ups for this site and try again.
          </span>
          <button
            type="button"
            onClick={stop}
            aria-label="Cancel Google sign-in"
            className="ml-auto rounded-md p-1 text-ink-3 transition-colors hover:bg-[var(--surface-2)] hover:text-ink"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <Modal
        open={blocked}
        onClose={() => setBlocked(false)}
        title="The Google window was blocked"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBlocked(false)}>
              Use email instead
            </Button>
            <Button variant="primary" onClick={start}>
              Try again
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[0.875rem] leading-relaxed text-ink-2">
          <p>
            Your browser blocked the sign-in window, so the session could not be
            completed. Allow pop-ups for StudyBuddy, then try again.
          </p>
          <p className="flex items-start gap-2 text-[0.8125rem] text-ink-3">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            You can also open{' '}
            <a
              href={config.googleAuthUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand hover:underline"
            >
              the Google sign-in page
            </a>{' '}
            in a new tab, then press “Try again” once you have finished there.
          </p>
        </div>
      </Modal>
    </>
  )
}

/** Divider used above/below the OAuth option. */
export function OrDivider({ label = 'or' }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3" role="separator" aria-label={label}>
      <span className="h-px flex-1 bg-[var(--line)]" />
      <span className="text-[0.75rem] uppercase tracking-[0.08em] text-ink-3">{label}</span>
      <span className="h-px flex-1 bg-[var(--line)]" />
    </div>
  )
}
