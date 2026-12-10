import {
  useEffect,
  useRef,
  useState,
} from "react"

/**
 * The search box's text. It is sent on 300 ms after the last key; fewer than 3 characters show a warning
 * (updateQueryParams then leaves the filter as it was). Shared by SearchFilter.tsx and the looks' search box.
 *
 * The box shows the search of the page's address: when that changes from outside the box (Back, Forward,
 * Clear Filters, Scheduled / Ongoing), the box takes it, over anything typed and not yet sent. The box's own
 * search arriving in the address leaves the box as it is, so a visitor who typed on meanwhile keeps that.
 */
export function useSearchQuery(
  addressQuery: string,
  onQueryChange: (query: string) => void,
  showMinCharWarning = true
) {
  const [searchQuery, setSearchQuery] = useState(addressQuery)
  const [showWarning, setShowWarning] = useState(false)
  const isInitialMount = useRef(true)
  // The address's search when the box last looked, and what the box last sent until the address shows it
  const [seen, setSeen] = useState<{ address: string; sent: string | null }>({ address: addressQuery, sent: null })
  const currentAddress = useRef(addressQuery)

  if (addressQuery !== seen.address) {
    setSeen({ address: addressQuery, sent: null })
    if (addressQuery !== seen.sent) setSearchQuery(addressQuery)
  }

  useEffect(() => {
    currentAddress.current = addressQuery
  }, [addressQuery])

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }

    const delayDebounce = setTimeout(() => {
      // Nothing to send when the address already holds this search (the box has just taken it from there)
      if (searchQuery === currentAddress.current) return
      setSeen((current) => ({ ...current, sent: searchQuery }))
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
