import {
  describe,
  expect,
  test,
} from "vitest"

import {
  chosenChipCount,
  getActiveFiltersStatus,
} from "./useFilterControls"

const params = (query: string) => new URLSearchParams(query)

describe("getActiveFiltersStatus", () => {
  test("nothing set: no active filter", () => {
    expect(getActiveFiltersStatus(params(""), "wednesday", "wednesday", "evening", "evening")).toEqual({
      count: 0,
      hasActive: false,
    })
  })

  test("search, chips, another day and another time each count", () => {
    expect(
      getActiveFiltersStatus(params("nameQuery=sober&formats=B&formats=D&type=O"), "friday", "wednesday", "night", "evening")
        .count
    ).toBe(6)
  })

  test("Ongoing counts once, and the day and time do not count with it", () => {
    expect(getActiveFiltersStatus(params("scheduled=false"), "friday", "wednesday", "night", "evening")).toEqual({
      count: 1,
      hasActive: true,
    })
  })
})

describe("chosenChipCount", () => {
  test("only the chips of the five groups (the badge on the bar's Filters button)", () => {
    expect(chosenChipCount(params("nameQuery=x&start=2026&formats=B&languages=en&languages=es"))).toBe(3)
  })
})
