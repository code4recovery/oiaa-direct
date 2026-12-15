// The shared styles first: the look's own rules come after them and win where both say the same thing
import "@/looks/shared/looks.css"
import "./full-cards.css"

import { FaClock } from "react-icons/fa"
import { useTranslation } from "react-i18next"

import type { Meeting } from "@/meetingTypes"
import { GroupActions } from "@/looks/shared/GroupActions"
import { JoinBlock } from "@/looks/shared/JoinBlock"
import { JoinedMark } from "@/looks/shared/JoinedMark"
import {
  GroupMeetings,
  NoteSections,
} from "@/looks/shared/MeetingSections"
import { listNotes } from "@/looks/shared/meeting-view"
import { NotesFull } from "@/looks/shared/Notes"
import {
  Facts,
  MeetingName,
  NameLink,
  Sk,
  Tags,
  TimeBlock,
} from "@/looks/shared/parts"
import { ListLoadingFrame } from "@/looks/shared/states"
import type {
  LookListProps,
  LookMeetingProps,
} from "@/looks/shared/types"
import { useJoinedAt } from "@/looks/shared/useJoinedAt"
import { useMeetingTimes } from "@/looks/shared/useMeetingTimes"

/** Full cards: every meeting open on the list, nothing folded. */
function Card({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const { times, meetingTimeLine } = useMeetingTimes(meeting)
  const joinedAt = useJoinedAt(meeting.slug)
  return (
    <article className={joinedAt === undefined ? "m m-full-cards" : "m m-full-cards is-joined"}>
      <NameLink meeting={meeting} />
      <JoinedMark at={joinedAt} />
      <p className="m-time">
        <FaClock className="ic" size={16} aria-hidden focusable="false" />
        <strong>{times ? `${times.userDay} ${times.userTime}` : t("ongoing")}</strong>
        {meetingTimeLine && <span className="t-orig">{meetingTimeLine}</span>}
      </p>
      <JoinBlock meeting={meeting} variant="box" />
      <NotesFull lines={listNotes(meeting)} />
      <GroupActions meeting={meeting} kind="quiet" />
      <Tags meeting={meeting} />
    </article>
  )
}

export function FullCardsList({ meetings, visibleCount }: LookListProps) {
  return (
    <div className="list">
      {meetings.slice(0, visibleCount).map((meeting) => (
        <Card key={meeting.slug} meeting={meeting} />
      ))}
    </div>
  )
}

export function FullCardsLoading() {
  return (
    <ListLoadingFrame>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="m m-full-cards is-sk">
          <Sk width="50%" height={22} />
          <Sk width="35%" />
          <Sk width="100%" height={56} />
          <Sk width="95%" />
          <Sk width="88%" />
          <Sk width="60%" />
        </div>
      ))}
    </ListLoadingFrame>
  )
}

export function FullCardsMeeting({ meeting, group }: LookMeetingProps) {
  const { t } = useTranslation()
  return (
    <div className="mp mp-full-cards">
      <div className="mp-main">
        <header className="mp-head mp-card">
          <MeetingName meeting={meeting} />
          <TimeBlock meeting={meeting} />
          <JoinBlock meeting={meeting} variant="box" />
          <GroupActions meeting={meeting} kind="quiet" />
        </header>
        <NoteSections meeting={meeting} group={group} className="mp-card" />
        <GroupMeetings meeting={meeting} group={group} className="mp-card" />
      </div>
      <Facts meeting={meeting} title={t("meeting_details")} element="aside" className="mp-aside mp-card" />
    </div>
  )
}
