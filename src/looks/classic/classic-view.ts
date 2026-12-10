import type { MeetingTimes } from "@/looks/shared/meeting-view"
import { paragraphs } from "@/utils/linkify"

/** The old page's form of a time: the day's name, a space, the time with small letters, "Wednesday 7:15 pm". */
export const classicTime = (times: MeetingTimes | undefined): string | undefined =>
  times && `${times.userDay} ${times.userTime.toLowerCase()}`

/** The notes as the old page orders them: the group's, then the meeting's. */
export const classicNotes = (groupNotes: string | undefined, notes: string[] | undefined): string[] => [
  ...paragraphs(groupNotes),
  ...paragraphs(notes),
]
