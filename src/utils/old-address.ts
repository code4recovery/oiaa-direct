import { OLD_PAGE_TAGS } from "./old-page-tags"

/**
 * An address of the old OIAA meeting page (`?tags=Secular&tags=Women&search=step`) in this page's own words
 * (`?formats=A&communities=W&nameQuery=step`), so an old bookmark shows the meetings it showed before. Every other
 * part of the address is kept as it is. Undefined when the address has nothing of the old page.
 */
export function translateOldAddress(params: URLSearchParams): URLSearchParams | undefined {
  if (!params.has("tags") && !params.has("search")) return undefined
  const next = new URLSearchParams()
  for (const [key, value] of params) {
    if (key !== "tags" && key !== "search") next.append(key, value)
  }
  for (const tag of params.getAll("tags")) {
    const name = tag.trim()
    // Own names only: "constructor" or "toString" must not reach the object's built-in parts
    if (!Object.prototype.hasOwnProperty.call(OLD_PAGE_TAGS, name)) continue
    const [key, value] = OLD_PAGE_TAGS[name].split("=")
    // A choice the address already makes in this page's words wins over an old name (a day and time is a choice
    // of the meetings with a time)
    if (key === "type" && params.has("type")) continue
    if (key === "scheduled" && (params.has("scheduled") || params.has("start"))) continue
    if (key === "scheduled") {
      // "Ongoing": the meetings without a time, as the Ongoing switch does
      next.set("scheduled", "false")
      next.delete("start")
      next.delete("hours")
    } else if (key === "type") {
      // Open and Closed are one choice
      next.set("type", value)
    } else if (!next.getAll(key).includes(value)) {
      next.append(key, value)
    }
  }
  // The old page searched from one letter (a search box typed now starts at three); the meeting service takes any
  const words = (params.get("search") ?? "").trim()
  if (words && !next.has("nameQuery")) next.set("nameQuery", words)
  return next
}

/**
 * Puts an old meeting page address into this page's words, in place, before the router reads it: the list loads
 * once, with the right filters, and Back does not bring the old address back.
 */
export function fixOldAddress(location: Location = window.location, history: History = window.history) {
  const next = translateOldAddress(new URLSearchParams(location.search))
  if (!next) return
  const query = next.toString()
  history.replaceState(history.state, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`)
}
