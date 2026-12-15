// The shared styles first: the look's own rules come after them and win where both say the same thing
import "@/looks/shared/looks.css"
import "./classic.css"

import {
  Fragment,
  type ReactNode,
  useId,
  useState,
} from "react"

import {
  HiOutlineCalendar,
  HiOutlineChevronDown,
  HiOutlineEnvelope,
  HiOutlineLink,
  HiOutlinePhone,
  HiOutlineVideoCamera,
} from "react-icons/hi2"
import { useTranslation } from "react-i18next"
import {
  Link,
  useSearchParams,
} from "react-router"

import { LinkedText } from "@/components/meetings/LinkedText"
import type { Meeting } from "@/meetingTypes"
import { CalendarButton } from "@/looks/shared/GroupActions"
import { JoinedMark } from "@/looks/shared/JoinedMark"
import {
  meetingTimes,
  tagList,
} from "@/looks/shared/meeting-view"
import { NotesFull } from "@/looks/shared/Notes"
import {
  MeetingName,
  NameLink,
} from "@/looks/shared/parts"
import type {
  LookListProps,
  LookMeetingProps,
} from "@/looks/shared/types"
import { useJoinedAt } from "@/looks/shared/useJoinedAt"
import { useMeetingTimes } from "@/looks/shared/useMeetingTimes"
import { getJoinWays } from "@/utils/join-details"
import { dialBreakParts } from "@/utils/linkify"
import { isScheduledMeeting } from "@/utils/meetings-utils"
import { joinPress } from "@/utils/recent-joins"
import { getServiceProviderNameFromUrl } from "@/utils/videoServices"

import {
  classicNotes,
  classicTime,
} from "./classic-view"
import { Spinner } from "./states"

const ic = { className: "cl-ic", size: 18, "aria-hidden": true, focusable: "false" } as const

/** A phone's dial string, with a place to break the line after each run of commas or # */
const dialText = (text: string) =>
  dialBreakParts(text).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ))

/**
 * The ways in, one line each: a blue button with the service's name ("Zoom") and, beside it, the join notes as the
 * meeting's contact typed them; then "Phone", which dials, with the number and the phone notes beside it. With no
 * link and no phone nothing is drawn here: the group's Email and Website stay grey below, as on the old page.
 * A press on the blue buttons or on the number puts the meeting in "Return to a meeting" (ClassicReturn.tsx).
 */
export function ClassicJoin({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const ways = getJoinWays(meeting)
  const rows: ReactNode[] = []

  if (ways.url || ways.urlNotes) {
    const service = ways.url ? getServiceProviderNameFromUrl(ways.url) : undefined
    rows.push(
      <div key="video" className="cl-join-row">
        {ways.url && (
          <a
            className="cl-btn cl-btn--blue"
            href={ways.url}
            target="_blank"
            rel="noopener noreferrer"
            {...joinPress(meeting, "video", ways.url)}
          >
            <HiOutlineVideoCamera {...ic} />
            <span>{service?.isOk() ? service.value : t("join_meeting")}</span>
          </a>
        )}
        {ways.urlNotes && (
          <div className="cl-jn" translate="no" dir="auto">
            <LinkedText text={ways.urlNotes} />
          </div>
        )}
      </div>
    )
  }

  if (ways.phone || ways.phoneNotes) {
    rows.push(
      <div key="phone" className="cl-join-row">
        {ways.tel && ways.phone && (
          <a
            className="cl-btn cl-btn--blue"
            href={ways.tel}
            title={t("call_phone", { phone: ways.phone })}
            {...joinPress(meeting, "phone", ways.tel)}
          >
            <HiOutlinePhone {...ic} />
            <span>{t("phone")}</span>
          </a>
        )}
        <div className="cl-jn" translate="no" dir="auto">
          {ways.phone && (
            <bdi>
              {ways.tel ? (
                <a href={ways.tel} {...joinPress(meeting, "phone", ways.tel)}>
                  {dialText(ways.phone)}
                </a>
              ) : (
                dialText(ways.phone)
              )}
            </bdi>
          )}
          {ways.phone && ways.phoneNotes && "\n"}
          {ways.phoneNotes && <LinkedText text={ways.phoneNotes} dial />}
        </div>
      </div>
    )
  }

  if (!rows.length) return null
  return (
    <div className="cl-join" role="group" aria-label={t("how_to_join")}>
      {rows}
    </div>
  )
}

/**
 * The group's grey buttons: Email, Website, and Calendar for a meeting with a day and time. Where the meeting has no
 * link and no phone, Website is its way in: a press puts it in "Return to a meeting".
 */
export function ClassicButtons({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const ways = getJoinWays(meeting)
  if (!ways.email && !ways.website && !isScheduledMeeting(meeting)) return null
  return (
    <div className="cl-acts">
      {ways.email && (
        <a className="cl-btn cl-btn--grey" href={`mailto:${ways.email}`}>
          <HiOutlineEnvelope {...ic} />
          <span>{t("email")}</span>
        </a>
      )}
      {ways.website && (
        <a
          className="cl-btn cl-btn--grey"
          href={ways.website}
          target="_blank"
          rel="noopener noreferrer"
          {...(ways.standIn === "website" ? joinPress(meeting, "website", ways.website) : {})}
        >
          <HiOutlineLink {...ic} />
          <span>{t("website")}</span>
        </a>
      )}
      <CalendarButton
        meeting={meeting}
        className="cl-btn cl-btn--grey"
        face={
          <>
            <HiOutlineCalendar {...ic} />
            <span>{t("calendar")}</span>
            <HiOutlineChevronDown {...ic} />
          </>
        }
      />
    </div>
  )
}

/** The tags in the plugin's order and words; the tag of a filter the visitor chose is drawn at full strength. */
export function ClassicTags({ meeting, chosen }: { meeting: Meeting; chosen?: URLSearchParams }) {
  const { t } = useTranslation()
  const tags = tagList(meeting, t)
  if (!tags.length) return null
  return (
    <ul className="cl-tags">
      {tags.map((tag) => (
        <li
          key={`${tag.category}-${tag.code}`}
          className={chosen?.getAll(tag.category).includes(tag.code) ? "cl-tag is-chosen" : "cl-tag"}
        >
          {tag.label}
        </li>
      ))}
    </ul>
  )
}

/** A meeting on the list: the old page's card, every part open. */
function Card({ meeting, chosen }: { meeting: Meeting; chosen: URLSearchParams }) {
  const { t } = useTranslation()
  const { times } = useMeetingTimes(meeting)
  const joinedAt = useJoinedAt(meeting.slug)
  return (
    <article className={joinedAt === undefined ? "cl-card" : "cl-card is-joined"}>
      <div className="cl-head">
        <NameLink meeting={meeting} />
        <JoinedMark at={joinedAt} lower />
        <p className="cl-time">{classicTime(times) ?? t("ongoing")}</p>
      </div>
      <ClassicJoin meeting={meeting} />
      <NotesFull lines={classicNotes(meeting.groupNotes, meeting.notes)} />
      <ClassicButtons meeting={meeting} />
      <ClassicTags meeting={meeting} chosen={chosen} />
    </article>
  )
}

export function ClassicList({ meetings, visibleCount }: LookListProps) {
  const [chosen] = useSearchParams()
  return (
    <div className="cl-list">
      {meetings.slice(0, visibleCount).map((meeting) => (
        <Card key={meeting.slug} meeting={meeting} chosen={chosen} />
      ))}
    </div>
  )
}

/** The list while it loads: "Meetings" at once, the count when the meetings come; the old page's spinner. */
export function ClassicListLoading() {
  const { t } = useTranslation()
  return (
    <>
      <div className="summary">
        <h2>{t("meetings")}</h2>
      </div>
      <Spinner />
    </>
  )
}

/**
 * The group's meetings on a meeting's page, as the old page's row: their number, the group's name and an arrow;
 * closed at first. Open, each meeting has its day and time and its name as a link; the meeting on show is not a link.
 */
function GroupMeetings({ meeting, group }: LookMeetingProps) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const rowsId = useId()
  if (group.groupMeetings.length < 2) return null
  return (
    // U+2068 and U+2069 isolate the name, as <bdi> does, inside the translated sentence
    <section className="cl-group" data-open={open} aria-label={t("all_meetings", { name: `\u2068${group.groupInfo.name}\u2069` })}>
      <button
        type="button"
        className="cl-group-h"
        aria-expanded={open}
        aria-controls={rowsId}
        onClick={() => {
          setOpen((value) => !value)
        }}
      >
        <span className="cl-badge">{group.groupMeetings.length}</span>
        <span className="cl-group-name">
          <bdi>{group.groupInfo.name}</bdi>
        </span>
        <HiOutlineChevronDown {...ic} size={20} />
      </button>
      <ul id={rowsId} className="cl-group-rows" hidden={!open}>
        {group.groupMeetings.map((other) => (
          <li key={other.slug} className="cl-group-row">
            <span>{classicTime(meetingTimes(other, i18n.language)) ?? t("ongoing")}</span>
            {other.slug === meeting.slug ? (
              <span aria-current="page">
                <bdi>{other.name}</bdi>
              </span>
            ) : (
              <Link to={`/group-info/${other.slug}`}>
                <bdi>{other.name}</bdi>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * A meeting's own page: the list's card, alone, in the list's column. Under the name the meeting's own time and
 * zone when they are not the visitor's, and its length; the group's meetings between the buttons and the tags.
 */
export function ClassicMeeting({ meeting, group }: LookMeetingProps) {
  const { t } = useTranslation()
  const { times, meetingTimeLine } = useMeetingTimes(meeting)
  const length = times && meeting.duration ? t("minutes", { count: meeting.duration }) : undefined
  const zoneLine = [meetingTimeLine, length].filter(Boolean).join(" · ")
  return (
    <article className="cl-card cl-col">
      <div className="cl-head">
        <MeetingName meeting={meeting} />
        <p className="cl-time">
          {classicTime(times) ?? t("ongoing")}
          {meetingTimeLine && ` ${t("your_local_time")}`}
        </p>
        {zoneLine && <p className="cl-zone-line">{zoneLine}</p>}
      </div>
      <ClassicJoin meeting={meeting} />
      <NotesFull lines={classicNotes(group.groupInfo.notes ?? meeting.groupNotes, meeting.notes)} />
      <ClassicButtons meeting={meeting} />
      <GroupMeetings meeting={meeting} group={group} />
      <ClassicTags meeting={meeting} />
    </article>
  )
}
