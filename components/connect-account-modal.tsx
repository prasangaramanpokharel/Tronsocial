"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Platform, ConnectionCredentials, ConnectionStatus } from "@/types/social"
import { CheckCircle2, XCircle, Loader2, AlertCircle } from "lucide-react"

interface ConnectAccountModalProps {
  isOpen: boolean
  onClose: () => void
  platform?: Platform
  onConnect: (credentials: ConnectionCredentials) => Promise<void>
}

const platformConfig = {
  facebook: {
    name: "Facebook",
    color: "bg-blue-500",
    fields: [
      { name: "appId", label: "App ID", placeholder: "Enter Facebook App ID", required: true },
      { name: "appSecret", label: "App Secret", placeholder: "Enter App Secret", required: true, type: "password" },
      { name: "accessToken", label: "Access Token (Optional)", placeholder: "Or paste access token", required: false, type: "password" },
    ],
    instructions: "Get your credentials from Facebook Developers Console",
    oauthUrl: "https://developers.facebook.com/apps",
  },
  instagram: {
    name: "Instagram",
    color: "bg-pink-500",
    fields: [
      { name: "appId", label: "App ID", placeholder: "Enter Instagram App ID", required: true },
      { name: "appSecret", label: "App Secret", placeholder: "Enter App Secret", required: true, type: "password" },
      { name: "accessToken", label: "Access Token (Optional)", placeholder: "Or paste access token", required: false, type: "password" },
    ],
    instructions: "Instagram uses Facebook Graph API. Create an app in Facebook Developers.",
    oauthUrl: "https://developers.facebook.com/apps",
  },
  tiktok: {
    name: "TikTok",
    color: "bg-black dark:bg-white",
    fields: [
      { name: "clientKey", label: "Client Key", placeholder: "Enter TikTok Client Key", required: true },
      { name: "clientSecret", label: "Client Secret", placeholder: "Enter Client Secret", required: true, type: "password" },
      { name: "accessToken", label: "Access Token (Optional)", placeholder: "Or paste access token", required: false, type: "password" },
    ],
    instructions: "Register your app at TikTok for Developers",
    oauthUrl: "https://developers.tiktok.com/",
  },
}

export function ConnectAccountModal({ isOpen, onClose, platform: initialPlatform, onConnect }: ConnectAccountModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>(initialPlatform || "facebook")
  const config = platformConfig[selectedPlatform]
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(null)
  const [isTestng, setIsTesting] = useState(false)
  const [testMessage, setTestMessage] = useState("")

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setConnectionStatus(null)
    setTestMessage("")
  }

  const handlePlatformChange = (platform: Platform) => {
    setSelectedPlatform(platform)
    setFormData({})
    setConnectionStatus(null)
    setTestMessage("")
  }

  const handleTestConnection = async () => {
    setIsTesting(true)
    setConnectionStatus("testing")
    setTestMessage("Testing connection...")

    try {
      // Simulate API test - replace with actual test
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Validation checks
      const hasRequiredFields = config.fields
        .filter(f => f.required)
        .every(f => formData[f.name]?.trim())

      if (!hasRequiredFields) {
        setConnectionStatus("error")
        setTestMessage("Please fill in all required fields")
        setIsTesting(false)
        return
      }

      // Mock API test - in production, call actual API
      const mockSuccess = Math.random() > 0.3 // 70% success rate for demo
      
      if (mockSuccess) {
        setConnectionStatus("connected")
        setTestMessage(`Successfully connected to ${config.name}! You can now add this account.`)
      } else {
        setConnectionStatus("error")
        setTestMessage("Connection failed. Please check your credentials and try again.")
      }
    } catch (error) {
      setConnectionStatus("error")
      setTestMessage("An error occurred while testing the connection.")
    } finally {
      setIsTesting(false)
    }
  }

  const handleConnect = async () => {
    if (connectionStatus !== "connected") {
      await handleTestConnection()
      return
    }

    const credentials: ConnectionCredentials = {
      platform: selectedPlatform,
      ...formData,
      redirectUri: `${window.location.origin}/api/auth/callback/${selectedPlatform}`,
    }

    await onConnect(credentials)
    onClose()
    setFormData({})
    setConnectionStatus(null)
    setTestMessage("")
  }

  const handleOAuthFlow = () => {
    const redirectUri = `${window.location.origin}/api/auth/callback/${selectedPlatform}`
    let oauthUrl = ""
    
    if (selectedPlatform === "facebook" || selectedPlatform === "instagram") {
      const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || formData.appId || ""
      if (!appId) {
        alert("Facebook App ID is not configured. Please set NEXT_PUBLIC_FACEBOOK_APP_ID in your .env.local file or enter it manually.")
        return
      }
      
      // Request permissions for Pages and Instagram
      const scope = "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,pages_manage_metadata,pages_read_user_content"
      oauthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&response_type=code`
    } else if (selectedPlatform === "tiktok") {
      const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY || formData.clientKey || ""
      if (!clientKey) {
        alert("TikTok Client Key is not configured. Please set NEXT_PUBLIC_TIKTOK_CLIENT_KEY in your .env.local file or enter it manually.")
        return
      }
      
      oauthUrl = `https://www.tiktok.com/auth/authorize/?client_key=${clientKey}&response_type=code&scope=user.info.basic,video.list&redirect_uri=${encodeURIComponent(redirectUri)}`
    }
    
    // Redirect to OAuth page instead of popup for better UX
    window.location.href = oauthUrl
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          {!initialPlatform && (
            <div className="space-y-2 mb-4">
              <Label>Select Platform</Label>
              <Select value={selectedPlatform} onValueChange={(value) => handlePlatformChange(value as Platform)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="facebook">Facebook</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="tiktok">TikTok</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          
          <div className="flex items-center gap-3 mb-2">
            <div className={`h-12 w-12 rounded-xl ${config.color} flex items-center justify-center`}>
              <span className="text-white text-lg font-bold uppercase">
                {selectedPlatform.slice(0, 2)}
              </span>
            </div>
            <div>
              <DialogTitle>Connect {config.name} Account</DialogTitle>
              <DialogDescription className="mt-1">
                {config.instructions}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Primary OAuth Button */}
          <div className="space-y-3">
            <Button 
              className="w-full h-12 text-base"
              onClick={handleOAuthFlow}
              size="lg"
            >
              <CheckCircle2 className="mr-2 h-5 w-5" />
              Connect with {config.name}
            </Button>
            
            <p className="text-xs text-center text-muted-foreground">
              Securely connect your {config.name} account using official OAuth
            </p>
          </div>

          {/* Advanced Manual Configuration (Collapsed) */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Advanced (Manual Configuration)
              </span>
            </div>
          </div>

          <details className="group">
            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground transition-colors list-none">
              <div className="flex items-center justify-center gap-2">
                <span>Configure manually with your own credentials</span>
                <svg className="h-4 w-4 transition-transform group-open:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </summary>
            
            <div className="mt-4 space-y-4">
              {config.fields.map((field: any) => (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor={field.name}>
                    {field.label}
                    {field.required && <span className="text-destructive ml-1">*</span>}
                  </Label>
                  <Input
                    id={field.name}
                    type={field.type || "text"}
                    placeholder={field.placeholder}
                    value={formData[field.name] || ""}
                    onChange={(e) => handleInputChange(field.name, e.target.value)}
                  />
                </div>
              ))}

              {/* Connection Status */}
              {connectionStatus && (
                <div className={`flex items-start gap-3 rounded-lg border p-4 ${
                  connectionStatus === "connected" 
                    ? "border-green-500 bg-green-500/10" 
                    : connectionStatus === "error"
                    ? "border-destructive bg-destructive/10"
                    : "border-blue-500 bg-blue-500/10"
                }`}>
                  {connectionStatus === "connected" && <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />}
                  {connectionStatus === "error" && <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />}
                  {connectionStatus === "testing" && <Loader2 className="h-5 w-5 text-blue-500 shrink-0 mt-0.5 animate-spin" />}
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {connectionStatus === "connected" && "Connection Successful"}
                      {connectionStatus === "error" && "Connection Failed"}
                      {connectionStatus === "testing" && "Testing Connection"}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">{testMessage}</p>
                  </div>
                </div>
              )}
              
              <Button 
                variant="outline" 
                className="w-full"
                onClick={handleConnect}
                disabled={isTestng}
              >
                {isTestng && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {connectionStatus === "connected" ? "Add Account" : "Test & Connect"}
              </Button>
            </div>
          </details>

          <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Need help setting up? Visit{" "}
              <a 
                href={config.oauthUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                {config.name} Developers
              </a>
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
