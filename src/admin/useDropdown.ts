import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { useLocation } from 'react-router-dom'

/** What opened a panel, which decides what closes it. */
export type OpenedBy = 'hover' | 'click'

/**
 * The disclosure behaviour the bar's dropdowns share: at most one panel open,
 * and every ordinary way out closes it. A click outside, Escape (which hands
 * focus back to the trigger), Tab moving past the panel, and navigating, by a
 * link or by the browser's back button.
 *
 * A click toggles. A panel a pointer opened by resting on it is pinned by a
 * click instead of snapping shut under the hand that just asked for it, which is
 * also what makes a tap work on a screen that has no hover.
 */
export function useDropdown<Root extends HTMLElement, Key extends string>() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState<{ key: Key; by: OpenedBy } | null>(null)
  const [seenPath, setSeenPath] = useState(pathname)
  const rootRef = useRef<Root>(null)
  const triggers = useRef(new Map<Key, HTMLButtonElement>())

  if (seenPath !== pathname) {
    setSeenPath(pathname)
    setOpen(null)
  }

  useEffect(() => {
    if (open === null) return

    const onPointerDown = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const active = document.activeElement
      setOpen(null)
      // Focus comes back only from inside: an Escape meant for a form field
      // must not drag the caret up to the bar.
      if (
        active === null ||
        active === document.body ||
        rootRef.current?.contains(active)
      )
        triggers.current.get(open.key)?.focus()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return {
    /** The open panel's key, or null. */
    openKey: open?.key ?? null,
    openedBy: open?.by ?? null,
    rootRef,
    open: (key: Key, by: OpenedBy) => setOpen({ key, by }),
    close: () => setOpen(null),
    /** Closes and hands focus back to the trigger, for a choice made inside. */
    dismiss: (key: Key) => {
      setOpen(null)
      triggers.current.get(key)?.focus()
    },
    /** Closes only a panel a pointer opened; a pinned one stays. */
    closeHovered: () => setOpen((now) => (now?.by === 'hover' ? null : now)),
    toggle: (key: Key) =>
      setOpen((now) =>
        now?.key === key && now.by === 'click' ? null : { key, by: 'click' },
      ),
    registerTrigger: (key: Key) => (node: HTMLButtonElement | null) => {
      if (node) triggers.current.set(key, node)
      else triggers.current.delete(key)
    },
    /** Tab leaving the whole widget closes what it left open. */
    onBlur: (event: FocusEvent<Root>) => {
      const next = event.relatedTarget
      if (next !== null && !event.currentTarget.contains(next)) setOpen(null)
    },
  }
}
