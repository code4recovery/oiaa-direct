import {
  describe,
  expect,
  test,
} from "vitest"

import {
  fixOldAddress,
  translateOldAddress,
} from "./old-address"

const translate = (query: string) => translateOldAddress(new URLSearchParams(query))?.toString()

describe("translateOldAddress", () => {
  test("an old bookmark's address: the old tags become this page's filters, nothing doubled", () => {
    expect(translate("tags=Secular&tags=Women&type=C&communities=W")).toBe("type=C&communities=W&formats=A")
  })

  test("names in the old page's other languages, and languages by name", () => {
    expect(translate("tags=Mujer&tags=Espa%C3%B1ol")).toBe("communities=W&languages=es")
    expect(translate("tags=Spanish")).toBe("languages=es")
  })

  test("Open and Closed stay one choice", () => {
    expect(translate("tags=Open&tags=Closed")).toBe("type=C")
  })

  test("Ongoing switches the list to the meetings without a time", () => {
    expect(translate("tags=Ongoing&tags=Women")).toBe("scheduled=false&communities=W")
    expect(translate("tags=En+marcha")).toBe("scheduled=false")
  })

  test("names with no filter here (days, times) are left out", () => {
    expect(translate("tags=Monday&tags=Morning")).toBe("")
  })

  test("the old search becomes the search box, from one letter as on the old page", () => {
    expect(translate("search=step%20study")).toBe("nameQuery=step+study")
    expect(translate("search=AA")).toBe("nameQuery=AA")
    expect(translate("search=%20%20")).toBe("")
    expect(translate("search=step&nameQuery=big")).toBe("nameQuery=big")
  })

  test("a built-in name of a JavaScript object is no old name", () => {
    expect(translate("tags=constructor&tags=toString&tags=__proto__")).toBe("")
  })

  test("a choice already made in this page's words wins over an old name", () => {
    expect(translate("type=C&tags=Open")).toBe("type=C")
    expect(translate("scheduled=false&tags=Ongoing&tags=Women")).toBe("scheduled=false&communities=W")
    expect(translate("scheduled=true&tags=Ongoing")).toBe("scheduled=true")
    // A day and time chosen here after the old bookmark was opened: the list keeps that day
    expect(translate("tags=Ongoing&start=2026-12-15T10%3A00%3A00Z&hours=1")).toBe(
      "start=2026-12-15T10%3A00%3A00Z&hours=1"
    )
  })

  test("every other part of the address is kept", () => {
    expect(translate("utm_source=news&tags=Women&page_id=7")).toBe("utm_source=news&page_id=7&communities=W")
  })

  test("undefined for an address with nothing of the old page", () => {
    expect(translate("type=C&communities=W")).toBeUndefined()
    expect(translate("")).toBeUndefined()
  })
})

describe("fixOldAddress", () => {
  const run = (url: string) => {
    const location = new URL(url) as unknown as Location
    const calls: unknown[][] = []
    const history = { state: { idx: 0 }, replaceState: (...args: unknown[]) => calls.push(args) } as unknown as History
    fixOldAddress(location, history)
    return calls
  }

  test("replaces the address in place, keeping the path, the hash and the history state", () => {
    expect(run("https://aa-intergroup.org/meetings/?tags=Women#x")).toEqual([
      [{ idx: 0 }, "", "/meetings/?communities=W#x"],
    ])
  })

  test("no query left: just the path", () => {
    expect(run("https://aa-intergroup.org/meetings/?tags=Monday")).toEqual([[{ idx: 0 }, "", "/meetings/"]])
  })

  test("leaves a new address alone", () => {
    expect(run("https://aa-intergroup.org/meetings/?communities=W")).toEqual([])
  })
})
