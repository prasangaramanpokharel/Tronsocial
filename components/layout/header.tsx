"use client"

import Link from "next/link"
import { Bell, PenSquare, Menu } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useAuth } from "@/contexts/AuthContext"
import { useSidebar } from "@/contexts/SidebarContext"
import { Search } from "lucide-react"

export function Header() {
  const { user } = useAuth()
  const { toggle } = useSidebar()

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?"

  return (
    <TooltipProvider delayDuration={0}>
      <header className="flex h-14 items-center justify-between border-b bg-card px-4 shrink-0 gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={toggle}>
                <Menu className="h-4 w-4" />
                <span className="sr-only">Toggle sidebar</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle sidebar</TooltipContent>
          </Tooltip>

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="Search..."
              className="pl-9 h-8 text-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button asChild size="sm" className="h-8 px-3 text-sm">
            <Link href="/dashboard/composer">
              Create a post
            </Link>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Bell className="h-4 w-4" />
                <span className="sr-only">Notifications</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Notifications</TooltipContent>
          </Tooltip>

          <ThemeToggle />

          <Tooltip>
            <TooltipTrigger asChild>
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center cursor-pointer ml-1">
                {user?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-bold text-primary-foreground">{initials}</span>
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent>{user?.name ?? "Profile"}</TooltipContent>
          </Tooltip>
        </div>
      </header>
    </TooltipProvider>
  )
}
