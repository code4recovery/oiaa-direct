import type { CSSProperties } from "react"

import {
  FaArrowLeft,
  FaClock,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import type { Meeting } from "@/meetingTypes"

import {
  factRows,
  type Tag,
  tagList,
  typeHelp,
} from "./meeting-view"
import { useMeetingTimes } from "./useMeetingTimes"
import type { TypeHelpLine } from "./useTypeHelp"

/** A meeting's name: the link to its page. The card around it is not a link. */
export function NameLink({ meeting, as: Heading = "h3" }: { meeting: Meeting; as?: "h2" | "h3" }) {
  return (
    <Heading className="m-name">
      <Link to={`/group-info/${meeting.slug}`}>
        <bdi>{meeting.name}</bdi>
      </Link>
    </Heading>
  )
}

const tagClass = (tag: Tag) =>
  tag.category === "type" ? `tag tag-${tag.code === "O" ? "open" : tag.code === "C" ? "closed" : "other"}` : "tag"

/** Every tag, wrapping to more lines. Open or Closed first and filled. */
export function Tags({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const tags = tagList(meeting, t)
  if (!tags.length) return null
  return (
    <ul className="tags">
      {tags.map((tag) => (
        <li key={`${tag.category}-${tag.code}`} className={tagClass(tag)}>
          {tag.label}
        </li>
      ))}
    </ul>
  )
}

/** The tags as one line of words (Reading). */
export function TagsText({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const tags = tagList(meeting, t)
  if (!tags.length) return null
  return (
    <p className="tags-text">
      {tags.map((tag, index) => (
        <span key={`${tag.category}-${tag.code}`}>
          {index > 0 && <span aria-hidden> · </span>}
          {index > 0 && <span className="sr">, </span>}
          {tag.category === "type" ? <strong>{tag.label}</strong> : tag.label}
        </span>
      ))}
    </p>
  )
}

interface FactsProps {
  meeting: Meeting
  /** The values as words with commas (Reading), not tags */
  asText?: boolean
  /** A heading above the rows ("Meeting Details") */
  title?: string
  /** The box the rows are drawn in, when there is one */
  element?: "aside" | "section" | "div"
  className?: string
}

/** "Meeting Details": the tags by kind. A kind with nothing in it has no heading; no tags at all, nothing is drawn. */
export function Facts({ meeting, asText = false, title, element: Box = "div", className }: FactsProps) {
  const { t } = useTranslation()
  const rows = factRows(meeting, t)
  if (!rows.length) return null
  const list = (
    <dl className={asText ? "facts facts--text" : "facts"}>
      {rows.map((row) => (
        <div key={row.category} className="fact">
          <dt>{row.title}</dt>
          <dd>
            {asText ? (
              row.tags.map((tag) => tag.label).join(", ")
            ) : (
              <ul className="tags">
                {row.tags.map((tag) => (
                  <li key={tag.code} className={tagClass(tag)}>
                    {tag.label}
                  </li>
                ))}
              </ul>
            )}
            {row.tags.map((tag) => {
              const help = tag.category === "type" ? typeHelp(t, tag.code) : undefined
              return help ? (
                <p key={tag.code} className="fact-help">
                  {help}
                </p>
              ) : null
            })}
          </dd>
        </div>
      ))}
    </dl>
  )
  if (!title && !className) return list
  return (
    <Box className={className}>
      {title && <h2>{title}</h2>}
      {list}
    </Box>
  )
}

/** The lines of useTypeHelp, in plain view: the word in bold, then the sentence. Nothing to click. */
export function TypeHelp({ lines, className }: { lines: TypeHelpLine[]; className: string }) {
  if (!lines.length) return null
  return (
    <div className={className}>
      {lines.map((line) => (
        <p key={line.code}>
          <strong>{line.label}</strong> <span id={line.id}>{line.text}</span>
        </p>
      ))}
    </div>
  )
}

/** A meeting's name as the heading of its own page. */
export function MeetingName({ meeting }: { meeting: Meeting }) {
  return (
    <h1 className="mp-name">
      <bdi>{meeting.name}</bdi>
    </h1>
  )
}

/** The time block of a meeting's page: the visitor's day and time, the meeting's own, the length. */
export function TimeBlock({ meeting }: { meeting: Meeting }) {
  const { t } = useTranslation()
  const { times, meetingTimeLine } = useMeetingTimes(meeting)
  return (
    <div className="mp-times">
      <p className="mp-t1">
        <FaClock className="ic" size={16} aria-hidden focusable="false" />
        <strong>{times ? `${times.userDay} ${t("at")} ${times.userTime}` : t("ongoing")}</strong>
        {meetingTimeLine && <span className="mp-yours">{t("your_local_time")}</span>}
      </p>
      {meetingTimeLine && <p className="mp-t2">{meetingTimeLine}</p>}
      {times && meeting.duration ? <p className="mp-t2">{t("minutes", { count: meeting.duration })}</p> : null}
    </div>
  )
}

export function BackLink() {
  const { t } = useTranslation()
  return (
    <Link className="back" to="/">
      <FaArrowLeft className="ic" size={16} aria-hidden focusable="false" />
      <span>{t("back_to_meetings")}</span>
    </Link>
  )
}

/** A grey block of the loading state. */
export function Sk({ width, height = 14, style }: { width: string; height?: number; style?: CSSProperties }) {
  return <span className="sk" style={{ width, height, ...style }} />
}
