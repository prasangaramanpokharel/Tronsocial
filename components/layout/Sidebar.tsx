"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  BarChart3,
  PenSquare,
  Calendar,
  MessageSquare,
  Inbox,
  Users,
  UserPlus,
  Megaphone,
  Radio,
  Settings,
  HelpCircle,
  LogOut,
  Lock,
  CreditCard,
} from "lucide-react"
import { useAuth } from "@/contexts/authContext"
import { useAccounts } from "@/contexts/accountsContext"
import { usePlan } from "@/hooks/plan/plan"
import { NavUser } from "@/components/layout/NavUser"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const navGroups = [
  {
    label: "Overview",
    items: [
      { name: "Home", href: "/dashboard", icon: LayoutDashboard, comingSoon: false },
      { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3, comingSoon: false },
    ],
  },
  {
    label: "Content",
    items: [
      { name: "Create", href: "/dashboard/composer", icon: PenSquare, comingSoon: false },
      { name: "Schedule", href: "/dashboard/schedule", icon: Calendar, comingSoon: false },
      { name: "Inbox", href: "/dashboard/inbox", icon: MessageSquare, comingSoon: false },
      { name: "DMs", href: "/dashboard/inbox/dm", icon: Inbox, comingSoon: false },
    ],
  },
  {
    label: "Growth",
    items: [
      { name: "Accounts", href: "/dashboard/accounts", icon: Users, comingSoon: false },
      { name: "Team", href: "/dashboard/team", icon: UserPlus, comingSoon: false },
      { name: "Ads", href: "/dashboard/ads", icon: Megaphone, comingSoon: true },
      { name: "Listening", href: "/dashboard/listening", icon: Radio, comingSoon: true },
    ],
  },
]

const bottomItems = [
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Billing", href: "/dashboard/billing", icon: CreditCard },
  { name: "Help", href: "/dashboard/tickets", icon: HelpCircle },
]

const PLAN_COLORS: Record<string, string> = {
  Free: "bg-muted text-muted-foreground",
  Pro: "bg-blue-500/10 text-blue-600",
  Team: "bg-purple-500/10 text-purple-600",
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout, avatarVersion } = useAuth()
  const { accounts } = useAccounts()
  const { plan, usage, isLoading: planLoading } = usePlan()

  const rawAvatar =
    user?.avatarUrl ||
    accounts.find((a) => a.avatarUrl)?.avatarUrl ||
    "/images/default-avatar.svg"

  const profileAvatar = rawAvatar === "/images/default-avatar.svg" 
    ? rawAvatar 
    : rawAvatar.includes('?') 
      ? `${rawAvatar}&v=${avatarVersion}` 
      : `${rawAvatar}?v=${avatarVersion}`

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  const handleLogout = async () => {
    await logout()
    router.push("/login")
  }

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard"
    if (href === "/dashboard/inbox") return pathname === "/dashboard/inbox"
    return pathname.startsWith(href)
  }

  const planName = plan?.name ?? "Free"
  const planColorClass = PLAN_COLORS[planName] ?? PLAN_COLORS.Free
  const postLimit = plan?.postLimit ?? 5
  const postsUsed = usage?.postsThisMonth ?? 0
  const usagePct = postLimit > 0 ? Math.min(100, Math.round((postsUsed / postLimit) * 100)) : 0

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <Image
                  src="/images/logo/logo.png"
                  alt="SMMAssistant"
                  width={32}
                  height={32}
                  className="shrink-0"
                  priority
                />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">SMMAssistant</span>
                  <span className="truncate text-xs text-muted-foreground">Social Manager</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) =>
                  item.comingSoon ? (
                    <SidebarMenuItem key={item.name}>
                      <TooltipProvider delayDuration={0}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <SidebarMenuButton
                              asChild
                              tooltip={`${item.name} — Coming Soon`}
                              className="opacity-50 cursor-not-allowed"
                            >
                              <Link
                                href={item.href}
                                onClick={(e) => e.preventDefault()}
                                aria-disabled="true"
                              >
                                <item.icon />
                                <span>{item.name}</span>
                                <Lock className="ml-auto size-3 shrink-0" />
                              </Link>
                            </SidebarMenuButton>
                          </TooltipTrigger>
                          <TooltipContent side="right">Coming soon</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </SidebarMenuItem>
                  ) : (
                    <SidebarMenuItem key={item.name}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive(item.href)}
                        tooltip={item.name}
                      >
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <SidebarSeparator />

        <SidebarGroup>
          <SidebarGroupLabel>Support</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {bottomItems.map((item) => (
                <SidebarMenuItem key={item.name}>
                  <SidebarMenuButton asChild tooltip={item.name}>
                    <Link href={item.href}>
                      <item.icon />
                      <span>{item.name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Log out" onClick={handleLogout}>
                  <LogOut />
                  <span>Log out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!planLoading && (
          <div className="px-3 pb-2 group-data-[collapsible=icon]:hidden">
            <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Your plan</span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${planColorClass}`}>
                  {planName}
                </span>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                  <span>Posts this month</span>
                  <span>{postsUsed} / {postLimit === 999999 ? "∞" : postLimit}</span>
                </div>
                <div className="h-1.5 rounded-full bg-border overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      usagePct >= 90 ? "bg-destructive" : usagePct >= 70 ? "bg-orange-500" : "bg-primary"
                    }`}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
              </div>
              {planName === "Free" && (
                <Link
                  href="/dashboard/billing"
                  className="block text-center text-[10px] font-medium text-primary hover:underline"
                >
                  Upgrade to Pro
                </Link>
              )}
            </div>
          </div>
        )}
      </SidebarContent>

      <SidebarFooter>
        <NavUser
          user={{
            name: user?.name ?? "User",
            email: user?.email ?? "",
            avatar: profileAvatar ?? "/images/default-avatar.svg",
            initials,
            planName,
            planColorClass,
          }}
          onLogout={handleLogout}
        />
      </SidebarFooter>
    </Sidebar>
  )
}
