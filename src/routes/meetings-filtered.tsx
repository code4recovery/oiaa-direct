import { Outlet } from "react-router"

import { PageArea } from "@/looks/page-area"
import { getMeetings } from "@/getData"
import { ListPage } from "@/looks/shared/ListPage"
import type { MeetingsListResult } from "@/looks/shared/types"
import {
  buildMeetingsQueryString,
  shuffleWithinTimeSlots,
} from "@/utils/meetings-utils"
import { logError } from "@/utils/logger"

import type { Route } from "./+types/meetings-filtered"

// Generate cache key from search params
function getCacheKey(searchParams: URLSearchParams): string {
  const hasParams = [...searchParams.entries()].length > 0
  return !hasParams ? 'default' : searchParams.toString()
}

// Promise-based cache to deduplicate concurrent loader calls
const loaderCache = new Map<string, Promise<MeetingsListResult>>()

function loadMeetings(searchParams: URLSearchParams): Promise<MeetingsListResult> {
  const qs = buildMeetingsQueryString(searchParams)
  const cacheKey = getCacheKey(searchParams)
  
  // Check cache - if exists, return it
  const cachedEntry = loaderCache.get(cacheKey)
  if (cachedEntry) {
    return cachedEntry
  }
  
  // Create and store promise immediately (before awaiting) to prevent race conditions
  const promise = (async () => {
    try {
      const meetings = await getMeetings(qs)
      if (!Array.isArray(meetings)) throw new Error("Meetings answer is not a list")
      return { meetings: shuffleWithinTimeSlots(meetings), loadFailed: false }
    } catch (error) {
      logError(error, "meetings list")
      // Don't cache a failure, so Retry calls the API again
      loaderCache.delete(cacheKey)
      return { meetings: [], loadFailed: true }
    }
  })()
  
  // Store in cache IMMEDIATELY (synchronously) so concurrent calls can see it
  loaderCache.set(cacheKey, promise)
  
  // Set up cache cleanup after promise resolves
  void promise.finally(() => {
    setTimeout(() => {
      // Only remove this entry: after a failed load, Retry may have cached a newer one
      if (loaderCache.get(cacheKey) === promise) loaderCache.delete(cacheKey)
    }, 60000) // 60 seconds
  })
  
  return promise
}

// The loader does not wait for the meetings: the page draws its filters and heading at once, with
// placeholders, and the list takes their place when the answer comes (4 to 6 seconds on OIAA's staging).
export function clientLoader({ request }: Route.ClientLoaderArgs) {
  const { searchParams } = new URL(request.url)
  return { list: loadMeetings(searchParams) }
}

export default function MeetingsFiltered({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <PageArea>{(look) => <ListPage look={look} list={loaderData.list} />}</PageArea>
      <Outlet />
    </>
  )
}
