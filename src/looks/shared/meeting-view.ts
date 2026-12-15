import type { TFunction } from "i18next"
import { DateTime } from "luxon"

import {
  CATEGORY_KEYS,
  type CategoryKey,
  type Meeting,
} from "@/meetingTypes"
import { paragraphs } from "@/utils/linkify"

/** The notes on the list: the meeting's, then its group's, as paragraphs. */
export const listNotes = (meeting: Meeting): string[] => [
  ...paragraphs(meeting.notes),
  ...paragraphs(meeting.groupNotes),
]

export interface MeetingTimes {
  /** The visitor's own day and time, "Friday", "5:15 PM" */
  userDay: string
  userTime: string
  /** The meeting's own day and time, in its time zone */
  meetingDay: string
  meetingTime: string
  /** The meeting's zone for people, "America/New York" */
  zone: string
  /** The visitor is in the meeting's own zone: the meeting's time is not shown twice */
  sameZone: boolean
}

const TIME_FORMAT = { hour: "numeric", minute: "2-digit", hour12: true } as const

/** A meeting's start in the visitor's zone and in its own. Undefined for an ongoing meeting (no day and time). */
export function meetingTimes(
  meeting: Pick<Meeting, "timeUTC" | "timezone">,
  language: string,
  visitorZone = DateTime.local().zoneName
): MeetingTimes | undefined {
  if (!meeting.timeUTC || !meeting.timezone) return undefined
  const start = DateTime.fromISO(meeting.timeUTC, { zone: "utc" }).setLocale(language)
  if (!start.isValid) return undefined
  const user = start.setZone(visitorZone)
  const own = start.setZone(meeting.timezone)
  if (!own.isValid) return undefined
  return {
    userDay: user.toFormat("cccc"),
    userTime: user.toLocaleString(TIME_FORMAT),
    meetingDay: own.toFormat("cccc"),
    meetingTime: own.toLocaleString(TIME_FORMAT),
    zone: meeting.timezone.replace(/_/g, " "),
    sameZone: meeting.timezone === visitorZone,
  }
}

const NAMESPACE: Record<CategoryKey, string> = {
  type: "types",
  formats: "formats",
  features: "features",
  communities: "communities",
  languages: "languages",
}

export interface Tag {
  category: CategoryKey
  code: string
  label: string
}

const codesOf = (meeting: Meeting, category: CategoryKey): string[] => {
  const value = meeting[category] as unknown
  const list = Array.isArray(value) ? value : value ? [value] : []
  return list.filter((code): code is string => typeof code === "string" && code.trim() !== "")
}

const labelOf = (t: TFunction, category: CategoryKey, code: string) =>
  t(`${NAMESPACE[category]}.${code}`, { defaultValue: code.toUpperCase() })

/** Every tag of a meeting, in the plugin's own words: Open or Closed first, then formats, features, communities, languages. */
export function tagList(meeting: Meeting, t: TFunction): Tag[] {
  return CATEGORY_KEYS.flatMap((category) =>
    codesOf(meeting, category).map((code) => ({ category, code, label: labelOf(t, category, code) }))
  )
}

/** What a meeting type means, in one sentence ("Anyone may attend."): only Open and Closed have one. */
export function typeHelp(t: TFunction, code: string): string | undefined {
  if (code !== "O" && code !== "C") return undefined
  return t(`type_help.${code}`, { defaultValue: "" }) || undefined
}

export interface FactRow {
  category: CategoryKey
  title: string
  tags: Tag[]
}

const FACT_TITLE: Record<CategoryKey, string> = {
  type: "filter_meeting_type",
  formats: "filter_formats",
  features: "filter_features",
  communities: "filter_communities",
  languages: "filter_languages",
}

/** The tags by kind, for "Meeting Details". A kind with no tags has no row, so no heading stands empty. */
export function factRows(meeting: Meeting, t: TFunction): FactRow[] {
  return CATEGORY_KEYS.map((category) => ({
    category,
    title: t(FACT_TITLE[category]),
    tags: codesOf(meeting, category).map((code) => ({ category, code, label: labelOf(t, category, code) })),
  })).filter((row) => row.tags.length > 0)
}
