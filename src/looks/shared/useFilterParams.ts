import { useCallback } from "react"

import {
  type SetURLSearchParams,
  useSearchParams,
} from "react-router"

/**
 * The list's filters, kept in the page's address as before. A filter change is a new address on the same page,
 * so it keeps the page where it is: ScrollRestoration (components/PageScroll.tsx) would otherwise send the
 * visitor to the top of the page at every chip, as for a new page.
 */
export function useFilterParams(): [URLSearchParams, SetURLSearchParams] {
  const [filterParams, setSearchParams] = useSearchParams()
  const setFilterParams = useCallback<SetURLSearchParams>(
    (next, options) => {
      setSearchParams(next, { preventScrollReset: true, ...options })
    },
    [setSearchParams]
  )
  return [filterParams, setFilterParams]
}
