import { useLayoutEffect } from "react"

import {
  NavigationType,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigationType,
} from "react-router"

/**
 * Back: ScrollRestoration puts the list where the visitor left it, but before "Show more" is measured under
 * cut notes (Join panel). That comes a moment later, in the same task, and the browser then keeps the
 * cards above in view instead. Putting the restored position back once more, in the next frame, brings the
 * meeting the visitor opened back where it was.
 */
export function ScrollSettle() {
  const location = useLocation()
  const navigationType = useNavigationType()
  useLayoutEffect(() => {
    if (navigationType !== NavigationType.Pop) return
    const restored = window.scrollY
    const frame = requestAnimationFrame(() => {
      if (window.scrollY !== restored) window.scrollTo(0, restored)
    })
    return () => {
      cancelAnimationFrame(frame)
    }
    // Once per page shown, with the navigation that showed it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  return null
}

/**
 * The parent of every route in WordPress (entry-wordpress.tsx). A page opened by a link starts at its top: without
 * this, a meeting opened far down the list showed its last lines or OIAA's footer. Back puts the list where the
 * visitor left it. A filter change keeps the page where it is (preventScrollReset, looks/shared/useFilterParams.ts).
 * The standalone app has ScrollRestoration in root.tsx.
 */
export function PageScroll() {
  return (
    <>
      <ScrollRestoration />
      <ScrollSettle />
      <Outlet />
    </>
  )
}
