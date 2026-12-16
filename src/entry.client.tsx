import "./i18n"

import * as Sentry from "@sentry/react"

import { HydratedRouter } from "react-router/dom"
import React from "react"
import ReactDOM from "react-dom/client"

import { fixOldAddress } from "@/utils/old-address"

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    enabled: import.meta.env.PROD,
    sendDefaultPii: false,
    enableLogs: !import.meta.env.PROD,
  })
}

// An old meeting page bookmark (?tags=Women) gets this page's filters before the router reads the address
fixOldAddress()

ReactDOM.hydrateRoot(
  document,
  <React.StrictMode>
    <HydratedRouter />
  </React.StrictMode>
)
