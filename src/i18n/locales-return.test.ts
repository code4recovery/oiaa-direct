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

const RETURN_KEYS = ["return_title", "return_joined_at", "return_note", "return_clear", "return_cleared"]

describe("the translations of Return to a meeting", () => {
  test.each(Object.entries({ en, ...translations }))("%s supplies its five texts without fallback", (language, strings) => {
    for (const key of RETURN_KEYS) {
      const text = valueAt(strings, key)
      expect(text, key).toMatch(/\S/)
      expect(i18n.t(key, { lng: language, fallbackLng: false, time: "{{time}}" }), key).toBe(text)
      if (language !== "en") expect(text, key).not.toBe(valueAt(en, key))
    }
    // The time of the press goes into the sentence; the note says three hours, as long as a press is kept
    expect(valueAt(strings, "return_joined_at")).toContain("{{time}}")
    expect(valueAt(strings, "return_note")).toMatch(/[3۳]/)
  })

  // A key may be empty on purpose: Japanese needs no word for "at" between a day and a time
  test.each(Object.keys(translations))("%s has every key of English", (language) => {
    const missing = keysOf(en).filter((key) => typeof valueAt(translations[language], key) !== "string")
    expect(missing).toEqual([])
  })
})
