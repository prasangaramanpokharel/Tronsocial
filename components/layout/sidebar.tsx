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
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { useSidebar } from "@/contexts/SidebarContext"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const mainNav = [
  { name: "Home", href: "/dashboard", icon: LayoutDashboard },
  { name: "Plan", href: "/dashboard/schedule", icon: Calendar },
  { name: "Create", href: "/dashboard/composer", icon: PenSquare },
  { name: "Inbox", href: "/dashboard/inbox", icon: MessageSquare },
  { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { name: "Ads", href: "/dashboard/ads", icon: Megaphone },
  { name: "Accounts", href: "/dashboard/accounts", icon: Users },
  { name: "Listening", href: "/dashboard/listening", icon: Radio },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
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
        "flex h-10 items-center gap-3 rounded-lg px-3 transition-colors w-full",
        isActive
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {expanded && (
        <span className="text-sm font-medium truncate">{name}</span>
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

  const bottomButton = (
    icon: React.ElementType,
    label: string,
    onClick?: () => void
  ) => {
    const Icon = icon
    const btn = (
      <button
        onClick={onClick}
        className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
      >
        <Icon className="h-5 w-5 shrink-0" />
        {expanded && <span className="text-sm font-medium truncate">{label}</span>}
      </button>
    )

    if (expanded) return btn

    return (
      <Tooltip>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>{label}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          "flex h-full flex-col border-r bg-card py-3 transition-all duration-300 ease-in-out overflow-hidden shrink-0",
          expanded ? "w-56" : "w-16"
        )}
      >
        <div className={cn("flex items-center mb-4 px-3", expanded ? "gap-2" : "justify-center")}>
          <Image
            src="/images/logo/logo.png"
            alt="Vibe Social"
            width={32}
            height={32}
            className="dark:invert shrink-0"
            priority
          />
          {expanded && (
            <span className="text-sm font-semibold truncate">Vibe Social</span>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-2">
          {mainNav.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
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
        </nav>

        <div className="flex flex-col gap-1 px-2 mt-auto">
          {bottomButton(Bell, "Notifications")}
          {bottomButton(HelpCircle, "Help")}
          {bottomButton(LogOut, "Log out", handleLogout)}

          <div className={cn("flex h-10 items-center gap-3 px-3 rounded-lg", expanded && "hover:bg-accent cursor-pointer")}>
            {user?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-7 w-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="h-7 w-7 rounded-full bg-primary flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary-foreground">{initials}</span>
              </div>
            )}
            {expanded && (
              <span className="text-sm font-medium truncate text-foreground">{user?.name ?? "Profile"}</span>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
