import {
  describe,
  expect,
  test,
} from "vitest"

import type { Meeting } from "@/meetingTypes"

import {
  cleanValue,
  getJoinDetails,
  getJoinWays,
  webHref,
} from "./join-details"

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

describe("cleanValue", () => {
  test("only spaces count as empty; inside spaces and capitals stay", () => {
    expect(cleanValue("   ")).toBeUndefined()
    expect(cleanValue(undefined)).toBeUndefined()
    expect(cleanValue(" password:  REFLECt ")).toBe("password:  REFLECt")
  })
})

describe("webHref", () => {
  test("http and https only", () => {
    expect(webHref("https://us02web.zoom.us/j/248631103?pwd=abc")).toBe("https://us02web.zoom.us/j/248631103?pwd=abc")
    expect(webHref(" http://tnnaa.com/ ")).toBe("http://tnnaa.com/")
    expect(webHref("javascript:alert(1)")).toBeUndefined()
    expect(webHref("zoom.us/j/123")).toBeUndefined()
    expect(webHref("")).toBeUndefined()
    expect(webHref("https://")).toBeUndefined()
  })

  test("a join link typed with a space inside is still a link (44 of OIAA's meetings)", () => {
    expect(webHref("https://us02web.zoom.us/j/ 7926179050")).toBe("https://us02web.zoom.us/j/ 7926179050")
    expect(getJoinWays(meeting({ conference_url: "https://us02web.zoom.us/j/851 2960 3303" })).url).toBe(
      "https://us02web.zoom.us/j/851 2960 3303"
    )
  })
})

describe("getJoinDetails", () => {
  test("values are as typed; values of only spaces are left out", () => {
    expect(
      getJoinDetails(
        meeting({
          conference_url_notes: "ID:  248 631 103 Passcode: 3333",
          conference_phone: "  ",
          conference_phone_notes: "+1-646-558-8656 or One Touch PHONE button",
        })
      )
    ).toEqual({
      urlNotes: "ID:  248 631 103 Passcode: 3333",
      phone: undefined,
      phoneNotes: "+1-646-558-8656 or One Touch PHONE button",
    })
  })
})

describe("getJoinWays", () => {
  test("a link and a phone: no stand-in, the phone dials", () => {
    const ways = getJoinWays(
      meeting({
        conference_url: "https://zoom.us/j/1",
        conference_phone: "+16465588656,,248631103#",
        groupWebsite: "https://tnnaa.com/",
      })
    )
    expect(ways.url).toBe("https://zoom.us/j/1")
    expect(ways.tel).toBe("tel:+16465588656,,248631103%23")
    expect(ways.standIn).toBeUndefined()
  })

  test("no link and no phone: the website stands in, or else the email", () => {
    expect(getJoinWays(meeting({ groupWebsite: "https://a.org", groupEmail: "a@b.org" })).standIn).toBe("website")
    expect(getJoinWays(meeting({ groupEmail: "a@b.org" })).standIn).toBe("email")
    expect(getJoinWays(meeting({})).standIn).toBeUndefined()
  })

  test("join notes alone are a way in: nothing stands in", () => {
    expect(
      getJoinWays(meeting({ conference_url_notes: "Email for the link", groupEmail: "a@b.org" })).standIn
    ).toBeUndefined()
  })

  test("a website that is not http or https is not used", () => {
    expect(getJoinWays(meeting({ groupWebsite: "javascript:alert(1)" })).website).toBeUndefined()
  })

  test("a phone that cannot be dialled safely has no tel: link but is kept as text", () => {
    const ways = getJoinWays(meeting({ conference_phone: "3126266799 591101330 ##" }))
    expect(ways.tel).toBeUndefined()
    expect(ways.phone).toBe("3126266799 591101330 ##")
  })
})
