import type { Meeting } from "@/meetingTypes"
import { telHref } from "@/utils/phone"

/** A value typed by a meeting's contact, or undefined when it is missing or only spaces. */
export const cleanValue = (value: string | null | undefined): string | undefined => {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed || undefined
}

/**
 * A web address that is safe to put in a link: http or https only. The rest stays as typed: 44 of OIAA's
 * meetings have a space inside their join link ("https://us02web.zoom.us/j/ 7926179050"), and they keep
 * their Join button, as before.
 */
export const webHref = (value: string | null | undefined): string | undefined => {
  const url = cleanValue(value)
  return url && /^https?:\/\/\S/i.test(url) ? url : undefined
}

export interface JoinDetailValues {
  /** The join notes (meeting ID, passcode), as typed */
  urlNotes?: string
  /** The phone number, as typed */
  phone?: string
  /** The phone notes, as typed */
  phoneNotes?: string
}

/** The join notes, the phone number and the phone notes. Some stored values are only spaces. */
export const getJoinDetails = (meeting: Meeting): JoinDetailValues => ({
  urlNotes: cleanValue(meeting.conference_url_notes),
  phone: cleanValue(meeting.conference_phone),
  phoneNotes: cleanValue(meeting.conference_phone_notes),
})

export interface JoinWays extends JoinDetailValues {
  /** The video link */
  url?: string
  /** The phone number as a tel: link, when it can be dialled safely */
  tel?: string
  /** The group's website and email */
  website?: string
  email?: string
  /**
   * With no link and no phone, the group's website (or else its email) takes the main button's place,
   * and is then left out of the group's buttons.
   */
  standIn?: "website" | "email"
}

export const getJoinWays = (meeting: Meeting): JoinWays => {
  const details = getJoinDetails(meeting)
  const url = webHref(meeting.conference_url)
  const website = webHref(meeting.groupWebsite)
  const email = cleanValue(meeting.groupEmail)
  const hasWayIn = [url, details.urlNotes, details.phone, details.phoneNotes].some(Boolean)
  return {
    ...details,
    url,
    tel: telHref(details.phone),
    website,
    email,
    standIn: hasWayIn ? undefined : website ? "website" : email ? "email" : undefined,
  }
}

/** Whether the join block has anything to draw: a way in, or a website or email standing in for one. */
export const hasJoinBlock = (ways: JoinWays): boolean =>
  [ways.url, ways.urlNotes, ways.phone, ways.phoneNotes, ways.standIn].some(Boolean)
