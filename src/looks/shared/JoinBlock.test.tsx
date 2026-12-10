import "@/i18n"

import { renderToStaticMarkup } from "react-dom/server"
import {
  describe,
  expect,
  test,
} from "vitest"

import type { Meeting } from "@/meetingTypes"

import { GroupActions } from "./GroupActions"
import { JoinBlock } from "./JoinBlock"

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

const render = (element: React.ReactElement) => {
  const box = document.createElement("div")
  box.innerHTML = renderToStaticMarkup(element)
  return box
}

const buttons = (box: HTMLElement) => [...box.querySelectorAll(".btn")].map((b) => [b.className, b.textContent])

describe("JoinBlock", () => {
  test("join notes are shown as typed: two spaces and capitals kept, not translated, direction by content", () => {
    const box = render(
      <JoinBlock
        meeting={meeting({ conference_url: "https://zoom.us/j/1", conference_url_notes: "password:  REFLECt" })}
        variant="box"
      />
    )
    const details = box.querySelector(".jn")
    expect(details?.textContent).toBe("password:  REFLECt")
    expect(details?.getAttribute("translate")).toBe("no")
    expect(details?.getAttribute("dir")).toBe("auto")
    expect(buttons(box)).toEqual([["btn btn-primary", "Join Zoom"]])
  })

  test("the pwd= code of a Zoom link is never shown as text", () => {
    const box = render(
      <JoinBlock
        meeting={meeting({ conference_url: "https://us02web.zoom.us/j/248631103?pwd=amd5V0pXajlRYkRk", conference_url_notes: "ID: 248 631 103" })}
        variant="stack"
      />
    )
    expect(box.textContent).not.toContain("pwd")
    expect(box.textContent).not.toContain("amd5V0")
  })

  test("a web or email address in the join notes is a link; its characters do not change", () => {
    const box = render(
      <JoinBlock
        meeting={meeting({ conference_url_notes: "Passcode: Email nzdaily@Gmail.com." })}
        variant="box"
      />
    )
    const link = box.querySelector(".jn a")
    expect(link?.getAttribute("href")).toBe("mailto:nzdaily@Gmail.com")
    expect(box.querySelector(".jn")?.textContent).toBe("Passcode: Email nzdaily@Gmail.com.")
  })

  test("phone only: Join by Phone takes the main button's dress; the dial string may break after its pauses", () => {
    const box = render(
      <JoinBlock meeting={meeting({ conference_phone: "+16465588656,,248631103#,,3333#" })} variant="stack" />
    )
    expect(buttons(box)).toEqual([["btn btn-primary", "Join by Phone"]])
    expect(box.querySelector(".jn")?.textContent).toBe("Phone: +16465588656,,248631103#,,3333#")
    expect(box.querySelectorAll(".jn wbr")).toHaveLength(2)
  })

  test("with a link, Join by Phone is outlined, and phone notes go on their own line", () => {
    const box = render(
      <JoinBlock
        meeting={meeting({
          conference_url: "https://meet.google.com/abc",
          conference_phone: "+1 312 626 6799",
          conference_phone_notes: "Access code 770067#",
        })}
        variant="box"
      />
    )
    expect(buttons(box)).toEqual([
      ["btn btn-primary", "Join Google Meet"],
      ["btn btn-outline", "Join by Phone"],
    ])
    expect(box.querySelector(".jn")?.textContent).toBe("Phone: +1 312 626 6799\nAccess code 770067#")
  })

  test("a phone that cannot be dialled safely: no button, the number is still shown", () => {
    const box = render(<JoinBlock meeting={meeting({ conference_phone: "3126266799 591101330 ##" })} variant="box" />)
    expect(buttons(box)).toEqual([])
    expect(box.querySelector(".jn")?.textContent).toBe("Phone: 3126266799 591101330 ##")
  })

  test("neither link nor phone: the website stands in; with no website, the email; with neither, nothing", () => {
    expect(buttons(render(<JoinBlock meeting={meeting({ groupWebsite: "https://a.org", groupEmail: "a@b.org" })} variant="box" />)))
      .toEqual([["btn btn-primary", "Visit Website"]])
    expect(buttons(render(<JoinBlock meeting={meeting({ groupEmail: "a@b.org" })} variant="box" />)))
      .toEqual([["btn btn-primary", "Email Group"]])
    expect(renderToStaticMarkup(<JoinBlock meeting={meeting({})} variant="box" />)).toBe("")
  })

  test("values of only spaces are nothing", () => {
    expect(
      renderToStaticMarkup(
        <JoinBlock meeting={meeting({ conference_url_notes: "  ", conference_phone: " ", conference_phone_notes: "\n" })} variant="box" />
      )
    ).toBe("")
  })

  test("named 'How to join' for a screen reader; Join panel shows the words", () => {
    const m = meeting({ conference_url: "https://zoom.us/j/1" })
    expect(render(<JoinBlock meeting={m} variant="box" />).querySelector(".join")?.getAttribute("aria-label")).toBe("How to join")
    expect(render(<JoinBlock meeting={m} variant="stack" caption />).querySelector(".join-cap")?.textContent).toBe("How to join")
  })
})

describe("GroupActions", () => {
  test("Email Group, Visit Website and Add to Calendar for a scheduled meeting", () => {
    const box = render(
      <GroupActions
        meeting={meeting({
          conference_url: "https://zoom.us/j/1",
          groupEmail: "a@b.org",
          groupWebsite: "https://a.org",
          timeUTC: "2026-11-28T01:15:00.000Z",
          timezone: "America/New_York",
        })}
        kind="quiet"
      />
    )
    expect(buttons(box).map(([, text]) => text)).toEqual(["Email Group", "Visit Website", "Add to Calendar"])
  })

  test("the website that stands in for Join is not drawn a second time; no Add to Calendar without a day and time", () => {
    const box = render(<GroupActions meeting={meeting({ groupEmail: "a@b.org", groupWebsite: "https://a.org" })} kind="text" />)
    expect(buttons(box).map(([, text]) => text)).toEqual(["Email Group"])
  })

  test("nothing to offer: nothing drawn", () => {
    expect(renderToStaticMarkup(<GroupActions meeting={meeting({ groupEmail: "a@b.org" })} kind="text" />)).toBe("")
  })
})
