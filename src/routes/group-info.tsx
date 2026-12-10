import { Suspense } from "react"

import {
  Await,
  useParams,
} from "react-router"

import { PageArea } from "@/looks/page-area"
import {
  getMeeting,
  getRelatedDetails,
} from "@/getData"
import { statesOf } from "@/looks/shared/look-states"
import type { MeetingPageResult } from "@/looks/shared/types"
import { isNotFound } from "@/utils/meetings-utils"

import type { Route } from "./+types/group-info"

async function loadMeetingPage(slug: string): Promise<MeetingPageResult> {
  try {
    const [meeting, group] = await Promise.all([
      getMeeting(slug),
      getRelatedDetails(`${slug}/related-group-info`)
    ])
    return { found: true as const, meeting, group }
  } catch (error) {
    // Central-Query answers 404 for a slug it doesn't have (deleted meeting, old or mistyped link).
    // Anything else goes to the route's error page.
    if (isNotFound(error)) return { found: false as const }
    throw error
  }
}

// The loader does not wait: "Back to Meetings" and placeholders show at once, the meeting when it arrives.
export function clientLoader({ params }: Route.ClientLoaderArgs) {
  const page = loadMeetingPage(params.slug)
  // A failure reaches the route's error page through <Await>; this only keeps the browser from first
  // reporting it as an unhandled rejection.
  void page.catch(() => undefined)
  return { page }
}

export default function GroupInfo({ loaderData }: Route.ComponentProps) {
  const { slug } = useParams()
  return (
    <PageArea>
      {(look) => {
        const states = statesOf(look)
        return (
          <>
            <states.BackLink />
            <Suspense key={slug} fallback={<states.MeetingLoading />}>
              <Await resolve={loaderData.page}>
                {(page: MeetingPageResult) =>
                  page.found ? (
                    <look.MeetingPage meeting={page.meeting} group={page.group} />
                  ) : (
                    <states.NotFound what="meeting" />
                  )
                }
              </Await>
            </Suspense>
          </>
        )
      }}
    </PageArea>
  )
}
