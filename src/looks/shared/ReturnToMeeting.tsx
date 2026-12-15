import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import {
  FaGlasses,
  FaLink,
  FaPhoneAlt,
  FaVideo,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"
import {
  Link,
  NavigationType,
  useLocation,
  useNavigationType,
} from "react-router"

import {
  clearJoins,
  joinPress,
  KEEP_MS,
  onJoinsChange,
  type RecentJoin,
  recentJoins,
  telNumber,
} from "@/utils/recent-joins"
import { getServiceProviderNameFromUrl } from "@/utils/videoServices"

import { joinedTime } from "./meeting-view"
import type {
  LookDefinition,
  ReturnBoxProps,
} from "./types"
import {
  JoinedContext,
  joinedMeetings,
} from "./useJoinedAt"

const iconProps = { className: "ic", size: 16, "aria-hidden": true, focusable: "false" } as const

/** The words and icon of the Join button the visitor pressed, as the join block draws it ("Join Zoom") */
function JoinFace({ join }: { join: RecentJoin }) {
  const { t } = useTranslation()
  if (join.way === "phone") {
    return (
      <>
        <FaPhoneAlt {...iconProps} />
        <span>{t("join_by_phone")}</span>
      </>
    )
  }
  if (join.way === "website") {
    return (
      <>
        <FaLink {...iconProps} />
        <span>{t("visit_website")}</span>
      </>
    )
  }
  const service = getServiceProviderNameFromUrl(join.href)
  const VideoIcon = service.isOk() && service.value === "Virtual Reality" ? FaGlasses : FaVideo
  return (
    <>
      <VideoIcon {...iconProps} />
      <span>{service.isOk() ? t("join_service", { service: service.value }) : t("join_meeting")}</span>
    </>
  )
}

/**
 * One meeting, in a card of its own: its name (a link to its page), "Joined at 7:42 PM" and, under them, the Join
 * button pressed, which joins again.
 */
function Row({ join }: { join: RecentJoin }) {
  const { t, i18n } = useTranslation()
  const nameId = useId()
  return (
    <li className="rtm-row">
      <div className="rtm-what">
        <Link id={nameId} className="rtm-name" to={`/group-info/${join.slug}`}>
          <bdi>{join.name || join.slug}</bdi>
        </Link>
        <span className="rtm-time">{t("return_joined_at", { time: joinedTime(join.at, i18n.language) })}</span>
      </div>
      <a
        className="btn btn-primary"
        href={join.href}
        aria-describedby={nameId}
        {...(join.way === "phone"
          ? { title: t("call_phone", { phone: telNumber(join.href) }) }
          : { target: "_blank", rel: "noopener noreferrer" })}
        {...joinPress(join, join.way, join.href)}
      >
        <JoinFace join={join} />
      </a>
    </li>
  )
}

/**
 * The box as Full cards, Join panel and Reading draw it, light or dark: the heading, a card of the look per meeting
 * with the look's main button, then the note and "Clear this list". The heading and the note are about the whole
 * list and stand outside the cards.
 */
export function ReturnBox({ joins, onClear }: ReturnBoxProps) {
  const { t } = useTranslation()
  const titleId = useId()
  return (
    <section className="rtm" aria-labelledby={titleId}>
      <h2 id={titleId} className="rtm-title">
        {t("return_title")}
      </h2>
      <ul className="rtm-rows" role="list">
        {joins.map((join) => (
          <Row key={join.slug} join={join} />
        ))}
      </ul>
      <div className="rtm-foot">
        <p className="rtm-note">{t("return_note")}</p>
        <button type="button" className="btn btn-text rtm-clear" onClick={onClear}>
          {t("return_clear")}
        </button>
      </div>
    </section>
  )
}

// The box's height when each visit of the list was left, by the visit's key in the browser's history (as
// ListPage's drawnByVisit)
const heightByVisit = new Map<string, number>()

const sameJoins = (a: RecentJoin[], b: RecentJoin[]) => JSON.stringify(a) === JSON.stringify(b)

/** At once, also on a site that scrolls smoothly: the visitor must not see the page move */
const scrollByNow = (top: number) => {
  window.scrollBy({ top, behavior: "instant" })
}

/**
 * "Return to a meeting": first on the list page, above the search and the filters, in every look and on phones,
 * once the visitor pressed a Join button in this browser in the last three hours (utils/recent-joins.ts). No such
 * press: nothing is drawn. A screen reader finds it as a region by its heading.
 *
 * The box comes, changes and goes without moving the list under the reader: when it changes while the page is
 * shown (a Join press on a card, another tab, a row three hours old) the page scrolls by what it grew or shrank,
 * and Back puts the list where the visitor left it even if the box came since. "Clear this list" is pressed in the
 * box itself: there what is under it comes up, focus goes to the search box and a screen reader hears "List
 * cleared."
 *
 * The list page is drawn under it (children): there the cards of the meetings in the box are marked (useJoinedAt.ts),
 * for exactly as long as their rows are here. Only those cards are drawn again when the box changes.
 */
export function ReturnToMeeting({ look, children }: { look: LookDefinition; children?: ReactNode }) {
  const { t } = useTranslation()
  const { key: visit } = useLocation()
  const navigationType = useNavigationType()
  const [joins, setJoins] = useState(() => recentJoins())
  // The same meetings for the cards of the list: each asks for its own, so only the cards whose mark changes redraw
  const [joined] = useState(() => joinedMeetings(joins))
  const [cleared, setCleared] = useState(false)
  const areaRef = useRef<HTMLDivElement>(null)
  // Compare with the most recent request, even if React has batched several storage events.
  const requested = useRef(joins)
  const focusedControl = useRef<Element | null>(null)
  // Where the page under the box stood before the box changed by itself
  const bottomBefore = useRef<number | null>(null)
  const focusSearch = useRef(false)
  // The box's height when the visitor last left this visit of the list
  const heightWhenLeft = useMemo(() => heightByVisit.get(visit), [visit])
  const Box = look.ReturnBox ?? ReturnBox

  // Back to the list: the browser puts the page where the visitor left it (components/PageScroll.tsx, once more a
  // frame later). A box that came, grew or shrank since would move the list by as much: after that frame the page
  // moves with it. A page left at its very top simply starts with the box.
  useLayoutEffect(() => {
    const area = areaRef.current
    if (navigationType !== NavigationType.Pop || heightWhenLeft === undefined || !area) return
    const grown = area.getBoundingClientRect().height - heightWhenLeft
    if (!grown) return
    const frame = requestAnimationFrame(() => {
      if (window.scrollY > 0) scrollByNow(grown)
    })
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [visit, navigationType, heightWhenLeft])

  useLayoutEffect(() => {
    const area = areaRef.current
    if (!area) return
    // A row can expire or be cleared by another tab while its link has keyboard focus.
    const previous = focusedControl.current
    focusedControl.current = null
    if (focusSearch.current || (previous && !previous.isConnected && document.activeElement === document.body)) {
      focusSearch.current = false
      bottomBefore.current = null
      area.parentElement?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
    }
    if (bottomBefore.current === null) return
    const moved = area.getBoundingClientRect().bottom - bottomBefore.current
    bottomBefore.current = null
    if (moved) scrollByNow(moved)
  }, [joins])

  // The marks on the list come and go with the rows, before the browser paints
  useLayoutEffect(() => {
    joined.set(joins)
  }, [joined, joins])

  // Its height as the visitor leaves this visit of the list (a narrower window may have wrapped its lines since)
  useLayoutEffect(() => {
    const area = areaRef.current
    return () => {
      if (area) heightByVisit.set(visit, area.getBoundingClientRect().height)
    }
  }, [visit])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      const now = Date.now()
      const next = recentJoins(now)
      // A row goes three hours after its press, also while the page stays open
      clearTimeout(timer)
      if (next.length) timer = setTimeout(refresh, Math.min(...next.map((join) => join.at + KEEP_MS - now)))
      if (sameJoins(requested.current, next)) return
      requested.current = next
      const area = areaRef.current
      focusedControl.current = area?.contains(document.activeElement) ? document.activeElement : null
      bottomBefore.current = area?.getBoundingClientRect().bottom ?? null
      setCleared(false)
      setJoins(next)
    }
    // Another tab of the site may have changed the list while this one was out of sight
    const onShow = () => {
      if (document.visibilityState === "visible") refresh()
    }
    const stop = onJoinsChange(refresh)
    document.addEventListener("visibilitychange", onShow)
    window.addEventListener("pageshow", refresh)
    refresh()
    return () => {
      stop()
      document.removeEventListener("visibilitychange", onShow)
      window.removeEventListener("pageshow", refresh)
      clearTimeout(timer)
    }
  }, [])

  const clear = () => {
    const removed = clearJoins()
    if (!removed && recentJoins().length) return
    requested.current = []
    setJoins([])
    setCleared(removed)
    focusSearch.current = true
  }

  return (
    <JoinedContext.Provider value={joined}>
      <div ref={areaRef} className="rtm-area">
        {joins.length > 0 && <Box joins={joins} onClear={clear} />}
        <p className="sr" role="status">
          {cleared && !joins.length ? t("return_cleared") : ""}
        </p>
      </div>
      {children}
    </JoinedContext.Provider>
  )
}
