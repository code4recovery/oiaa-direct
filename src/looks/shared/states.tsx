import type { ReactNode } from "react"

import { FaArrowLeft } from "react-icons/fa"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { Sk } from "./parts"
import type { RetryProps } from "./types"

/** The error box: the meeting service did not answer, the page failed, or the filters could not load. */
export function WarnBox({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="warn" role="alert">
      <p>{message}</p>
      {children && <div className="warn-btns">{children}</div>}
    </div>
  )
}

export function RetryButton({ onRetry, busy = false }: { onRetry: () => void; busy?: boolean }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="btn btn-outline" onClick={onRetry} disabled={busy} aria-busy={busy}>
      {t("retry")}
    </button>
  )
}

export function BackButton() {
  const { t } = useTranslation()
  return (
    <Link className="btn btn-outline" to="/">
      <FaArrowLeft className="ic" size={16} aria-hidden focusable="false" />
      <span>{t("back_to_meetings")}</span>
    </Link>
  )
}

/** The list: the meeting service did not answer. */
export function ListFailed({ onRetry, busy }: RetryProps) {
  const { t } = useTranslation()
  return (
    <WarnBox message={t("meetings_load_failed")}>
      <RetryButton onRetry={onRetry} busy={busy} />
    </WarnBox>
  )
}

/** Any page that failed (components/RouteError.tsx): Retry and the way back. */
export function PageFailed({ onRetry, busy }: RetryProps) {
  const { t } = useTranslation()
  return (
    <WarnBox message={t("page_load_failed")}>
      <RetryButton onRetry={onRetry} busy={busy} />
      <BackButton />
    </WarnBox>
  )
}

/** No meetings found; Clear Filters when a filter is set. */
export function NoResults({ onClear }: { onClear?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="empty">
      <p>{t("no_results")}</p>
      {onClear && (
        <button type="button" className="btn btn-outline" onClick={onClear}>
          {t("clear_filters")}
        </button>
      )}
    </div>
  )
}

/** "Meeting not found" or "Page not found", centred, with a way back to the list. */
export function NotFoundBody({ what }: { what: "meeting" | "page" }) {
  const { t } = useTranslation()
  return (
    <div className="empty">
      <h1>{t(what === "meeting" ? "meeting_not_found" : "page_not_found")}</h1>
      <p>{t(what === "meeting" ? "meeting_not_found_text" : "page_not_found_text")}</p>
      <BackButton />
    </div>
  )
}

/** A meeting's page while it loads: blocks for the name, two lines of time, the join block and four lines of notes. */
export function MeetingLoading() {
  const { t } = useTranslation()
  return (
    <div className="mp-loading" aria-busy="true">
      <span className="sr" role="status">
        {t("loading_meetings")}
      </span>
      <Sk width="55%" height={34} />
      <Sk width="35%" />
      <Sk width="30%" />
      <Sk width="100%" height={72} />
      <div className="mp-body">
        <Sk width="96%" />
        <Sk width="90%" />
        <Sk width="93%" />
        <Sk width="60%" />
      </div>
    </div>
  )
}

/** The list while it loads: the heading at once, a grey bar for the count, the look's own placeholders. */
export function ListLoadingFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <>
      <div className="summary">
        <h2>
          {t("meetings")}
          <span className="sk summary-sk" aria-hidden />
        </h2>
      </div>
      <div className="list" aria-busy="true">
        <span className="sr" role="status">
          {t("loading_meetings")}
        </span>
        {children}
      </div>
    </>
  )
}
