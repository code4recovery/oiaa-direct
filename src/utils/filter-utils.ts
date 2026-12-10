import { DateTime } from "luxon"
import type { WeekdayNumbers } from "luxon"

export const TIME_FRAMES = {
  morning: { start: "04:00", end: "10:59", hours: 7 },
  midday: { start: "11:00", end: "12:59", hours: 2 },
  afternoon: { start: "13:00", end: "16:59", hours: 4 },
  evening: { start: "17:00", end: "20:59", hours: 4 },
  night: { start: "21:00", end: "03:59", hours: 7 },
} as const

export type TimeFrame = keyof typeof TIME_FRAMES

/** The choices of the Day and Time selects; `key` is the word in the language files. */
export const DAY_KEYS = [
  { value: "monday", key: "monday" },
  { value: "tuesday", key: "tuesday" },
  { value: "wednesday", key: "wednesday" },
  { value: "thursday", key: "thursday" },
  { value: "friday", key: "friday" },
  { value: "saturday", key: "saturday" },
  { value: "sunday", key: "sunday" },
] as const

export const TIME_FRAME_KEYS = [
  { value: "morning", key: "morning" },
  { value: "midday", key: "midday" },
  { value: "afternoon", key: "afternoon" },
  { value: "evening", key: "evening" },
  { value: "night", key: "night" },
] as const

/** The Time select's 24 hourly choices after the five parts of the day: value "HH:mm", label in the visitor's locale. */
export const hourlyOptions = (): { value: string; label: string }[] =>
  Array.from({ length: 24 }, (_, hour) => {
    const dt = DateTime.fromObject({ hour, minute: 0 })
    return { value: dt.toFormat("HH:mm"), label: dt.toLocaleString(DateTime.TIME_SIMPLE) }
  })

/** Default query window (in hours) used when no named TimeFrame applies (e.g. a custom HH:MM time string). */
export const DEFAULT_HOURS_WINDOW = 1

export const WEEKDAY_MAP: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
}


export function getCurrentTimeFrame(): TimeFrame {
  const currentHour = DateTime.local().hour
  
  if (currentHour >= 4 && currentHour < 11) return "morning"
  if (currentHour >= 11 && currentHour < 13) return "midday"
  if (currentHour >= 13 && currentHour < 17) return "afternoon"
  if (currentHour >= 17 && currentHour < 21) return "evening"
  return "night"
}

export function getCurrentDay(): string {
  return DateTime.local().toFormat("cccc").toLowerCase()
}


export function calculateTargetDate(day: string, timeFrame: string): DateTime {
  const targetWeekday = WEEKDAY_MAP[day.toLowerCase()]
  const now = DateTime.local()

  let selectedHour = 0
  let selectedMinute = 0

  if (timeFrame in TIME_FRAMES) {
    const { start } = TIME_FRAMES[timeFrame as TimeFrame]
    selectedHour = parseInt(start.split(":")[0], 10)
    selectedMinute = parseInt(start.split(":")[1], 10)
  } else {

    const [hour, minute] = timeFrame.split(":").map(Number)
    selectedHour = hour
    selectedMinute = minute
  }

  let targetDate = now.set({
    weekday: targetWeekday as WeekdayNumbers,
    hour: selectedHour,
    minute: selectedMinute,
    second: 0,
    millisecond: 0,
  })

  if (
    now.weekday === targetWeekday &&
    (now.hour > selectedHour || (now.hour === selectedHour && now.minute >= selectedMinute))
  ) {
    targetDate = targetDate.plus({ weeks: 1 })
  } else if (now.weekday > targetWeekday) {
    targetDate = targetDate.plus({ weeks: 1 })
  }

  return targetDate
}

export function createTimeFilterParams(day: string, timeFrame: string): { start?: string; hours: number } {
  const targetDate = calculateTargetDate(day, timeFrame)
  
  if (timeFrame in TIME_FRAMES) {
    const { hours } = TIME_FRAMES[timeFrame as TimeFrame]
    const utcStart = targetDate.toUTC().toISO()
    return {
      start: utcStart ?? undefined,
      hours,
    }
  } else {
    const utcStart = targetDate.toUTC().toISO()
    return {
      start: utcStart ?? undefined,
      hours: DEFAULT_HOURS_WINDOW,
    }
  }
}


export function updateQueryParams(
  params: URLSearchParams,
  query: string
): URLSearchParams {
  const next = new URLSearchParams(params)
  
  if (query.length > 2) {
    next.set("nameQuery", query)
  } else if (query.length === 0) {
    next.delete("nameQuery")
  }
  
  return next
}

export function updateTimeParams(
  params: URLSearchParams,
  day: string,
  timeFrame: string
): URLSearchParams {
  const next = new URLSearchParams(params)
  const timeParams = createTimeFilterParams(day, timeFrame)
  
  if (timeParams.start) {
    next.set("start", timeParams.start)
  }
  next.set("hours", String(timeParams.hours))
  
  return next
}

/**
 * The Day and Time choices an address was made from: updateTimeParams read backwards, in the visitor's own
 * time zone. Undefined when the address has no start, or one that none of the choices makes.
 */
export function readTimeParams(params: URLSearchParams): { day: string; timeFrame: string } | undefined {
  const start = params.get("start")
  if (!start) return undefined
  const local = DateTime.fromISO(start).toLocal()
  if (!local.isValid) return undefined
  const day = Object.keys(WEEKDAY_MAP).find((name) => WEEKDAY_MAP[name] === local.weekday)
  const time = local.toFormat("HH:mm")
  const hours = Number(params.get("hours"))
  const frame = (Object.keys(TIME_FRAMES) as TimeFrame[]).find(
    (name) => TIME_FRAMES[name].start === time && TIME_FRAMES[name].hours === hours
  )
  // One of the 24 hours of the Time list (a one-hour window)
  const timeFrame = frame ?? (local.minute === 0 && hours === DEFAULT_HOURS_WINDOW ? time : undefined)
  return day && timeFrame ? { day, timeFrame } : undefined
}

export function isScheduledMode(params: URLSearchParams): boolean {
  return params.get("scheduled") !== "false"
}

export function updateScheduledParam(
  params: URLSearchParams,
  isScheduled: boolean
): URLSearchParams {
  const next = new URLSearchParams(params)
  
  if (isScheduled) {
    next.delete("scheduled")
  } else {
    next.set("scheduled", "false")
    next.delete("start")
    next.delete("hours")
  }
  
  return next
}
