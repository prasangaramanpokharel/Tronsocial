"use client"

import Image from "next/image"
import Link from "next/link"
import { useState, useRef, useEffect } from "react"
import { Menu, X, LayoutDashboard, LogOut, ChevronDown } from "lucide-react"
import { useAuth } from "@/contexts/authContext"

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
]

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt={name}
        width={32}
        height={32}
        className="rounded-full object-cover ring-2 ring-black/10"
      />
    )
  }
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
  return (
    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center ring-2 ring-black/10 text-white text-xs font-bold select-none">
      {initials}
    </div>
  )
}

function UserMenu({
  user,
  logout,
}: {
  user: { name: string; email: string; avatarUrl?: string | null }
  logout: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full pl-1 pr-2.5 py-1 hover:bg-black/5 transition-colors"
      >
        <Avatar name={user.name} avatarUrl={user.avatarUrl} />
        <span className="text-sm text-gray-700 font-medium hidden lg:block max-w-[120px] truncate">
          {user.name}
        </span>
        <ChevronDown
          size={14}
          className={`text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-gray-200 rounded-2xl shadow-xl shadow-black/10 py-1.5 z-50">
          <div className="px-3.5 py-2.5 border-b border-gray-100 mb-1">
            <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
            <p className="text-xs text-gray-400 truncate">{user.email}</p>
          </div>
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
          >
            <LayoutDashboard size={14} />
            Dashboard
          </Link>
          <button
            onClick={() => { logout(); setOpen(false) }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-500 hover:bg-red-50 transition-colors"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, isAuthenticated, isLoading, logout } = useAuth()

  return (
    <div className="fixed top-0 left-0 right-0 z-50 flex justify-center px-4 pt-4">
        <header className="w-full max-w-5xl bg-white/5 backdrop-blur-md rounded-full shadow-lg shadow-black/30 border border-white/10 px-3 pr-3 pl-4 h-14 flex items-center justify-between">

        <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
          <Image
            src="/images/logo/logo.png"
            alt="SMMAssistant"
            width={28}
            height={28}
            className="rounded-lg"
          />
          <span className="font-bold text-white text-sm tracking-tight">SMMAssistant</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm text-white/50 hover:text-white transition-colors font-medium"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {isLoading ? (
            <div className="w-8 h-8 rounded-full bg-white/10 animate-pulse" />
          ) : isAuthenticated && user ? (
            <UserMenu user={user} logout={logout} />
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm text-white/50 hover:text-white font-medium transition-colors px-3 py-1.5"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="text-sm font-semibold bg-white text-gray-900 px-4 py-2 rounded-full hover:bg-gray-100 transition-colors"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          className="md:hidden p-2 text-white/50 hover:text-white"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {mobileOpen && (
        <div className="absolute top-[4.5rem] left-4 right-4 bg-[#111118]/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/10 px-4 py-4 flex flex-col gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm text-white/60 font-medium py-2 hover:text-white transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="border-t border-white/8 mt-2 pt-3">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-3 pb-3">
                  <Avatar name={user.name} avatarUrl={user.avatarUrl} />
                  <div>
                    <p className="text-sm font-semibold text-white">{user.name}</p>
                    <p className="text-xs text-white/40">{user.email}</p>
                  </div>
                </div>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-sm text-white/60 py-2 hover:text-white transition-colors"
                  onClick={() => setMobileOpen(false)}
                >
                  <LayoutDashboard size={14} />
                  Dashboard
                </Link>
                <button
                  onClick={() => { logout(); setMobileOpen(false) }}
                  className="flex items-center gap-2 text-sm text-red-400 py-2 w-full"
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="block text-sm text-white/60 py-2 hover:text-white transition-colors"
                  onClick={() => setMobileOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="block mt-1 text-sm font-semibold bg-white text-gray-900 px-4 py-2.5 rounded-full text-center hover:bg-gray-100 transition-colors"
                  onClick={() => setMobileOpen(false)}
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
