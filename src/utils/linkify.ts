/**
 * Splits free text typed by a meeting's contact (notes, join notes) into plain text and links, so the
 * text can be drawn as typed with its web and email addresses clickable. No character is changed.
 */
export type TextSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string }

const LINK_RE =
  /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/gi

const count = (text: string, char: string) => text.split(char).length - 1

// A full stop or comma at the end belongs to the sentence, not the address. A closing bracket too,
// unless the address opened one itself (https://en.wikipedia.org/wiki/Bill_W._(film)).
const splitTrailing = (match: string): [string, string] => {
  let end = match.length
  for (;;) {
    const last = match[end - 1]
    if (".,;:!?".includes(last)) {
      end--
    } else if (last === ")" && count(match.slice(0, end), ")") > count(match.slice(0, end), "(")) {
      end--
    } else {
      break
    }
  }
  return [match.slice(0, end), match.slice(end)]
}

const hrefFor = (address: string): string => {
  if (/^https?:\/\//i.test(address)) return address
  if (/^www\./i.test(address)) return `https://${address}`
  return `mailto:${address}`
}

export function linkify(text: string): TextSegment[] {
  const segments: TextSegment[] = []
  const pushText = (part: string) => {
    if (!part) return
    const last = segments.at(-1)
    if (last?.kind === "text") last.text += part
    else segments.push({ kind: "text", text: part })
  }
  let from = 0
  for (const match of text.matchAll(LINK_RE)) {
    const index = match.index
    pushText(text.slice(from, index))
    const [address, trailing] = splitTrailing(match[0])
    if (address.includes("@") || /^(https?:\/\/|www\.)./i.test(address)) {
      segments.push({ kind: "link", text: address, href: hrefFor(address) })
    } else {
      pushText(address)
    }
    pushText(trailing)
    from = index + match[0].length
  }
  pushText(text.slice(from))
  return segments
}

/**
 * Where a phone's dial string may break: after each run of commas or #, as in
 * "+16465588656,,248631103#,,3333#". Joined back together the parts are the text unchanged.
 */
export function dialBreakParts(text: string): string[] {
  const parts: string[] = []
  let current = ""
  const isPause = (char: string | undefined) => char === "," || char === "#"
  for (let i = 0; i < text.length; i++) {
    current += text[i]
    if (isPause(text[i]) && i + 1 < text.length && !isPause(text[i + 1])) {
      parts.push(current)
      current = ""
    }
  }
  if (current) parts.push(current)
  return parts
}

/** The plain lines of a text, for notes: one paragraph per line; lines of only spaces are dropped. */
export function paragraphs(text: string | string[] | undefined | null): string[] {
  if (!text) return []
  const joined = Array.isArray(text) ? text.join("\n") : text
  return joined
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}
