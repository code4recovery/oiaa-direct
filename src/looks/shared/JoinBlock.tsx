import { useId } from "react"

import {
  FaEnvelope,
  FaGlasses,
  FaKey,
  FaLink,
  FaPhoneAlt,
  FaVideo,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"

import { LinkedText } from "@/components/meetings/LinkedText"
import type { Meeting } from "@/meetingTypes"
import { getJoinWays } from "@/utils/join-details"
import { joinPress } from "@/utils/recent-joins"
import { getServiceProviderNameFromUrl } from "@/utils/videoServices"

export interface JoinBlockProps {
  meeting: Meeting
  /** box: one tinted box, details beside each button; stack: details under each button; inline: a strip */
  variant: "box" | "stack" | "inline"
  /** Show the words "How to join" above the buttons (Join panel). Otherwise they name the block for a screen reader */
  caption?: boolean
  className?: string
}

const iconProps = { className: "ic", size: 16, "aria-hidden": true, focusable: "false" } as const

/**
 * How to join: one line per way in, the button and the join details as the meeting's contact typed them.
 * With no link and no phone, the group's website (or else its email) takes the main button's place.
 * Draws nothing when there is no way in at all. A press on the video, phone or website button puts the meeting in
 * "Return to a meeting" (utils/recent-joins.ts); the email button does not.
 */
export function JoinBlock({ meeting, variant, caption = false, className }: JoinBlockProps) {
  const { t } = useTranslation()
  const captionId = useId()
  const ways = getJoinWays(meeting)
  const rows = []

  if (ways.url || ways.urlNotes) {
    const service = ways.url ? getServiceProviderNameFromUrl(ways.url) : undefined
    const label = service?.isOk() ? t("join_service", { service: service.value }) : t("join_meeting")
    const VideoIcon = service?.isOk() && service.value === "Virtual Reality" ? FaGlasses : FaVideo
    rows.push(
      <div key="video" className="join-row">
        {ways.url && (
          <a
            className="btn btn-primary"
            href={ways.url}
            target="_blank"
            rel="noopener noreferrer"
            {...joinPress(meeting, "video", ways.url)}
          >
            <VideoIcon {...iconProps} />
            <span>{label}</span>
          </a>
        )}
        {ways.urlNotes && (
          <div className="jn" translate="no" dir="auto">
            <LinkedText text={ways.urlNotes} />
          </div>
        )}
      </div>
    )
  }

  if (ways.phone || ways.phoneNotes) {
    rows.push(
      <div key="phone" className="join-row">
        {ways.tel && ways.phone && (
          <a
            className={ways.url ? "btn btn-outline" : "btn btn-primary"}
            href={ways.tel}
            title={t("call_phone", { phone: ways.phone })}
            {...joinPress(meeting, "phone", ways.tel)}
          >
            <FaPhoneAlt {...iconProps} />
            <span>{t("join_by_phone")}</span>
          </a>
        )}
        <div className="jn" translate="no" dir="auto">
          {ways.phone && (
            <>
              {t("phone_label")}{" "}
              <bdi>
                <LinkedText text={ways.phone} dial />
              </bdi>
            </>
          )}
          {ways.phone && ways.phoneNotes && "\n"}
          {ways.phoneNotes && <LinkedText text={ways.phoneNotes} dial />}
        </div>
      </div>
    )
  }

  if (ways.standIn === "website" && ways.website) {
    rows.push(
      <div key="website" className="join-row">
        <a
          className="btn btn-primary"
          href={ways.website}
          target="_blank"
          rel="noopener noreferrer"
          {...joinPress(meeting, "website", ways.website)}
        >
          <FaLink {...iconProps} />
          <span>{t("visit_website")}</span>
        </a>
      </div>
    )
  } else if (ways.standIn === "email" && ways.email) {
    rows.push(
      <div key="email" className="join-row">
        <a className="btn btn-primary" href={`mailto:${ways.email}`}>
          <FaEnvelope {...iconProps} />
          <span>{t("email_group")}</span>
        </a>
      </div>
    )
  }

  if (!rows.length) return null

  const classes = ["join", `join--${variant}`, className].filter(Boolean).join(" ")
  return caption ? (
    <div className={classes} role="group" aria-labelledby={captionId}>
      <p className="join-cap" id={captionId}>
        <FaKey className="ic" size={14} aria-hidden focusable="false" />
        <span>{t("how_to_join")}</span>
      </p>
      {rows}
    </div>
  ) : (
    <div className={classes} role="group" aria-label={t("how_to_join")}>
      {rows}
    </div>
  )
}
