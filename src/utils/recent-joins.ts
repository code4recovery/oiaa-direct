import type { Meeting } from "@/meetingTypes"
import { webHref } from "@/utils/join-details"
import { telHref } from "@/utils/phone"

/**
 * "Return to a meeting": the meetings a visitor pressed Join for in this browser, so that after a disconnect one
 * press takes them back in. Kept in the browser's own storage for the site (localStorage), only after a Join press;
 * nothing is sent anywhere. Every value is public directory data.
 */

/** The Join button pressed: the video link, Join by Phone, or the group's website where a meeting has no link */
export type JoinWay = "video" | "phone" | "website"

export interface RecentJoin {
  /** The meeting's page: /group-info/<slug> */
  slug: string
  name: string
  way: JoinWay
  /** The link or the tel: number pressed. It opens the same room even if the meeting was renamed or removed since */
  href: string
  /** When, in milliseconds since 1970 */
  at: number
}

/** Kept for three hours after the press: long enough to get back in after a disconnect, no longer */
export const KEEP_MS = 3 * 60 * 60 * 1000
/** The box lists three meetings at most */
export const MAX_JOINS = 3

const STORAGE_KEY = "oiaa-meetings-joined"

const WAYS: readonly string[] = ["video", "phone", "website"] satisfies JoinWay[]

/** The number a tel: link dials, as people read it ("+13017158592,,670382735#") */
export const telNumber = (href: string): string => href.replace(/^tel:/, "").replace(/%23/g, "#")

/**
 * A whole entry, with a link that is safe to open: an http(s) address or a tel: number, as the Join buttons write
 * them (utils/join-details.ts, utils/phone.ts). What another script or an older version left is skipped.
 */
const isJoin = (value: unknown): value is RecentJoin => {
  if (typeof value !== "object" || value === null) return false
  const { slug, name, way, href, at } = value as Record<string, unknown>
  if (typeof slug !== "string" || !slug || typeof name !== "string") return false
  if (typeof way !== "string" || !WAYS.includes(way) || typeof href !== "string") return false
  if (typeof at !== "number" || !Number.isSafeInteger(at)) return false
  return way === "phone" ? telHref(telNumber(href)) === href : webHref(href) === href
}

/** null means no list. A failed read (undefined) must not overwrite an existing list. */
const storedText = (): string | null | undefined => {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return undefined
  }
}

const parse = (text: string | null | undefined): unknown[] => {
  if (!text) return []
  try {
    const value: unknown = JSON.parse(text)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

/** The meetings to offer, newest first: three at most, each once, each pressed less than three hours ago. */
export function recentJoins(now = Date.now(), text = storedText()): RecentJoin[] {
  const joins = parse(text)
    .filter(isJoin)
    .filter(({ at }) => at <= now && now - at < KEEP_MS)
    .sort((a, b) => b.at - a.at)
  const kept: RecentJoin[] = []
  for (const { slug, name, way, href, at } of joins) {
    if (kept.some((other) => other.slug === slug)) continue
    // Never carry arbitrary fields from storage into the UI or the next write.
    kept.push({ slug, name, way, href, at })
    if (kept.length === MAX_JOINS) break
  }
  return kept
}

const write = (joins: RecentJoin[]) => {
  try {
    if (joins.length) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(joins))
    else window.localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()
const tell = () => {
  for (const listener of [...listeners]) listener()
}

/**
 * Erase what is older than three hours, and anything unreadable: the next time the directory opens in this browser.
 * Writes only when something must go, so a browser that never pressed Join keeps nothing.
 */
export function forgetOldJoins(now = Date.now()) {
  const text = storedText()
  if (text == null) return
  const kept = recentJoins(now, text)
  if (JSON.stringify(kept) === text && kept.length) return
  // If even the shorter list exceeds quota, erase the key rather than retaining expired data.
  if (!write(kept) && kept.length) clearJoins()
}

/** A Join press: the meeting goes to the top of the list, once, with the button pressed and the time. */
export function rememberJoin(meeting: Pick<Meeting, "slug" | "name">, way: JoinWay, href: string, now = Date.now()) {
  const join: RecentJoin = { slug: meeting.slug, name: meeting.name, way, href, at: now }
  if (!isJoin(join)) return
  const text = storedText()
  if (text !== undefined) {
    const previous = recentJoins(now, text).filter((other) => other.slug !== join.slug)
    write([join, ...previous].slice(0, MAX_JOINS))
  }
  // Refresh even if the browser has started blocking access since the last press.
  tell()
}

/** "Clear this list" */
export function clearJoins() {
  if (!write([])) return false
  tell()
  return true
}

/**
 * Calls back when the list may have changed: a Join press or "Clear this list" on this page, or in another tab or
 * window of the site (the browser's storage event, also when the site's data is cleared there).
 */
export function onJoinsChange(listener: () => void): () => void {
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener()
  }
  listeners.add(listener)
  window.addEventListener("storage", fromOtherTab)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", fromOtherTab)
  }
}

/**
 * What a Join button needs to be remembered: a press (a click, Enter, a tap, or the middle button that opens it in
 * a new tab) notes the meeting. The link opens as before; nothing is held up or prevented.
 */
export function joinPress(meeting: Pick<Meeting, "slug" | "name">, way: JoinWay, href: string | undefined) {
  const press = () => {
    if (href) rememberJoin(meeting, way, href)
  }
  return {
    onClick: press,
    onAuxClick: (event: { button: number }) => {
      if (event.button === 1) press()
    },
  }
}
