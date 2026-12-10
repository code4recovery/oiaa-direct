import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"

import {
  FaCalendarPlus,
  FaChevronDown,
  FaEnvelope,
  FaLink,
} from "react-icons/fa"
import { useTranslation } from "react-i18next"

import type { Meeting } from "@/meetingTypes"
import {
  downloadICS,
  generateCalendarUrls,
} from "@/utils/calendar"
import { getJoinWays } from "@/utils/join-details"
import { isScheduledMeeting } from "@/utils/meetings-utils"

const iconProps = { className: "ic", size: 16, "aria-hidden": true, focusable: "false" } as const

interface CalendarButtonProps {
  meeting: Meeting
  className: string
  /** Open the menu toward the start or the end of the line (the end for a button at the end of a row) */
  align?: "start" | "end"
  /** What the button shows, where a look draws it its own way (Classic: "Calendar"); the menu is the same */
  face?: ReactNode
}

/**
 * "Add to Calendar" with the plugin's six choices (CalendarActions.tsx): a single event or the weekly series,
 * each as an .ics file, in Google or in Outlook. The menu is drawn inside the plugin's area, so the look's
 * colours reach it; it closes on Escape, on a click outside and when focus leaves it.
 */
export function CalendarButton({ meeting, className, align = "start", face }: CalendarButtonProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const closeOnOutside = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", closeOnOutside)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside)
    }
  }, [open])

  if (!isScheduledMeeting(meeting)) return null

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    const move = (to: number) => {
      event.preventDefault()
      items[(to + items.length) % items.length]?.focus()
    }
    if (event.key === "Escape") {
      event.preventDefault()
      close(true)
    } else if (event.key === "ArrowDown") move(at + 1)
    else if (event.key === "ArrowUp") move(at - 1)
    else if (event.key === "Home") move(0)
    else if (event.key === "End") move(items.length - 1)
    else if (event.key === "Tab") close(false)
  }

  const choose = (action: () => void) => () => {
    action()
    close(true)
  }

  const sections = [
    { title: t("single_event"), recurring: false },
    { title: t("recurring_series"), recurring: true },
  ]

  return (
    <span ref={wrapRef} className={align === "end" ? "calwrap calwrap--end" : "calwrap"}>
      <button
        ref={buttonRef}
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setOpen((value) => !value)
        }}
      >
        {face ?? (
          <>
            <FaCalendarPlus {...iconProps} />
            <span>{t("add_to_calendar")}</span>
            <FaChevronDown className="ic cal-chev" size={12} aria-hidden focusable="false" />
          </>
        )}
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          className="calmenu"
          role="menu"
          aria-label={t("add_to_calendar")}
          onKeyDown={onMenuKey}
        >
          {sections.map(({ title, recurring }) => {
            const urls = generateCalendarUrls(meeting, recurring)
            return (
              <div key={title} role="group" aria-label={title}>
                <p className="calmenu-h" aria-hidden>
                  {title}
                </p>
                <button type="button" role="menuitem" onClick={choose(() => { downloadICS(meeting, recurring) })}>
                  .ics (mac)
                </button>
                <button type="button" role="menuitem" onClick={choose(() => window.open(urls.google, "_blank"))}>
                  Google
                </button>
                <button type="button" role="menuitem" onClick={choose(() => window.open(urls.outlook, "_blank"))}>
                  Outlook
                </button>
              </div>
            )
          })}
          <p className="calmenu-note">{t("calendar_events_note")}</p>
        </div>
      )}
    </span>
  )
}

interface GroupActionsProps {
  meeting: Meeting
  /** quiet: grey buttons; text: link-coloured words with icons */
  kind: "quiet" | "text"
}

/**
 * The group's buttons: Email Group, Visit Website, Add to Calendar (when the meeting has a day and time).
 * A website or email that already stands in for Join is not drawn a second time.
 */
export function GroupActions({ meeting, kind }: GroupActionsProps) {
  const { t } = useTranslation()
  const ways = getJoinWays(meeting)
  const className = kind === "quiet" ? "btn btn-quiet" : "btn btn-text"
  const showEmail = ways.email && ways.standIn !== "email"
  const showWebsite = ways.website && ways.standIn !== "website"
  if (!showEmail && !showWebsite && !isScheduledMeeting(meeting)) return null

  return (
    <div className="acts">
      {showEmail && (
        <a className={className} href={`mailto:${ways.email ?? ""}`}>
          <FaEnvelope {...iconProps} />
          <span>{t("email_group")}</span>
        </a>
      )}
      {showWebsite && (
        <a className={className} href={ways.website} target="_blank" rel="noopener noreferrer">
          <FaLink {...iconProps} />
          <span>{t("visit_website")}</span>
        </a>
      )}
      <CalendarButton meeting={meeting} className={className} />
    </div>
  )
}
