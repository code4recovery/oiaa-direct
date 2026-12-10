import { useEffect } from "react"

import {
  useLocation,
  useNavigate,
  useNavigation,
  useRouteError,
} from "react-router"

import { PageArea } from "@/looks/page-area"
import { statesOf } from "@/looks/shared/look-states"
import { logError } from "@/utils/logger"

/**
 * The error page for both route tables (routes.ts via routes/layout.tsx, and entry-wordpress.tsx).
 * Shown when a loader's answer fails (Central-Query down or answering 500) or a page throws while rendering.
 * The error goes to Sentry through logError.
 */
export function RouteError() {
  const error = useRouteError()
  const location = useLocation()
  const navigate = useNavigate()
  const navigation = useNavigation()

  // Retry goes to the same address again. Not revalidate(): the loaders answer at once (the meeting comes
  // later, through <Await>), so a revalidation is over before the page is drawn again, and this error page
  // then never lets go of its error. A new visit to the address always does.
  const retry = () => {
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, preventScrollReset: true }
    )
  }

  useEffect(() => {
    logError(error, "route error")
  }, [error])

  return (
    <PageArea>
      {(look) => {
        const states = statesOf(look)
        return <states.PageFailed onRetry={retry} busy={navigation.state === "loading"} />
      }}
    </PageArea>
  )
}
