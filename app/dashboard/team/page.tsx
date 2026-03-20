"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Lock, Users } from "lucide-react"
import { usePlan } from "@/hooks/plan/plan"
import { UpgradeModal } from "@/components/billing/UpgradeModal"
import { useState } from "react"

export default function TeamPage() {
  const { plan, hasFeature, isLoading: planLoading } = usePlan()
  const [showUpgrade, setShowUpgrade] = useState(false)

  const canManageTeam = !planLoading && hasFeature("team:members")

  if (!canManageTeam) {
    return (
      <>
        <div className="p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Team Members</h1>
              <p className="text-muted-foreground mt-1">
                Invite and manage team members for collaborative social media management
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Lock className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Team Management - Team Feature</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Invite team members, assign roles, and collaborate on social media management. Available on Team plan.
              </p>
              <Button onClick={() => setShowUpgrade(true)}>
                Upgrade to Team
              </Button>
            </div>
          </div>
        </div>
        <UpgradeModal 
          open={showUpgrade} 
          onClose={() => setShowUpgrade(false)} 
          trigger="team:members"
        />
      </>
    )
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Team Members</h1>
            <p className="text-muted-foreground mt-1">
              Invite and manage team members for collaborative social media management
            </p>
          </div>
          <Button>
            Invite Member
          </Button>
        </div>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Team Members
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="h-12 w-12 text-muted-foreground mb-3" />
                <p className="text-sm font-medium mb-1">No team members yet</p>
                <p className="text-xs text-muted-foreground mb-4">
                  Invite team members to collaborate on your social media management
                </p>
                <Button variant="outline">
                  Send First Invite
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}