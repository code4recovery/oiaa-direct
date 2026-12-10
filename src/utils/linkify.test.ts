import {
  describe,
  expect,
  test,
} from "vitest"

import {
  dialBreakParts,
  linkify,
  paragraphs,
} from "./linkify"

const joined = (text: string) =>
  linkify(text)
    .map((s) => s.text)
    .join("")

describe("linkify", () => {
  test("plain text stays one text part", () => {
    expect(linkify("ID: 370 763 6449")).toEqual([{ kind: "text", text: "ID: 370 763 6449" }])
  })

  test("a web address becomes a link; the text around it is kept", () => {
    expect(linkify("For password, use this link: https://forms.gle/MYu9f now")).toEqual([
      { kind: "text", text: "For password, use this link: " },
      { kind: "link", text: "https://forms.gle/MYu9f", href: "https://forms.gle/MYu9f" },
      { kind: "text", text: " now" },
    ])
  })

  test("www. gets https://, an email address gets mailto:", () => {
    const links = linkify("see www.aa.org or write serenandwell@outlook.com").filter((s) => s.kind === "link")
    expect(links).toEqual([
      { kind: "link", text: "www.aa.org", href: "https://www.aa.org" },
      { kind: "link", text: "serenandwell@outlook.com", href: "mailto:serenandwell@outlook.com" },
    ])
  })

  test("a full stop, comma or unopened bracket at the end is not part of the link", () => {
    expect(linkify("Visit https://tnnaa.com/.")[1]).toEqual({
      kind: "link",
      text: "https://tnnaa.com/",
      href: "https://tnnaa.com/",
    })
    expect(linkify("(email flatline.recovery.12@gmail.com)")[1]).toMatchObject({
      text: "flatline.recovery.12@gmail.com",
    })
    expect(linkify("https://en.wikipedia.org/wiki/Bill_(film), ok")[0]).toMatchObject({
      text: "https://en.wikipedia.org/wiki/Bill_(film)",
    })
  })

  test("no character is changed: the parts join back to the text, capitals and double spaces kept", () => {
    const text = "password:  REFLECt\nPasscode: Email nzdaily@gmail.com.  Thanks!"
    expect(joined(text)).toBe(text)
  })

  test("a word with a dot is not a link", () => {
    expect(linkify("Step 12. Tradition 3.")).toEqual([{ kind: "text", text: "Step 12. Tradition 3." }])
  })
})

describe("dialBreakParts", () => {
  test("breaks after each run of commas or #", () => {
    expect(dialBreakParts("+16465588656,,248631103#,,3333#")).toEqual([
      "+16465588656,,",
      "248631103#,,",
      "3333#",
    ])
  })

  test("a number with no pause stays whole, and nothing is lost", () => {
    expect(dialBreakParts("1-701-802-5103")).toEqual(["1-701-802-5103"])
    const text = "+13126266799,,85895452745#,,,,*121212# US"
    expect(dialBreakParts(text).join("")).toBe(text)
  })
})

describe("paragraphs", () => {
  test("one paragraph per line; empty lines and lines of only spaces are dropped", () => {
    expect(paragraphs("First line\n\n   \nSecond line  \r\nThird")).toEqual([
      "First line",
      "Second line",
      "Third",
    ])
  })

  test("nothing, only spaces, or an array of lines", () => {
    expect(paragraphs(undefined)).toEqual([])
    expect(paragraphs("   ")).toEqual([])
    expect(paragraphs(["a", " ", "b"])).toEqual(["a", "b"])
  })
})
