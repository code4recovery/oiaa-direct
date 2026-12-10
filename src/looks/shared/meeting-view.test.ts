import "@/i18n"

import i18n from "i18next"
import {
  describe,
  expect,
  test,
} from "vitest"

import type { Meeting } from "@/meetingTypes"

import {
  factRows,
  listNotes,
  meetingTimes,
  tagList,
} from "./meeting-view"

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

const t = i18n.getFixedT("en")

describe("meetingTimes", () => {
  test("the visitor's day and time, and the meeting's own in its zone", () => {
    const times = meetingTimes(
      { timeUTC: "2026-11-28T01:15:00.000Z", timezone: "America/New_York" },
      "en",
      "America/Los_Angeles"
    )
    expect(times).toEqual({
      userDay: "Friday",
      userTime: "5:15 PM",
      meetingDay: "Friday",
      meetingTime: "8:15 PM",
      zone: "America/New York",
      sameZone: false,
    })
  })

  test("the meeting's day can be another than the visitor's", () => {
    const times = meetingTimes(
      { timeUTC: "2026-11-27T17:30:00.000Z", timezone: "Pacific/Auckland" },
      "en",
      "America/Los_Angeles"
    )
    expect([times?.userDay, times?.meetingDay]).toEqual(["Friday", "Saturday"])
  })

  test("the same zone as the visitor's: shown once", () => {
    expect(
      meetingTimes({ timeUTC: "2026-11-26T02:30:00.000Z", timezone: "America/Los_Angeles" }, "en", "America/Los_Angeles")
        ?.sameZone
    ).toBe(true)
  })

  test("no day and time (ongoing), or a zone that does not exist: nothing", () => {
    expect(meetingTimes({}, "en", "America/Los_Angeles")).toBeUndefined()
    expect(meetingTimes({ timeUTC: "2026-11-26T02:30:00.000Z", timezone: "Mars/Base" }, "en")).toBeUndefined()
  })
})

describe("tagList", () => {
  test("every tag, Open or Closed first, in the plugin's words; an unknown code in capitals", () => {
    const tags = tagList(
      meeting({ type: "O", formats: ["B", "D"], communities: ["NB"], languages: ["en", "xx" as never] }),
      t
    )
    expect(tags.map((tag) => tag.label)).toEqual(["Open", "Big Book", "Discussion", "Non-Binary", "English", "XX"])
  })

  test("no tags at all: an empty list", () => {
    expect(tagList(meeting({}), t)).toEqual([])
  })
})

describe("factRows", () => {
  test("a kind with no tags has no row, so no heading stands empty", () => {
    const rows = factRows(meeting({ formats: ["ST"], languages: ["fa"] }), t)
    expect(rows.map((row) => [row.title, row.tags.map((tag) => tag.label)])).toEqual([
      ["Formats", ["Step Study"]],
      ["Languages", ["Persian"]],
    ])
  })
})

describe("listNotes", () => {
  test("the meeting's notes, then the group's, line by line", () => {
    expect(listNotes(meeting({ notes: "Meeting format:  Gratitude" as never, groupNotes: "First\n\nSecond" }))).toEqual([
      "Meeting format:  Gratitude",
      "First",
      "Second",
    ])
  })
})
