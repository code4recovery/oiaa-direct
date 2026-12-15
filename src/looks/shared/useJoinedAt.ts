import {
  createContext,
  useContext,
  useSyncExternalStore,
} from "react"

import type { RecentJoin } from "@/utils/recent-joins"

/** The meetings in "Return to a meeting", as the cards of the list under it read them */
export interface JoinedMeetings {
  /** When Join was pressed for this meeting, if it is in the box */
  at: (slug: string) => number | undefined
  /** Calls back when the box's meetings have changed */
  subscribe: (listener: () => void) => () => void
}

/**
 * The box's meetings for the list under it (ReturnToMeeting.tsx keeps them in step with its rows). A card asks only
 * for its own meeting, so a change redraws the cards whose mark comes or goes and no other: the list can be 1,000
 * cards long, and a Join press must not wait for all of them before the meeting opens.
 */
export function joinedMeetings(first: RecentJoin[]) {
  let joins = first
  const listeners = new Set<() => void>()
  return {
    at: (slug: string) => joins.find((join) => join.slug === slug)?.at,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (next: RecentJoin[]) => {
      if (next === joins) return
      joins = next
      for (const listener of [...listeners]) listener()
    },
  }
}

/** None anywhere but the list page, so a meeting's own page and its group's other meetings are never marked. */
const NONE: JoinedMeetings = { at: () => undefined, subscribe: () => () => undefined }

export const JoinedContext = createContext<JoinedMeetings>(NONE)

/**
 * When the visitor pressed Join for this meeting, while it is in "Return to a meeting": its card on the list is
 * marked for as long as its row is in the box, and no longer ("Clear this list", three hours, a fourth meeting).
 */
export function useJoinedAt(slug: string): number | undefined {
  const joined = useContext(JoinedContext)
  // The third argument: drawn without a browser (the app's shell at build time) no meeting is marked
  return useSyncExternalStore(
    joined.subscribe,
    () => joined.at(slug),
    () => undefined
  )
}
