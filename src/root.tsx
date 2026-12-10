import "./index.css"

import { StrictMode } from "react"

import { Outlet, Scripts, ScrollRestoration } from "react-router"

import { LooksProvider } from "@/looks/page-area"

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <link rel="icon" type="image/svg+xml" href="/vite.svg" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Online Intergroup Meetings</title>
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function Root() {
  return (
    <StrictMode>
      {/* Outside WordPress the look comes from VITE_LOOK (for example VITE_LOOK=reading in a .env.local) */}
      <LooksProvider look={import.meta.env.VITE_LOOK as string | undefined}>
        <Outlet />
      </LooksProvider>
    </StrictMode>
  )
}
