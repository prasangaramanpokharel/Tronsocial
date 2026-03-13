"use client"

import Link from "next/link"
import NextImage from "next/image"
import { usePathname } from "next/navigation"
import { Bell, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/layout/ThemeToggle"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useAuth } from "@/contexts/authContext"
import { WhatsAppSupport } from "@/components/support/sticky"

const routeLabels: Record<string, string> = {
  dashboard: "Home",
  analytics: "Analytics",
  composer: "Create",
  schedule: "Schedule",
  inbox: "Inbox",
  dm: "DMs",
  accounts: "Accounts",
  ads: "Ads",
  listening: "Listening",
  settings: "Settings",
  billing: "Billing",
  tickets: "Help & Support",
  checkout: "Checkout",
}

function useBreadcrumbs() {
  const pathname = usePathname()
  const segments = pathname.replace(/^\/dashboard\/?/, "").split("/").filter(Boolean)
  return segments.map((seg, i) => ({
    label: routeLabels[seg] ?? seg.charAt(0).toUpperCase() + seg.slice(1),
    href: "/dashboard/" + segments.slice(0, i + 1).join("/"),
    isLast: i === segments.length - 1,
  }))
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, avatarVersion } = useAuth()
  const crumbs = useBreadcrumbs()
  const initials = user?.name
    ? user.name.split(" ").filter(Boolean).slice(0, 2).map((n) => n[0].toUpperCase()).join("")
    : "?"

  return (
    <div className="flex flex-1 flex-col h-screen overflow-hidden">
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur-sm px-4">
        <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground" />
        <Separator orientation="vertical" className="mr-1 h-4" />

        <Breadcrumb className="hidden sm:flex">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard" className="text-muted-foreground hover:text-foreground text-xs">
                SMMAssistant
              </BreadcrumbLink>
            </BreadcrumbItem>
            {crumbs.map((crumb) => (
              <span key={crumb.href} className="flex items-center gap-1.5">
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {crumb.isLast ? (
                    <BreadcrumbPage className="text-xs font-medium">{crumb.label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink href={crumb.href} className="text-muted-foreground hover:text-foreground text-xs">
                      {crumb.label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </span>
            ))}
          </BreadcrumbList>
        </Breadcrumb>

        <div className="ml-auto flex items-center gap-1">
          <Button asChild size="sm" className="h-8 px-3 text-xs gap-1.5 ml-1">
            <Link href="/dashboard/composer">
              <Plus className="h-3.5 w-3.5" />
              Create
            </Link>
          </Button>

          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" disabled>
                  <Bell className="h-4 w-4" />
                  <span className="sr-only">Notifications</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Notifications — coming soon</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <ThemeToggle />

          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                 <Link href="/dashboard/settings" className="cursor-pointer">
                   <div className="h-7 w-7 rounded-full bg-primary flex items-center justify-center ml-1 ring-2 ring-primary/20 hover:ring-primary/40 transition-all overflow-hidden">
                     {user?.avatarUrl ? (
                       <NextImage
                         src={`${user.avatarUrl}?v=${avatarVersion}`}
                         alt={user.name ?? "avatar"}
                         width={28}
                         height={28}
                         className="h-7 w-7 rounded-full object-cover"
                         unoptimized
                       />
                       ) : (
                         <span className="text-[10px] font-bold text-primary-foreground">{initials}</span>
                       )}
                   </div>
                 </Link>
              </TooltipTrigger>
              <TooltipContent>{user?.name ?? "Profile"}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto w-full">
          {children}
        </div>
      </main>
      <WhatsAppSupport />
    </div>
  )
}
