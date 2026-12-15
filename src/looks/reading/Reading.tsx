// The shared styles first: the look's own rules come after them and win where both say the same thing
import "@/looks/shared/looks.css"
import "./reading.css"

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
  TagsText,
  TimeBlock,
} from "@/looks/shared/parts"
import { ListLoadingFrame } from "@/looks/shared/states"
import type {
  LookListProps,
  LookMeetingProps,
} from "@/looks/shared/types"
import { useJoinedAt } from "@/looks/shared/useJoinedAt"
import { useMeetingTimes } from "@/looks/shared/useMeetingTimes"

/** Reading: one quiet column, serif names, no boxes, everything open. */
function Block({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const { times, meetingTimeLine } = useMeetingTimes(meeting)
  const joinedAt = useJoinedAt(meeting.slug)
  return (
    <article className={joinedAt === undefined ? "m m-reading" : "m m-reading is-joined"}>
      <p className="m-time">
        <strong>{times ? `${times.userDay} ${times.userTime}` : t("ongoing")}</strong>
        {meetingTimeLine && (
          <span className="t-orig">
            <span className="sep" aria-hidden>
              {" · "}
            </span>
            {meetingTimeLine}
          </span>
        )}
      </p>
      <NameLink meeting={meeting} />
      <JoinedMark at={joinedAt} />
      <JoinBlock meeting={meeting} variant="inline" />
      <NotesFull lines={listNotes(meeting)} />
      <TagsText meeting={meeting} />
      <GroupActions meeting={meeting} kind="text" />
    </article>
  )
}

export function ReadingList({ meetings, visibleCount }: LookListProps) {
  return (
    <div className="list">
      {meetings.slice(0, visibleCount).map((meeting) => (
        <Block key={meeting.slug} meeting={meeting} />
      ))}
    </div>
  )
}

export function ReadingLoading() {
  return (
    <ListLoadingFrame>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="m m-reading">
          <Sk width="35%" />
          <Sk width="50%" height={26} />
          <Sk width="100%" height={44} />
          <Sk width="95%" />
          <Sk width="88%" />
          <Sk width="60%" />
        </div>
      ))}
    </ListLoadingFrame>
  )
}

export function ReadingMeeting({ meeting, group }: LookMeetingProps) {
  const { t } = useTranslation()
  return (
    <div className="mp mp-reading">
      <header className="mp-head">
        <TimeBlock meeting={meeting} />
        <MeetingName meeting={meeting} />
      </header>
      <JoinBlock meeting={meeting} variant="inline" />
      <GroupActions meeting={meeting} kind="text" />
      <NoteSections meeting={meeting} group={group} />
      <Facts meeting={meeting} asText title={t("meeting_details")} element="section" className="mp-sec" />
      <GroupMeetings meeting={meeting} group={group} />
    </div>
  )
}
