import {
  describe,
  expect,
  test,
} from "vitest"

import i18n from "./index"
import en from "./locales/en"
import es from "./locales/es"
import fa from "./locales/fa"
import fr from "./locales/fr"
import it from "./locales/it"
import ja from "./locales/ja"
import pt from "./locales/pt"
import ru from "./locales/ru"

type Strings = Record<string, unknown>

// A missing key falls back to English without a sound, so nothing else would show it
const translations: Record<string, Strings> = { es, fa, fr, it, ja, pt, ru }

/** Every key, a nested one as "types.O" */
const keysOf = (strings: Strings, prefix = ""): string[] =>
  Object.entries(strings).flatMap(([key, value]) =>
    value !== null && typeof value === "object" ? keysOf(value as Strings, `${prefix}${key}.`) : [`${prefix}${key}`]
  )

const valueAt = (strings: Strings, key: string): unknown =>
  key.split(".").reduce<unknown>((part, name) => (part as Strings | undefined)?.[name], strings)

describe("the translations", () => {
  test.each(Object.entries({ en, ...translations }))("%s supplies both meeting definitions without fallback", (language, strings) => {
    const definitions = ["type_help.O", "type_help.C"].map((key) => {
      const text = valueAt(strings, key)
      expect(text).toMatch(/\S/)
      expect(i18n.t(key, { lng: language, fallbackLng: false })).toBe(text)
      if (language !== "en") expect(text).not.toBe(valueAt(en, key))
      return text
    })
    expect(definitions[0]).not.toBe(definitions[1])
  })

  // A key may be empty on purpose: Japanese needs no word for "at" between a day and a time
  test.each(Object.keys(translations))("%s has every key of English", (language) => {
    const missing = keysOf(en).filter((key) => typeof valueAt(translations[language], key) !== "string")
    expect(missing).toEqual([])
  })
})
