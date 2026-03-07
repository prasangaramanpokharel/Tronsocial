"use client"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Plus } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { platformInfo } from "./types"
import type { Platform } from "@/types/social"
import type { SocialAccount } from "@/types/social"
import Link from "next/link"

interface AccountSelectorProps {
  accounts: SocialAccount[]
  selectedAccountId: string
  selectedAccount: SocialAccount | undefined
  onSelect: (id: string) => void
}

export function AccountSelector({ accounts, selectedAccountId, selectedAccount, onSelect }: AccountSelectorProps) {
  const hasConnectedAccounts = accounts.length > 0

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Publish to
      </Label>
      {!hasConnectedAccounts ? (
        <div className="rounded-lg border-2 border-dashed border-border p-5 text-center">
          <div className="flex justify-center gap-2 mb-3 opacity-40">
            {(["facebook", "instagram", "youtube", "tiktok"] as Platform[]).map((p) => (
              <PlatformIcon key={p} platform={p} size={22} />
            ))}
          </div>
          <p className="text-sm text-muted-foreground mb-3">No accounts connected yet</p>
          <Link href="/dashboard/accounts">
            <Button size="sm" variant="outline">
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Connect Account
            </Button>
          </Link>
        </div>
      ) : (
        <Select value={selectedAccountId} onValueChange={onSelect}>
          <SelectTrigger className="h-10 text-sm">
            <SelectValue placeholder="Select an account…">
              {selectedAccount ? (
                <div className="flex items-center gap-2">
                  <PlatformIcon platform={selectedAccount.platform} size={16} />
                  <span className="font-medium">{selectedAccount.displayName}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground text-xs capitalize">{selectedAccount.platform}</span>
                </div>
              ) : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(["facebook", "instagram", "tiktok", "youtube"] as Platform[]).map((platform) => {
              const group = accounts.filter((a) => a.platform === platform)
              if (group.length === 0) return null
              return (
                <div key={platform}>
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <PlatformIcon platform={platform} size={13} />
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {platformInfo[platform]?.name}
                    </span>
                  </div>
                  {group.map((acc) => (
                    <SelectItem key={acc.accountId} value={acc.accountId}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{acc.displayName}</span>
                        {acc.username && (
                          <span className="text-muted-foreground text-xs">@{acc.username}</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </div>
              )
            })}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}
