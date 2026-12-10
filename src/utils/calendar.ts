import { DateTime } from "luxon"

import i18n from "@/i18n"
import type { Meeting } from "@/meetingTypes"
import { isScheduledMeeting } from "@/utils/meetings-utils"

const generateICS = (meeting: Meeting, isRecurring = false): string => {
  if (!isScheduledMeeting(meeting)) {
    throw new Error('Meeting must have timeUTC and timezone')
  }
  
  const startDate = DateTime.fromISO(meeting.timeUTC, { zone: 'utc' })
  .setZone(meeting.timezone)
  const endDate = startDate.plus({ hours: 1 }) // Assume 1-hour meetings
  
  const formatICSDate = (date: DateTime): string =>
  date.toFormat("yyyyMMdd'T'HHmmss")

  const startDateICS = formatICSDate(startDate)
  const endDateICS = formatICSDate(endDate)
  const now = formatICSDate(DateTime.now().toUTC())

  const uid = `${meeting.slug}-${startDateICS}@oiaa-direct.com`

  const description = [
    (meeting.notes ?? ''),
    meeting.conference_url ? i18n.t("ics_join", { url: meeting.conference_url }) : '',
    meeting.conference_phone ? i18n.t("ics_phone", { phone: meeting.conference_phone }) : '',
    meeting.groupEmail ? i18n.t("ics_contact", { email: meeting.groupEmail }) : '',
    meeting.groupWebsite ? i18n.t("ics_website", { url: meeting.groupWebsite }) : '',
  ].filter(Boolean).join('\\n\\n')

  const location = meeting.conference_url ?? i18n.t("online_meeting")

  const recurrenceRule = isRecurring ? '\nRRULE:FREQ=WEEKLY;BYDAY=' + 
    ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][startDate.weekday % 7] : ''

  const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//OIAA Direct//Meeting Calendar//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:${uid}
DTSTART;TZID=${meeting.timezone}:${startDateICS}
DTEND;TZID=${meeting.timezone}:${endDateICS}
DTSTAMP:${now}Z
SUMMARY:${meeting.name}
DESCRIPTION:${description}
LOCATION:${location}${recurrenceRule}
STATUS:CONFIRMED
TRANSP:OPAQUE
BEGIN:VALARM
TRIGGER:-PT15M
ACTION:DISPLAY
DESCRIPTION:${i18n.t("meeting_reminder")}
END:VALARM
END:VEVENT
END:VCALENDAR`

  return icsContent
}

export const downloadICS = (meeting: Meeting, isRecurring = false) => {
  const icsContent = generateICS(meeting, isRecurring)
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  
  const link = document.createElement('a')
  link.href = url
  link.download = `${meeting.slug}${isRecurring ? '-recurring' : ''}.ics`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const generateCalendarUrls = (meeting: Meeting, isRecurring = false) => {
  if (!isScheduledMeeting(meeting)) {
    throw new Error('Meeting must have timeUTC and timezone')
  }
  
  const startDate = DateTime.fromISO(meeting.timeUTC, { zone: 'utc' })
  const endDate = startDate.plus({ hours: 1 })
  
  const googleStartDate = startDate.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'")
  const googleEndDate = endDate.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'")
  const googleDetails = encodeURIComponent([
    meeting.notes ?? '',
    meeting.conference_url ? `Join: ${meeting.conference_url}` : '',
    meeting.groupEmail ? `Contact: ${meeting.groupEmail}` : '',
  ].filter(Boolean).join('\n\n'))
  
  const googleLocation = encodeURIComponent(
    meeting.conference_url ?? i18n.t("online_meeting")
  )

  const recurrence = isRecurring ? '&recur=RRULE:FREQ=WEEKLY' : ''

  return {
    google:`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(meeting.name)}&dates=${googleStartDate}/${googleEndDate}&details=${googleDetails}&location=${googleLocation}&ctz=${encodeURIComponent(meeting.timezone)}${recurrence}`,
    outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(meeting.name)}&startdt=${startDate.toISO() ?? ''}&enddt=${endDate.toISO() ?? ''}&body=${googleDetails}&location=${googleLocation}`,
    yahoo: `https://calendar.yahoo.com/?v=60&view=d&type=20&title=${encodeURIComponent(meeting.name)}&st=${googleStartDate}&et=${googleEndDate}&desc=${googleDetails}&in_loc=${googleLocation}`,
  }
}
