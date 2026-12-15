import { useId } from "react"

import {
  HiOutlineLink,
  HiOutlinePhone,
  HiOutlineVideoCamera,
} from "react-icons/hi2"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { joinedTime } from "@/looks/shared/meeting-view"
import type { ReturnBoxProps } from "@/looks/shared/types"
import {
  joinPress,
  type RecentJoin,
  telNumber,
} from "@/utils/recent-joins"
import { getServiceProviderNameFromUrl } from "@/utils/videoServices"

const ic = { className: "cl-ic", size: 18, "aria-hidden": true, focusable: "false" } as const

/** The blue button the visitor pressed, in Classic's words: the service's name ("Zoom"), "Phone", "Website". */
function JoinButton({ join, describedBy }: { join: RecentJoin; describedBy: string }) {
  const { t } = useTranslation()
  const press = joinPress(join, join.way, join.href)
  if (join.way === "phone") {
    return (
      <a
        className="cl-btn cl-btn--blue"
        href={join.href}
        title={t("call_phone", { phone: telNumber(join.href) })}
        aria-describedby={describedBy}
        {...press}
      >
        <HiOutlinePhone {...ic} />
        <span>{t("phone")}</span>
      </a>
    )
  }
  const service = join.way === "video" ? getServiceProviderNameFromUrl(join.href) : undefined
  return (
    <a
      className="cl-btn cl-btn--blue"
      href={join.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-describedby={describedBy}
      {...press}
    >
      {join.way === "website" ? <HiOutlineLink {...ic} /> : <HiOutlineVideoCamera {...ic} />}
      <span>{join.way === "website" ? t("website") : service?.isOk() ? service.value : t("join_meeting")}</span>
    </a>
  )
}

function Row({ join }: { join: RecentJoin }) {
  const { t, i18n } = useTranslation()
  const nameId = useId()
  return (
    <li className="cl-card cl-rtm-row">
      <div className="cl-rtm-what">
        <Link id={nameId} className="cl-rtm-name" to={`/group-info/${join.slug}`}>
          <bdi>{join.name || join.slug}</bdi>
        </Link>
        <span className="cl-rtm-time">
          {t("return_joined_at", { time: joinedTime(join.at, i18n.language).toLowerCase() })}
        </span>
      </div>
      <JoinButton join={join} describedBy={nameId} />
    </li>
  )
}

/**
 * "Return to a meeting" in Classic, above the search and the filters, always light: the heading, the old page's
 * white card per meeting (its name, the time of the press and, under them, the blue button pressed, as on a card of
 * the list), then the note and "Clear this list". The heading and the note are about the whole list and stand
 * outside the cards. Up to three cards side by side; one under another on a phone.
 */
export function ClassicReturn({ joins, onClear }: ReturnBoxProps) {
  const { t } = useTranslation()
  const titleId = useId()
  return (
    <section className="cl-rtm" aria-labelledby={titleId}>
      <h2 id={titleId} className="cl-rtm-title">
        {t("return_title")}
      </h2>
      <ul className="cl-rtm-rows" role="list">
        {joins.map((join) => (
          <Row key={join.slug} join={join} />
        ))}
      </ul>
      <div className="cl-rtm-foot">
        <p>{t("return_note")}</p>
        <button type="button" className="cl-clear" onClick={onClear}>
          {t("return_clear")}
        </button>
      </div>
    </section>
  )
}
