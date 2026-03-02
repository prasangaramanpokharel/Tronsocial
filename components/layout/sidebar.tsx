"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Calendar,
  BarChart3,
  MessageSquare,
  PenSquare,
  Users,
  Megaphone,
  Radio,
  Settings,
  Bell,
  HelpCircle,
  LogOut,
  ChevronRight,
  Inbox,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { useAccounts } from "@/contexts/AccountsContext"
import { useSidebar } from "@/contexts/SidebarContext"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const navGroups = [
  {
    label: "Overview",
    items: [
      { name: "Home", href: "/dashboard", icon: LayoutDashboard },
      { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Content",
    items: [
      { name: "Create", href: "/dashboard/composer", icon: PenSquare },
      { name: "Schedule", href: "/dashboard/schedule", icon: Calendar },
      { name: "Inbox", href: "/dashboard/inbox", icon: MessageSquare },
      { name: "DMs", href: "/dashboard/inbox/dm", icon: Inbox },
    ],
  },
  {
    label: "Growth",
    items: [
      { name: "Accounts", href: "/dashboard/accounts", icon: Users },
      { name: "Ads", href: "/dashboard/ads", icon: Megaphone },
      { name: "Listening", href: "/dashboard/listening", icon: Radio },
    ],
  },
]

function NavItem({
  name,
  href,
  icon: Icon,
  isActive,
  expanded,
}: {
  name: string
  href: string
  icon: React.ElementType
  isActive: boolean
  expanded: boolean
}) {
  const link = (
    <Link
      href={href}
      className={cn(
        "group relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-all duration-150",
        isActive
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {expanded && (
        <>
          <span className="font-medium truncate flex-1">{name}</span>
          {isActive && <ChevronRight className="h-3 w-3 opacity-60 shrink-0" />}
        </>
      )}
    </Link>
  )

  if (expanded) return link

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {name}
      </TooltipContent>
    </Tooltip>
  )
}

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const { accounts } = useAccounts()
  const { expanded } = useSidebar()

  const handleLogout = async () => {
    await logout()
    router.push("/login")
  }

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?"

  const profileAvatar =
    user?.avatarUrl ||
    accounts.find((a) => a.avatarUrl)?.avatarUrl ||
    null

  const bottomButton = (icon: React.ElementType, label: string, onClick?: () => void) => {
    const Icon = icon
    const btn = (
      <button
        onClick={onClick}
        className="flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-all duration-150"
      >
        <Icon className="h-4 w-4 shrink-0" />
        {expanded && <span className="font-medium truncate">{label}</span>}
      </button>
    )

    if (expanded) return btn

    return (
      <Tooltip>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          {label}
        </TooltipContent>
      </Tooltip>
    )
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          "flex h-full flex-col border-r bg-card py-4 transition-all duration-300 ease-in-out overflow-hidden shrink-0",
          expanded ? "w-56" : "w-[60px]"
        )}
      >
        <div
          className={cn(
            "flex items-center mb-6 px-3",
            expanded ? "gap-2.5" : "justify-center"
          )}
        >
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shrink-0 shadow-sm">
            <Image
              src="/images/logo/logo.png"
              alt="Vibe Social"
              width={20}
              height={20}
              className="dark:invert"
              priority
            />
          </div>
          {expanded && (
            <div>
              <span className="text-sm font-bold tracking-tight">Vibe Social</span>
            </div>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-4 px-2 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              {expanded && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                  {group.label}
                </p>
              )}
              {!expanded && <div className="mb-1 border-t border-border/50 mx-1" />}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : item.href === "/dashboard/inbox"
                      ? pathname === "/dashboard/inbox"
                      : pathname?.startsWith(item.href)
                  return (
                    <NavItem
                      key={item.name}
                      name={item.name}
                      href={item.href}
                      icon={item.icon}
                      isActive={isActive}
                      expanded={expanded}
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex flex-col gap-0.5 px-2 pt-3 border-t border-border/50 mt-2">
          {expanded && (
            <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
              Support
            </p>
          )}
          {bottomButton(Settings, "Settings", () => router.push("/dashboard/settings"))}
          {bottomButton(Bell, "Notifications")}
          {bottomButton(HelpCircle, "Help")}
          {bottomButton(LogOut, "Log out", handleLogout)}

          <div
            className={cn(
              "flex h-10 items-center gap-2.5 px-3 rounded-lg mt-2 border border-border/50 bg-accent/30",
              expanded && "cursor-pointer hover:bg-accent transition-colors"
            )}
          >
            {profileAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profileAvatar}
                alt={user?.name ?? "Profile"}
                className="h-6 w-6 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center shrink-0">
                <span className="text-[10px] font-bold text-primary-foreground">{initials}</span>
              </div>
            )}
            {expanded && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate text-foreground">
                  {user?.name ?? "Profile"}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">{user?.email ?? ""}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
