import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import type {
  Meeting,
  RelatedGroupInfo,
} from "@/meetingTypes"
import { paragraphs } from "@/utils/linkify"

import { CalendarButton } from "./GroupActions"
import { meetingTimes } from "./meeting-view"
import { NotesFull } from "./Notes"

interface SectionProps {
  meeting: Meeting
  group: RelatedGroupInfo
  /** A box to draw the section in (a card); nothing is drawn when the section is empty */
  className?: string
}

/** "Meeting Information" (the meeting's notes) and "Group Notes" (the group's). A section with nothing is left out. */
export function NoteSections({ meeting, group, className }: SectionProps) {
  const { t } = useTranslation()
  const sections = [
    { title: t("meeting_information"), lines: paragraphs(meeting.notes) },
    { title: t("group_notes"), lines: paragraphs(group.groupInfo.notes ?? meeting.groupNotes) },
  ].filter((section) => section.lines.length > 0)
  if (!sections.length) return null
  const content = sections.map((section) => (
    <section key={section.title} className="mp-sec">
      <h2>{section.title}</h2>
      <NotesFull lines={section.lines} />
    </section>
  ))
  return className ? <div className={className}>{content}</div> : <>{content}</>
}

/** The group's meetings: day and time, the name as a link (not for the meeting on show), Add to Calendar. */
export function GroupMeetings({ meeting, group, className }: SectionProps) {
  const { t, i18n } = useTranslation()
  if (!group.groupMeetings.length) return null
  // U+2068 and U+2069 isolate the name, as <bdi> does, inside the translated sentence
  const title = t("all_meetings", { name: `\u2068${group.groupInfo.name}\u2069` })
  const section = (
    <section className="mp-sec mp-group">
      <h2>{title}</h2>
      <ul className="g-list">
        {group.groupMeetings.map((other) => {
          const times = meetingTimes(other, i18n.language)
          const isThis = other.slug === meeting.slug
          return (
            <li key={other.slug} className={isThis ? "g-row is-this" : "g-row"}>
              <span className="g-when">
                {times ? (
                  <>
                    <strong>{times.userDay}</strong> {times.userTime}
                  </>
                ) : (
                  <strong>{t("ongoing")}</strong>
                )}
              </span>
              {isThis ? (
                <span className="g-name" aria-current="page">
                  <bdi>{other.name}</bdi>
                </span>
              ) : (
                <Link className="g-name" to={`/group-info/${other.slug}`}>
                  <bdi>{other.name}</bdi>
                </Link>
              )}
              <span>
                <CalendarButton meeting={other} className="btn btn-text" align="end" />
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
  return className ? <div className={className}>{section}</div> : section
}
