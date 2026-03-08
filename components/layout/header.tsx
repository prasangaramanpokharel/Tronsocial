"use client"

import Link from "next/link"
import Image from "next/image"
import { Bell, Menu, Plus, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useAuth } from "@/contexts/AuthContext"
import { useSidebar } from "@/contexts/SidebarContext"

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
      <header className="flex h-14 items-center justify-between border-b bg-card/80 backdrop-blur-sm px-4 shrink-0 gap-4 sticky top-0 z-10">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={toggle}
              >
                <Menu className="h-4 w-4" />
                <span className="sr-only">Toggle sidebar</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle sidebar</TooltipContent>
          </Tooltip>

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="Search posts, accounts..."
              className="pl-8 h-8 text-sm bg-muted/50 border-0 focus-visible:ring-1 focus-visible:bg-background"
            />
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button asChild size="sm" className="h-8 px-3 text-xs gap-1.5">
            <Link href="/dashboard/composer">
              <Plus className="h-3.5 w-3.5" />
              Create
            </Link>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 relative text-muted-foreground hover:text-foreground">
                <Bell className="h-4 w-4" />
                <span className="sr-only">Notifications</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Notifications</TooltipContent>
          </Tooltip>

          <ThemeToggle />

          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/dashboard/settings">
                <div className="h-7 w-7 rounded-full bg-primary flex items-center justify-center cursor-pointer ml-1 ring-2 ring-primary/20 hover:ring-primary/40 transition-all">
                  {user?.avatarUrl ? (
                    <Image
                      src={user.avatarUrl}
                      alt={user.name}
                      width={28}
                      height={28}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-primary-foreground">{initials}</span>
                  )}
                </div>
              </Link>
            </TooltipTrigger>
            <TooltipContent>{user?.name ?? "Profile"}</TooltipContent>
          </Tooltip>
        </div>
      </header>
    </TooltipProvider>
  )
}
