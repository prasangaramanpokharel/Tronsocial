"use client"

import { createContext, useContext, useState } from "react"

interface SidebarContextValue {
  expanded: boolean
  toggle: () => void
}

const SidebarContext = createContext<SidebarContextValue>({
  expanded: true,
  toggle: () => {},
})

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(true)

  const toggle = () => setExpanded((prev) => !prev)

  return (
    <SidebarContext.Provider value={{ expanded, toggle }}>
      {children}
    </SidebarContext.Provider>
  )
}

export function useSidebar() {
  return useContext(SidebarContext)
}
