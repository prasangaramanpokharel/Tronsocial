"use client"

import { useState, useEffect, useRef } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/contexts/authContext"
import { useAccounts } from "@/contexts/accountsContext"
import { usePlan } from "@/hooks/plan/plan"
import { Camera, PlugZap, Check, Crown, Users } from "lucide-react"
import Link from "next/link"
import { SecureImage } from "@/components/ui/secure-image"

const PLAN_COLORS: Record<string, string> = {
  Free: "bg-muted text-muted-foreground",
  Pro: "bg-blue-500/15 text-blue-600",
  Team: "bg-purple-500/15 text-purple-600",
}

const PLAN_ICONS: Record<string, React.ElementType> = {
  Free: PlugZap,
  Pro: Crown,
  Team: Users,
}

const PLANS = [
  {
    name: "Free",
    price: "NPR 0",
    desc: "Perfect to get started",
    features: ["5 posts/month", "1 account", "Basic analytics"],
  },
  {
    name: "Pro",
    price: "NPR 5,000",
    desc: "For serious creators",
    features: ["50 posts/month", "5 accounts", "Schedule posts", "Advanced analytics", "Media uploads"],
    highlight: true,
  },
  {
    name: "Team",
    price: "NPR 15,000",
    desc: "For growing teams",
    features: ["500 posts/month", "20 accounts", "All Pro features", "Team collaboration", "Priority support"],
  },
]

export default function SettingsPage() {
  const { user, refreshUser, avatarVersion } = useAuth()
  const { accounts } = useAccounts()
  const { plan, usage, expiresAt, isLoading: planLoading, refresh: refreshPlan } = usePlan()

  const [name, setName] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState("")

  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarMsg, setAvatarMsg] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState("")

  const [planIds, setPlanIds] = useState<Record<string, string>>({})

  useEffect(() => {
    if (user) setName(user.name)
  }, [user])

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/v1/plans")
        const plans = await r.json() as Array<{ id: string; name: string }>
        const map: Record<string, string> = {}
        for (const p of plans) map[p.name] = p.id
        setPlanIds(map)
      } catch {}
    })()
  }, [])

  const handleSaveProfile = async () => {
    setSavingProfile(true)
    setProfileMsg("")
    try {
      const res = await fetch("/api/v1/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name }),
      })
      if (res.ok) {
        await refreshUser()
        setProfileMsg("Profile saved.")
      } else {
        const data = await res.json()
        setProfileMsg(data.message || "Failed to save.")
      }
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setAvatarMsg("File must be under 2MB.")
      return
    }
    setAvatarUploading(true)
    setAvatarMsg("")
    try {
      const form = new FormData()
      form.append("avatar", file)
      const res = await fetch("/api/v1/auth/me/avatar", { method: "POST", body: form, credentials: "include" })
      if (res.ok) {
        await refreshUser()
        setAvatarMsg("Avatar updated.")
      } else {
        const data = await res.json().catch(() => ({}))
        setAvatarMsg(data.message || "Upload failed.")
      }
    } finally {
      setAvatarUploading(false)
    }
  }

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      setPasswordMsg("Passwords do not match.")
      return
    }
    if (newPassword.length < 8) {
      setPasswordMsg("New password must be at least 8 characters.")
      return
    }
    setSavingPassword(true)
    setPasswordMsg("")
    try {
      const res = await fetch("/api/v1/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (res.ok) {
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setPasswordMsg("Password changed successfully.")
      } else {
        setPasswordMsg(data.message || "Failed to change password.")
      }
    } finally {
      setSavingPassword(false)
    }
  }

  const connectedCount = accounts.filter((a) => a.connectionStatus === "connected").length
  const planName = plan?.name ?? "Free"
  const planColorClass = PLAN_COLORS[planName] ?? PLAN_COLORS.Free
  const PlanIcon = PLAN_ICONS[planName] ?? PlugZap
  const postLimit = plan?.postLimit ?? 5
  const scheduledLimit = plan?.scheduledLimit ?? 0
  const accountLimit = plan?.accountLimit ?? 1
  const postsUsed = usage?.postsThisMonth ?? 0
  const scheduledUsed = usage?.scheduledPosts ?? 0
  const usagePct = postLimit > 0 ? Math.min(100, Math.round((postsUsed / postLimit) * 100)) : 0

  // Calculate days left on subscription
  const daysLeft = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))) : null
  const isPaidPlan = planName !== "Free"

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Manage your account, billing, and preferences
        </p>
      </div>

      <div className="grid gap-6">

        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Update your personal information and photo</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative group">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden ring-2 ring-border">
                  {user?.avatarUrl ? (
                    <SecureImage 
                       src={user.avatarUrl.includes('?') ? `${user.avatarUrl}&v=${avatarVersion}` : `${user.avatarUrl}?v=${avatarVersion}`}
                      alt={user.name} 
                      width={64} 
                      height={64} 
                      className="h-16 w-16 object-cover rounded-full" 
                      fallback={
                        <span className="text-xl font-bold text-primary">{initials}</span>
                      }
                    />
                  ) : (
                    <span className="text-xl font-bold text-primary">{initials}</span>
                  )}
                </div>
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={avatarUploading}
                  className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                  title="Change avatar"
                >
                  <Camera className="size-5 text-white" />
                </button>
              </div>
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={avatarUploading}
                >
                  {avatarUploading ? "Uploading..." : "Change Photo"}
                </Button>
                <p className="text-xs text-muted-foreground mt-1">JPG, PNG or WebP — max 2MB</p>
                {avatarMsg && (
                  <p className={`text-xs mt-1 ${avatarMsg.includes("updated") ? "text-primary" : "text-destructive"}`}>
                    {avatarMsg}
                  </p>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={user?.email ?? ""} readOnly disabled />
            </div>

            {profileMsg && (
              <p className={`text-sm ${profileMsg.includes("saved") ? "text-primary" : "text-destructive"}`}>
                {profileMsg}
              </p>
            )}

            <Button onClick={handleSaveProfile} disabled={savingProfile || !name.trim()}>
              {savingProfile ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Subscription &amp; Billing</CardTitle>
                <CardDescription>Your current plan and usage</CardDescription>
              </div>
              <Badge className={`${planColorClass} border-0 gap-1`}>
                <PlanIcon className="size-3" />
                {planName}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {planLoading ? (
              <div className="space-y-2">
                <div className="h-4 rounded bg-muted animate-pulse w-1/2" />
                <div className="h-3 rounded bg-muted animate-pulse w-3/4" />
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                      <span className="font-medium text-foreground">Posts this month</span>
                      <span>{postsUsed} / {postLimit === 999999 ? "Unlimited" : postLimit}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          usagePct >= 90 ? "bg-destructive" : usagePct >= 70 ? "bg-orange-500" : "bg-primary"
                        }`}
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                    {usagePct >= 90 && (
                      <p className="text-xs text-destructive mt-1">
                        You&apos;re almost at your limit. Upgrade to keep posting.
                      </p>
                    )}
                  </div>

                  {scheduledLimit > 0 && (
                    <div>
                      <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                        <span className="font-medium text-foreground">Scheduled posts</span>
                        <span>{scheduledUsed} / {scheduledLimit === 999999 ? "Unlimited" : scheduledLimit}</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${scheduledLimit > 0 ? Math.min(100, Math.round((scheduledUsed / scheduledLimit) * 100)) : 0}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                      <span className="font-medium text-foreground">Connected accounts</span>
                      <span>{connectedCount} / {accountLimit === 999999 ? "Unlimited" : accountLimit}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${accountLimit > 0 ? Math.min(100, Math.round((connectedCount / accountLimit) * 100)) : 0}%` }}
                      />
                    </div>
                  </div>

                  {isPaidPlan && daysLeft !== null && (
                    <div>
                      <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                        <span className="font-medium text-foreground">Subscription expires</span>
                        <span className={`font-medium ${daysLeft <= 7 ? 'text-destructive' : daysLeft <= 14 ? 'text-orange-500' : 'text-foreground'}`}>
                          {daysLeft > 0 ? `${daysLeft} days left` : 'Expired'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            daysLeft <= 7 ? "bg-destructive" : daysLeft <= 14 ? "bg-orange-500" : "bg-primary"
                          }`}
                          style={{ width: `${Math.max(5, Math.min(100, (daysLeft / 30) * 100))}%` }}
                        />
                      </div>
                      {daysLeft <= 7 && daysLeft > 0 && (
                        <p className="text-xs text-destructive mt-1">
                          Your subscription expires soon. Renew to keep your features.
                        </p>
                      )}
                      {daysLeft === 0 && (
                        <p className="text-xs text-destructive mt-1">
                          Your subscription has expired. You&apos;ve been moved to the Free plan.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{planName} Plan</p>
                    <p className="text-xs text-muted-foreground">
                      {plan ? `NPR ${plan.price.toLocaleString()}/month` : "Free forever"}
                    </p>
                  </div>
                  {planName !== "Team" && (
                    <Button
                      size="sm"
                      variant={planName === "Free" ? "default" : "outline"}
                      asChild
                    >
                      <Link href={planName === "Free" ? (planIds["Pro"] ? `/dashboard/checkout/${planIds["Pro"]}` : "#") : (planIds["Team"] ? `/dashboard/checkout/${planIds["Team"]}` : "#")}>
                        <PlugZap className="size-3.5" />
                        {planName === "Free" ? "Upgrade" : "Change Plan"}
                      </Link>
                    </Button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {!planLoading && planName !== "Team" && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                <div className="flex-1">
                  <p className="font-semibold text-sm">
                    {planName === "Free" ? "Unlock all features with Pro" : "Need more? Upgrade to Team"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {planName === "Free"
                      ? "Schedule posts, upload media, and connect up to 5 accounts."
                      : "Collaborate with your team and scale to 500 posts/month."}
                  </p>
                </div>
                <Button size="sm" asChild>
                  <Link href={
                    planName === "Free"
                      ? (planIds["Pro"] ? `/dashboard/checkout/${planIds["Pro"]}` : "#")
                      : (planIds["Team"] ? `/dashboard/checkout/${planIds["Team"]}` : "#")
                  }>
                    <Crown className="size-3.5" />
                    {planName === "Free" ? "Try Pro — NPR 5,000/mo" : "Try Team — NPR 15,000/mo"}
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Available Plans</CardTitle>
            <CardDescription>Choose the plan that fits your needs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PLANS.map((p) => {
                const isCurrent = p.name === planName
                return (
                  <div
                    key={p.name}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isCurrent
                        ? "border-primary bg-primary/5"
                        : p.highlight
                        ? "border-primary/40 bg-primary/5"
                        : "border-border"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <p className="font-semibold text-sm">{p.name}</p>
                        {isCurrent && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-primary text-primary">
                            Current
                          </Badge>
                        )}
                      </div>
                      <p className="text-lg font-bold">{p.price}<span className="text-xs font-normal text-muted-foreground">/mo</span></p>
                      <p className="text-xs text-muted-foreground">{p.desc}</p>
                    </div>
                    <ul className="space-y-1">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Check className="size-3 text-primary shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              <Link href="/dashboard/billing" className="underline underline-offset-2 text-primary">
                View billing history
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your account password</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {passwordMsg && (
              <p className={`text-sm ${passwordMsg.includes("success") ? "text-primary" : "text-destructive"}`}>
                {passwordMsg}
              </p>
            )}

            <Button
              onClick={handleChangePassword}
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
            >
              {savingPassword ? "Changing..." : "Change Password"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account Summary</CardTitle>
            <CardDescription>Overview of your account</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm">Connected accounts</span>
              <span className="font-semibold">{connectedCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Account role</span>
              <span className="font-semibold capitalize">{user?.role ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Member since</span>
              <span className="font-semibold text-sm">
                {user ? new Date(user.createdAt ?? Date.now()).toLocaleDateString() : "—"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Danger Zone</CardTitle>
            <CardDescription>Irreversible and destructive actions</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              To delete your account, please contact{" "}
              <a href="mailto:support@smmassistant.io" className="underline underline-offset-2">
                support@smmassistant.io
              </a>
              .
            </p>
            <Button variant="destructive" disabled>
              Delete Account
            </Button>
          </CardContent>
        </Card>
      </div>
      </div>
    </div>
  )
}
