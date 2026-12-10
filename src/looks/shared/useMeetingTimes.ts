import { useTranslation } from "react-i18next"

import type { Meeting } from "@/meetingTypes"

import { meetingTimes } from "./meeting-view"

/** The visitor's day and time, and the meeting's own time when its zone is another. */
export function useMeetingTimes(meeting: Meeting) {
  const { t, i18n } = useTranslation()
  const times = meetingTimes(meeting, i18n.language)
  const meetingTimeLine =
    times && !times.sameZone
      ? `${t("meeting_time_label")} ${times.meetingDay} ${t("at")} ${times.meetingTime} (${times.zone})`
      : undefined
  return { times, meetingTimeLine }
}
