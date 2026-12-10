import {
  useCallback,
  useSyncExternalStore,
} from "react"

const canMatch = () => typeof window !== "undefined" && typeof window.matchMedia === "function"

/** Whether a CSS media query matches, kept up to date. Right on the first render, so nothing jumps. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!canMatch()) return () => undefined
      const list = window.matchMedia(query)
      list.addEventListener("change", onChange)
      return () => {
        list.removeEventListener("change", onChange)
      }
    },
    [query]
  )
  return useSyncExternalStore(
    subscribe,
    () => canMatch() && window.matchMedia(query).matches,
    () => false
  )
}

/** The page's widths: a phone below 768px. */
export const PHONE = "(max-width: 767px)"
