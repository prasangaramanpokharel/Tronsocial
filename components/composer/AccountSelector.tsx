"use client"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Plus, Check, X } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { platformInfo } from "./types"
import type { Platform, SocialAccount } from "@/types/social"
import Link from "next/link"

interface AccountSelectorProps {
  accounts: SocialAccount[]
  selectedAccountIds: string[]
  onToggle: (id: string) => void
}

export function AccountSelector({ accounts, selectedAccountIds, onToggle }: AccountSelectorProps) {
  if (accounts.length === 0) {
    return (
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Publish to
        </Label>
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
      </div>
    )
  }

  const grouped = (["facebook", "instagram", "tiktok", "youtube"] as Platform[]).map((platform) => ({
    platform,
    accounts: accounts.filter((a) => a.platform === platform),
  })).filter((g) => g.accounts.length > 0)

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Publish to
        </Label>
        {selectedAccountIds.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {selectedAccountIds.length} selected
          </span>
        )}
      </div>
      <div className="space-y-2">
        {grouped.map(({ platform, accounts: group }) => (
          <div key={platform}>
            <div className="flex items-center gap-1.5 mb-1">
              <PlatformIcon platform={platform} size={13} />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {platformInfo[platform]?.name}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pl-1">
              {group.map((acc) => {
                const selected = selectedAccountIds.includes(acc.accountId)
                return (
                  <button
                    key={acc.accountId}
                    type="button"
                    onClick={() => onToggle(acc.accountId)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-all ${
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    }`}
                  >
                    {selected ? (
                      <Check className="h-3 w-3 shrink-0" />
                    ) : (
                      <div className="h-3 w-3 shrink-0 rounded-full border border-muted-foreground/40" />
                    )}
                    <span className="font-medium truncate max-w-[120px]">{acc.displayName}</span>
                    {selected && (
                      <X className="h-3 w-3 shrink-0 opacity-60" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      {selectedAccountIds.length > 1 && (
        <div className="flex flex-wrap gap-1 pt-1">
          {selectedAccountIds.map((id) => {
            const acc = accounts.find((a) => a.accountId === id)
            if (!acc) return null
            return (
              <Badge key={id} variant="secondary" className="flex items-center gap-1 pl-1.5 pr-1 h-5 text-xs">
                <PlatformIcon platform={acc.platform} size={10} />
                <span>{acc.displayName}</span>
                <button
                  type="button"
                  onClick={() => onToggle(id)}
                  className="ml-0.5 rounded-full hover:bg-muted"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )
          })}
        </div>
      )}
    </div>
  )
}
