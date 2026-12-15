// The shared styles first: the look's own rules come after them and win where both say the same thing
import "@/looks/shared/looks.css"
import "./join-panel.css"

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
import { NotesClamped } from "@/looks/shared/Notes"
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
import {
  getJoinWays,
  hasJoinBlock,
} from "@/utils/join-details"

/** The navy "How to join" panel: the button, the ID and passcode. */
function JoinPanel({ meeting }: { meeting: Meeting }) {
  return <JoinBlock meeting={meeting} variant="stack" caption className="m-join-panel-join" />
}

/** Join panel: what the meeting is on the left, how to get in on the right. */
function Card({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const { times, meetingTimeLine } = useMeetingTimes(meeting)
  const hasPanel = hasJoinBlock(getJoinWays(meeting))
  const joinedAt = useJoinedAt(meeting.slug)
  const shape = hasPanel ? "m m-join-panel" : "m m-join-panel m-join-panel--nojoin"
  return (
    <article className={joinedAt === undefined ? shape : `${shape} is-joined`}>
      <div className="m-join-panel-info">
        <p className="m-time">
          <strong>{times ? `${times.userDay} · ${times.userTime}` : t("ongoing")}</strong>
        </p>
        <NameLink meeting={meeting} />
        <JoinedMark at={joinedAt} />
        {meetingTimeLine && <p className="t-orig">{meetingTimeLine}</p>}
        <NotesClamped lines={listNotes(meeting)} clamp={3} />
        <Tags meeting={meeting} />
        <GroupActions meeting={meeting} kind="text" />
      </div>
      {hasPanel && <JoinPanel meeting={meeting} />}
    </article>
  )
}

export function JoinPanelList({ meetings, visibleCount }: LookListProps) {
  return (
    <div className="list">
      {meetings.slice(0, visibleCount).map((meeting) => (
        <Card key={meeting.slug} meeting={meeting} />
      ))}
    </div>
  )
}

export function JoinPanelLoading() {
  return (
    <ListLoadingFrame>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="m m-join-panel">
          <div className="m-join-panel-info">
            <Sk width="30%" />
            <Sk width="60%" height={22} />
            <Sk width="95%" />
            <Sk width="90%" />
            <Sk width="50%" />
          </div>
          <div className="join m-join-panel-join">
            <Sk width="40%" />
            <Sk width="100%" height={44} />
            <Sk width="80%" />
          </div>
        </div>
      ))}
    </ListLoadingFrame>
  )
}

export function JoinPanelMeeting({ meeting, group }: LookMeetingProps) {
  const hasPanel = hasJoinBlock(getJoinWays(meeting))
  return (
    <div className="mp mp-join-panel">
      <div className="mp-main">
        <header className="mp-head">
          <MeetingName meeting={meeting} />
          <TimeBlock meeting={meeting} />
        </header>
        {/* Below 1024px the panel sits here, in the content; from 1024px it is the column on the right */}
        {hasPanel && (
          <div className="mp-join-panel-phone">
            <JoinPanel meeting={meeting} />
          </div>
        )}
        <GroupActions meeting={meeting} kind="quiet" />
        <Facts meeting={meeting} />
        <NoteSections meeting={meeting} group={group} />
        <GroupMeetings meeting={meeting} group={group} />
      </div>
      {hasPanel && (
        <aside className="mp-aside">
          <JoinPanel meeting={meeting} />
        </aside>
      )}
    </div>
  )
}
