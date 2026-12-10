import { PageArea } from "@/looks/page-area"
import { statesOf } from "@/looks/shared/look-states"

/**
 * "Meeting not found" for a slug Central-Query doesn't have (deleted meeting, old or mistyped link),
 * "Page not found" for an address that matches no route.
 */
export function NotFound({ what }: { what: "meeting" | "page" }) {
  return (
    <PageArea>
      {(look) => {
        const states = statesOf(look)
        return (
          <>
            <states.BackLink />
            <states.NotFound what={what} />
          </>
        )
      }}
    </PageArea>
  )
}
