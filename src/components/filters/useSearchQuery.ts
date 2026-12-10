import {
  useEffect,
  useRef,
  useState,
} from "react"

/**
 * The search box's text. It is sent on 300 ms after the last key; fewer than 3 characters show a warning
 * (updateQueryParams then leaves the filter as it was). Shared by SearchFilter.tsx and the looks' search box.
 */
export function useSearchQuery(
  initialValue: string,
  onQueryChange: (query: string) => void,
  showMinCharWarning = true
) {
  const [searchQuery, setSearchQuery] = useState(initialValue)
  const [showWarning, setShowWarning] = useState(false)
  const isInitialMount = useRef(true)

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }

    const delayDebounce = setTimeout(() => {
      onQueryChange(searchQuery)
    }, 300)

    if (showMinCharWarning) {
      setShowWarning(searchQuery.length > 0 && searchQuery.length < 3)
    }

    return () => {
      clearTimeout(delayDebounce)
    }
  },
  // Intentionally omitting onQueryChange from deps array
  // See PR #63 for full discussion
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [searchQuery, showMinCharWarning])

  return { searchQuery, setSearchQuery, showWarning }
}
