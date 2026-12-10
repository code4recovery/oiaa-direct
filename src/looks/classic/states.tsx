import {
  HiOutlineArrowLeft,
  HiOutlineExclamationTriangle,
  HiOutlineXCircle,
} from "react-icons/hi2"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import type { RetryProps } from "@/looks/shared/types"

const ic = { className: "cl-ic", size: 18, "aria-hidden": true, focusable: "false" } as const

/** The old page's spinner, in the list's column. A screen reader hears "Loading meetings…". */
export function Spinner({ page = false }: { page?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className={page ? "cl-loading cl-loading--page cl-col" : "cl-loading"} aria-busy="true">
      <span className="sr" role="status">
        {t("loading_meetings")}
      </span>
      <span className="cl-spinner" />
    </div>
  )
}

/** "Back to Meetings": a grey button with the arrow, at the top of a meeting's page. */
export function ClassicBack() {
  const { t } = useTranslation()
  return (
    <Link className="cl-btn cl-btn--grey cl-back" to="/">
      <HiOutlineArrowLeft {...ic} />
      <span>{t("back_to_meetings")}</span>
    </Link>
  )
}

export function ClassicMeetingLoading() {
  return <Spinner page />
}

function Retry({ onRetry, busy = false }: RetryProps) {
  const { t } = useTranslation()
  return (
    <button type="button" className="cl-btn cl-btn--grey" onClick={onRetry} disabled={busy} aria-busy={busy}>
      {t("retry")}
    </button>
  )
}

const WarnIcon = () => <HiOutlineExclamationTriangle {...ic} size={50} />

/** The meeting service did not answer: the old page's error box in the list's column, with Retry. */
export function ClassicListFailed(props: RetryProps) {
  const { t } = useTranslation()
  return (
    <div className="cl-warn" role="alert">
      <WarnIcon />
      <p>{t("meetings_load_failed")}</p>
      <div className="cl-warn-btns">
        <Retry {...props} />
      </div>
    </div>
  )
}

/** No meetings found: the old page's blue box, with Clear Filters while a filter is set. */
export function ClassicNoResults({ onClear }: { onClear?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="cl-empty">
      <p>{t("no_results")}</p>
      {onClear && (
        <button type="button" className="cl-btn cl-btn--blue" onClick={onClear}>
          <HiOutlineXCircle {...ic} />
          <span>{t("clear_filters")}</span>
        </button>
      )}
    </div>
  )
}

/** "Meeting not found" or "Page not found", in the error box; "Back to Meetings" stands above it. */
export function ClassicNotFound({ what }: { what: "meeting" | "page" }) {
  const { t } = useTranslation()
  return (
    <div className="cl-warn cl-col">
      <WarnIcon />
      <h1>{t(what === "meeting" ? "meeting_not_found" : "page_not_found")}</h1>
      <p>{t(what === "meeting" ? "meeting_not_found_text" : "page_not_found_text")}</p>
    </div>
  )
}

/** A page failed: "Back to Meetings", then the error box with Retry. */
export function ClassicPageFailed(props: RetryProps) {
  const { t } = useTranslation()
  return (
    <>
      <ClassicBack />
      <div className="cl-warn cl-col" role="alert">
        <WarnIcon />
        <p>{t("page_load_failed")}</p>
        <div className="cl-warn-btns">
          <Retry {...props} />
        </div>
      </div>
    </>
  )
}

/** The plugin has no API URL: the error box alone, as wide as the page. */
export function ClassicNotConfigured() {
  const { t } = useTranslation()
  return (
    <div className="cl-warn">
      <WarnIcon />
      <p>{t("not_configured")}</p>
    </div>
  )
}
