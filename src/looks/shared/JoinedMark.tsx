import { useTranslation } from "react-i18next"

import { joinedTime } from "./meeting-view"

interface JoinedMarkProps {
  /** The time of the Join press (useJoinedAt); undefined draws nothing */
  at: number | undefined
  /** Classic writes its times with small letters ("7:42 pm") */
  lower?: boolean
}

/**
 * "Joined at 7:42 PM" on the card of a meeting that is in "Return to a meeting": the box's own words, so nothing
 * new to translate. The card around it takes the class is-joined. The mark sits on the card's top edge and takes no
 * room (looks.css), so the card is as tall as before and the list does not move when the mark comes or goes.
 */
export function JoinedMark({ at, lower = false }: JoinedMarkProps) {
  const { t, i18n } = useTranslation()
  if (at === undefined) return null
  const time = joinedTime(at, i18n.language)
  return <p className="joined-mark">{t("return_joined_at", { time: lower ? time.toLowerCase() : time })}</p>
}
