import "@/i18n"

import type { ReactElement } from "react"

import { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router"
import {
  afterEach,
  describe,
  expect,
  test,
} from "vitest"

import type {
  Meeting,
  RelatedGroupInfo,
} from "@/meetingTypes"

import {
  ClassicJoin,
  ClassicList,
  ClassicListLoading,
  ClassicMeeting,
} from "./Classic"
import {
  classicNotes,
  classicTime,
} from "./classic-view"
import {
  ClassicNoResults,
  ClassicNotFound,
  ClassicPageFailed,
} from "./states"

// React's act() needs this flag in a test environment
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// The tests run in Los Angeles (TZ=America/Los_Angeles npm test): 2026-12-10 03:15 UTC is Wednesday 7:15 pm there
const meeting = (fields: Partial<Meeting>): Meeting =>
  ({
    slug: "m",
    name: "M",
    rtc: "",
    type: undefined,
    formats: [],
    features: [],
    communities: [],
    languages: [],
    ...fields,
  }) as Meeting

const render = (element: ReactElement, address = "/") => {
  const box = document.createElement("div")
  box.innerHTML = renderToStaticMarkup(<MemoryRouter initialEntries={[address]}>{element}</MemoryRouter>)
  return box
}

const text = (box: ParentNode, selector: string) => box.querySelector(selector)?.textContent
const buttons = (box: ParentNode) => [...box.querySelectorAll(".cl-btn")].map((b) => [b.className, b.textContent])
// A time as the browser writes it may hold a narrow space before "pm"
const plain = (value: string | null | undefined) => value?.replace(/\s/g, " ")
/** The element, or the test fails here */
const must = <T,>(value: T | null): T => {
  if (value === null) throw new Error("Not on the page")
  return value
}

const zoomMeeting = meeting({
  slug: "checkup",
  name: "A Checkup From the Neck Up",
  timeUTC: "2026-12-10T03:15:00.000Z",
  timezone: "America/New_York",
  duration: 60,
  type: "O",
  formats: ["D"],
  languages: ["en"],
  conference_url: "https://us02web.zoom.us/j/670382735?pwd=abc",
  conference_url_notes: "Meeting ID: 670382735   Password: ZOO",
  conference_phone: "+1 301 715 8592,,670382735#",
  conference_phone_notes: "Access code: 3969083",
  notes: ["We meet 7 days a week.", "Beginners are welcome!"],
  groupNotes: "The Zoo Crew https://youtu.be/5ivUO0PK3j8",
  groupEmail: "zoo@example.org",
  groupWebsite: "https://zoo.example.org",
})

describe("a meeting on the list", () => {
  test("its parts in the old page's order: name, time, ways in, notes, the group's buttons, tags", () => {
    const box = render(<ClassicList meetings={[zoomMeeting]} visibleCount={25} />)
    const card = box.querySelector("article.cl-card")
    expect([...(card?.children ?? [])].map((part) => part.className)).toEqual([
      "cl-head",
      "cl-join",
      "notes",
      "cl-acts",
      "cl-tags",
    ])
    expect(card?.querySelector("h3.m-name a")?.getAttribute("href")).toBe("/group-info/checkup")
    expect(plain(text(box, ".cl-time"))).toBe("Wednesday 7:15 pm")
  })

  test("the time in the old page's form: the day's name, then the time with small letters", () => {
    expect(
      plain(classicTime({ userDay: "Wednesday", userTime: "7:15 PM", meetingDay: "", meetingTime: "", zone: "", sameZone: true }))
    ).toBe("Wednesday 7:15 pm")
    expect(classicTime(undefined)).toBeUndefined()
    expect(text(render(<ClassicList meetings={[meeting({})]} visibleCount={25} />), ".cl-time")).toBe("Ongoing")
  })

  test("the video button says the service's name; the join notes stand beside it exactly as typed", () => {
    const box = render(<ClassicJoin meeting={zoomMeeting} />)
    expect(buttons(box)).toEqual([
      ["cl-btn cl-btn--blue", "Zoom"],
      ["cl-btn cl-btn--blue", "Phone"],
    ])
    const notes = box.querySelector(".cl-jn")
    expect(notes?.textContent).toBe("Meeting ID: 670382735   Password: ZOO")
    expect(notes?.getAttribute("translate")).toBe("no")
    expect(notes?.getAttribute("dir")).toBe("auto")
    expect(box.textContent).not.toContain("pwd")
    expect(box.querySelector(".cl-join")?.getAttribute("aria-label")).toBe("How to join")
  })

  test("a service the plugin does not know: Join Meeting", () => {
    const box = render(<ClassicJoin meeting={meeting({ conference_url: "https://example.org/room" })} />)
    expect(buttons(box)).toEqual([["cl-btn cl-btn--blue", "Join Meeting"]])
  })

  test("Phone dials; the number stands beside it as a link, the phone notes under it", () => {
    const box = render(<ClassicJoin meeting={zoomMeeting} />)
    const phone = box.querySelectorAll(".cl-join-row")[1]
    expect(phone.querySelector(".cl-btn")?.getAttribute("href")).toBe("tel:+13017158592,,670382735%23")
    expect(phone.querySelector(".cl-btn")?.getAttribute("title")).toBe("Call +1 301 715 8592,,670382735#")
    expect(phone.querySelector(".cl-jn a")?.getAttribute("href")).toBe("tel:+13017158592,,670382735%23")
    expect(phone.querySelector(".cl-jn")?.textContent).toBe("+1 301 715 8592,,670382735#\nAccess code: 3969083")
    expect(phone.textContent).not.toContain("Phone:")
  })

  test("a phone that cannot be dialled safely: no button, the number as text", () => {
    const box = render(<ClassicJoin meeting={meeting({ conference_phone: "3126266799 591101330 ##" })} />)
    expect(buttons(box)).toEqual([])
    expect(box.querySelector(".cl-jn a")).toBeNull()
    expect(text(box, ".cl-jn")).toBe("3126266799 591101330 ##")
  })

  test("no link and no phone: no ways in; Email and Website stay grey, as on the old page", () => {
    const m = meeting({ groupEmail: "a@b.org", groupWebsite: "https://a.org", notes: ["Write to us."] })
    const box = render(<ClassicList meetings={[m]} visibleCount={25} />)
    expect(box.querySelector(".cl-join")).toBeNull()
    expect(buttons(box)).toEqual([
      ["cl-btn cl-btn--grey", "Email"],
      ["cl-btn cl-btn--grey", "Website"],
    ])
    expect(renderToStaticMarkup(<ClassicJoin meeting={meeting({ conference_url_notes: "  ", conference_phone: " " })} />)).toBe("")
  })

  test("the group's buttons: Email, Website, Calendar (only with a day and time)", () => {
    const box = render(<ClassicList meetings={[zoomMeeting]} visibleCount={25} />)
    expect(buttons(must(box.querySelector<HTMLElement>(".cl-acts")))).toEqual([
      ["cl-btn cl-btn--grey", "Email"],
      ["cl-btn cl-btn--grey", "Website"],
      ["cl-btn cl-btn--grey", "Calendar"],
    ])
    expect(box.querySelector(".cl-acts a")?.getAttribute("href")).toBe("mailto:zoo@example.org")
  })

  test("the notes: the group's first, then the meeting's, one paragraph per line, links clickable", () => {
    expect(classicNotes("Group line 1\n\nGroup line 2", ["Meeting line"])).toEqual(["Group line 1", "Group line 2", "Meeting line"])
    const box = render(<ClassicList meetings={[zoomMeeting]} visibleCount={25} />)
    expect([...box.querySelectorAll(".notes p")].map((p) => p.textContent)).toEqual([
      "The Zoo Crew https://youtu.be/5ivUO0PK3j8",
      "We meet 7 days a week.",
      "Beginners are welcome!",
    ])
    expect(box.querySelector(".notes a")?.getAttribute("href")).toBe("https://youtu.be/5ivUO0PK3j8")
  })

  test("the tags in the plugin's order; the tag of a chosen filter is drawn at full strength", () => {
    const box = render(<ClassicList meetings={[zoomMeeting]} visibleCount={25} />, "/?formats=D&type=C")
    expect([...box.querySelectorAll("li.cl-tag")].map((tag) => [tag.textContent, tag.className])).toEqual([
      ["Open", "cl-tag"],
      ["Discussion", "cl-tag is-chosen"],
      ["English", "cl-tag"],
    ])
  })

  test("only as many meetings as the list was told to draw", () => {
    const many = Array.from({ length: 30 }, (_, index) => meeting({ slug: `m-${String(index)}`, name: `M ${String(index)}` }))
    expect(render(<ClassicList meetings={many} visibleCount={25} />).querySelectorAll("article")).toHaveLength(25)
  })

  test("while the list loads: Meetings at once, no count, the spinner with words for a screen reader", () => {
    const box = render(<ClassicListLoading />)
    expect(text(box, ".summary h2")).toBe("Meetings")
    expect(box.querySelector(".summary-count")).toBeNull()
    expect(box.querySelector(".cl-spinner")).not.toBeNull()
    expect(box.querySelector('[role="status"]')?.textContent).toBe("Loading meetings…")
  })
})

describe("a meeting's own page", () => {
  const group: RelatedGroupInfo = {
    groupInfo: { _id: "g", name: "A Checkup From the Neck Up", notes: "From the group's own answer" },
    groupMeetings: [
      zoomMeeting,
      meeting({ slug: "checkup-am", name: "Checkup, mornings", timeUTC: "2026-12-10T16:30:00.000Z", timezone: "America/New_York" }),
      meeting({ slug: "checkup-chat", name: "Checkup chat" }),
    ],
  }

  let container: HTMLDivElement | undefined
  afterEach(() => {
    container?.remove()
  })

  test("the name is the page's heading and not a link; the meeting's own time, its zone and its length under it", () => {
    const box = render(<ClassicMeeting meeting={zoomMeeting} group={group} />, "/group-info/checkup")
    expect(text(box, "h1")).toBe("A Checkup From the Neck Up")
    expect(box.querySelector("h1 a")).toBeNull()
    expect(plain(text(box, ".cl-time"))).toBe("Wednesday 7:15 pm (your local time)")
    expect(plain(text(box, ".cl-zone-line"))).toBe("Meeting time: Wednesday at 10:15 PM (America/New York) · 60 minutes")
  })

  test("in the visitor's own zone the line under the time holds the length alone", () => {
    const here = { ...zoomMeeting, timezone: "America/Los_Angeles" }
    const box = render(<ClassicMeeting meeting={here} group={{ ...group, groupMeetings: [here] }} />)
    expect(plain(text(box, ".cl-time"))).toBe("Wednesday 7:15 pm")
    expect(text(box, ".cl-zone-line")).toBe("60 minutes")
  })

  test("the notes: the group's own answer first, then the meeting's", () => {
    const box = render(<ClassicMeeting meeting={zoomMeeting} group={group} />)
    expect([...box.querySelectorAll(".notes p")].map((p) => p.textContent)).toEqual([
      "From the group's own answer",
      "We meet 7 days a week.",
      "Beginners are welcome!",
    ])
  })

  test("the group's meetings: closed at first, between the buttons and the tags; open, each one's time and link", () => {
    container = document.createElement("div")
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(
        <MemoryRouter>
          <ClassicMeeting meeting={zoomMeeting} group={group} />
        </MemoryRouter>
      )
    })
    const card = must(container.querySelector<HTMLElement>("article"))
    expect([...card.children].map((part) => part.className)).toEqual(["cl-head", "cl-join", "notes", "cl-acts", "cl-group", "cl-tags", "cl-type-help"])
    const head = must(card.querySelector<HTMLButtonElement>(".cl-group-h"))
    expect(head.textContent).toBe("3A Checkup From the Neck Up")
    expect(head.getAttribute("aria-expanded")).toBe("false")
    expect(card.querySelector(".cl-group-rows")?.hasAttribute("hidden")).toBe(true)
    expect(card.querySelector(".cl-group")?.getAttribute("aria-label")).toBe("\u2068A Checkup From the Neck Up\u2069 - All Meetings")

    act(() => {
      head.click()
    })
    expect(head.getAttribute("aria-expanded")).toBe("true")
    expect(card.querySelector(".cl-group")?.getAttribute("data-open")).toBe("true")
    const rows = [...card.querySelectorAll("li.cl-group-row")]
    expect(rows.map((row) => plain(row.children[0].textContent))).toEqual(["Wednesday 7:15 pm", "Thursday 8:30 am", "Ongoing"])
    // The meeting on show is not a link
    expect(rows[0].querySelector("a")).toBeNull()
    expect(rows[0].querySelector('[aria-current="page"]')?.textContent).toBe("A Checkup From the Neck Up")
    expect(rows[1].querySelector("a")?.getAttribute("href")).toBe("/group-info/checkup-am")
    act(() => {
      root.unmount()
    })
  })

  test("a group with one meeting has no row", () => {
    const box = render(<ClassicMeeting meeting={zoomMeeting} group={{ ...group, groupMeetings: [zoomMeeting] }} />)
    expect(box.querySelector(".cl-group")).toBeNull()
  })
})

describe("the states, as the old page drew its own", () => {
  test("no meetings found: the plugin's words and, while a filter is set, a blue Clear Filters", () => {
    const box = render(<ClassicNoResults onClear={() => undefined} />)
    expect(text(box, ".cl-empty p")).toBe("No meetings found matching your criteria.")
    expect(buttons(box)).toEqual([["cl-btn cl-btn--blue", "Clear Filters"]])
    expect(buttons(render(<ClassicNoResults />))).toEqual([])
  })

  test("not found: the error box with a heading; the page that failed: Back to Meetings above the box, Retry in it", () => {
    const missing = render(<ClassicNotFound what="meeting" />)
    expect(text(missing, ".cl-warn h1")).toBe("Meeting not found")
    expect(text(missing, ".cl-warn p")).toBe("This meeting may have been removed, or the link may be out of date.")
    const failed = render(<ClassicPageFailed onRetry={() => undefined} />)
    expect(buttons(failed)).toEqual([
      ["cl-btn cl-btn--grey cl-back", "Back to Meetings"],
      ["cl-btn cl-btn--grey", "Retry"],
    ])
    expect(failed.querySelector(".cl-warn .cl-back")).toBeNull()
  })
})
