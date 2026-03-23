"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/authContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PlatformIcon } from "@/components/icons/platform-icons"

export function LoginForm() {
  const router = useRouter()
  const { login } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      await login(email, password)
      router.push("/dashboard")
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid email or password")
    } finally {
      setLoading(false)
    }
  }

  const handleFacebookLogin = () => {
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    if (!appId) {
      setError("Facebook login is not configured. Add NEXT_PUBLIC_FACEBOOK_APP_ID to .env")
      return
    }
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/facebook/login`
    const scope = "pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_metadata,pages_read_user_content,pages_manage_engagement,read_insights,pages_messaging,business_management"
    const state = crypto.randomUUID()
    sessionStorage.setItem("fb_oauth_state", state)
    window.location.href = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code&state=${state}`
  }

  const handleTikTokLogin = () => {
    const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
    if (!clientKey) {
      setError("TikTok login is not configured. Add NEXT_PUBLIC_TIKTOK_CLIENT_KEY to .env")
      return
    }
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/tiktok/login`
    const scope = "user.info.basic,user.info.stats,video.list,video.publish,video.upload"
    const state = crypto.randomUUID()
    sessionStorage.setItem("tiktok_oauth_state", state)
    window.location.href = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&response_type=code&scope=${encodeURIComponent(scope)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`
  }

  const handleInstagramLogin = () => {
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    if (!appId) {
      setError("Instagram login is not configured. Add NEXT_PUBLIC_FACEBOOK_APP_ID to .env")
      return
    }
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/instagram/login`
    const scope = "pages_show_list,pages_read_engagement,pages_read_user_content,pages_manage_metadata,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights,instagram_manage_messages,instagram_manage_contents,instagram_business_basic,instagram_business_manage_comments,instagram_business_manage_insights,instagram_business_content_publish,instagram_business_manage_messages,business_management"
    const state = crypto.randomUUID()
    sessionStorage.setItem("ig_oauth_state", state)
    window.location.href = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code&state=${state}`
  }

  const handleYouTubeLogin = () => {
    const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
    if (!clientId) {
      setError("YouTube login is not configured. Add NEXT_PUBLIC_YOUTUBE_CLIENT_ID to .env")
      return
    }
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/youtube/login`
    const scope = [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/youtube",
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ].join(" ")
    const state = crypto.randomUUID()
    sessionStorage.setItem("yt_oauth_state", state)
    window.location.href =
      `https://accounts.google.com/o/oauth2/v2/auth` +
      `?client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent(scope)}` +
      `&access_type=offline` +
      `&prompt=consent` +
      `&state=${state}`
  }

  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" className="w-full h-11" onClick={handleFacebookLogin}>
        <PlatformIcon platform="facebook" size={20} className="mr-2 rounded" />
        Continue with Facebook
      </Button>

      <Button type="button" variant="outline" className="w-full h-11" onClick={handleTikTokLogin}>
        <PlatformIcon platform="tiktok" size={20} className="mr-2 rounded" />
        Continue with TikTok
      </Button>

      <Button type="button" variant="outline" className="w-full h-11" onClick={handleInstagramLogin}>
        <PlatformIcon platform="instagram" size={20} className="mr-2 rounded" />
        Continue with Instagram
      </Button>

      <Button type="button" variant="outline" className="w-full h-11" onClick={handleYouTubeLogin}>
        <PlatformIcon platform="youtube" size={20} className="mr-2 rounded" />
        Continue with YouTube
      </Button>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">or sign in with email</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground transition-colors underline-offset-2 hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </div>
  )
}
