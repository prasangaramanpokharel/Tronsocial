import { NextRequest, NextResponse } from "next/server"
import { getTokenFromRequest, verifyToken } from "@/lib/auth"
import { query } from "@/lib/db"

const GRAPH_API_VERSION = process.env.GRAPH_API_VERSION || "v25.0"

interface InstagramAccount {
  id: string
  account_id: string
  access_token: string
  displayName: string
  platform: string
}

export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get all Instagram accounts for this user
    const accounts = await query<InstagramAccount>(
      `SELECT id, account_id, access_token, display_name as "displayName", platform
       FROM social_accounts 
       WHERE user_id = $1 AND platform = 'instagram'`,
      [payload.sub]
    )

    if (accounts.length === 0) {
      return NextResponse.json({
        error: "No Instagram accounts found",
        accounts: [],
      })
    }

    const diagnostics = []

    // Diagnose each account
    for (const account of accounts) {
      const accessToken = account.access_token
      const igUserId = account.account_id

      const accountDiag: Record<string, unknown> = {
        accountId: account.id,
        displayName: account.displayName,
        igUserId,
        checks: {},
      }

      // 1. Check if token is valid
      const tokenCheckRes = await fetch(
        `https://graph.instagram.com/${GRAPH_API_VERSION}/me?access_token=${accessToken}`
      )
      const tokenCheckData = (await tokenCheckRes.json()) as {
        id?: string
        error?: { message: string; code: number }
      }

      if (tokenCheckData.error) {
        accountDiag.checks = {
          token_valid: {
            status: "FAILED",
            message: `Token is invalid: ${tokenCheckData.error.message}`,
            code: tokenCheckData.error.code,
          },
        }
        diagnostics.push(accountDiag)
        continue
      }

      accountDiag.checks = {
        token_valid: { status: "OK", message: "Access token is valid" },
      }

      // 2. Check account type (business vs personal)
      const accountTypeRes = await fetch(
        `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}?fields=biography,followers_count,ig_metadata&access_token=${accessToken}`
      )
      const accountTypeData = (await accountTypeRes.json()) as {
        id?: string
        biography?: string
        followers_count?: number
        ig_metadata?: { ig_user: { account_type: string } }
        error?: { message: string }
      }

      if (accountTypeData.error) {
        ;(accountDiag.checks as Record<string, unknown>).account_type = {
          status: "FAILED",
          message: `Cannot determine account type: ${accountTypeData.error.message}`,
        }
      } else {
        const accountType = accountTypeData.ig_metadata?.ig_user?.account_type || "unknown"
        ;(accountDiag.checks as Record<string, unknown>).account_type = {
          status: accountType === "BUSINESS" ? "OK" : "WARNING",
          type: accountType,
          message:
            accountType === "BUSINESS"
              ? "Account is a Business Account (required for insights)"
              : `Account is ${accountType} (must be BUSINESS for insights)`,
          action:
            accountType !== "BUSINESS"
              ? "Convert your Instagram account to a Business Account in Instagram settings"
              : null,
        }
      }

      // 3. Check if insights are available
      const insightsRes = await fetch(
        `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}/insights?metric=profile_views&period=day&access_token=${accessToken}`
      )
      const insightsData = (await insightsRes.json()) as {
        data?: unknown[]
        error?: { message: string; code: number }
      }

      if (insightsData.error) {
        ;(accountDiag.checks as Record<string, unknown>).insights_access = {
          status: "FAILED",
          message: insightsData.error.message,
          code: insightsData.error.code,
          action:
            insightsData.error.code === 200
              ? "Permission denied - ensure your Instagram account is a Business Account"
              : insightsData.error.code === 100
                ? "Invalid parameter or endpoint not found"
                : "Unknown error - check your account permissions in Meta",
        }
      } else {
        ;(accountDiag.checks as Record<string, unknown>).insights_access = {
          status: "OK",
          message: "Insights endpoint is accessible",
        }
      }

      // 4. Check permissions on token
      const debugTokenRes = await fetch(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/debug_token?input_token=${accessToken}&access_token=${accessToken}`
      )
      const debugTokenData = (await debugTokenRes.json()) as {
        data?: {
          app_id?: string
          type?: string
          application?: string
          data_access_expires_at?: number
          expires_at?: number
          is_valid?: boolean
          scopes?: string[]
          user_id?: string
          error?: string
        }
        error?: { message: string }
      }

      if (debugTokenData.data) {
        ;(accountDiag.checks as Record<string, unknown>).token_details = {
          status: debugTokenData.data.is_valid ? "OK" : "FAILED",
          is_valid: debugTokenData.data.is_valid,
          expires_at: new Date(debugTokenData.data.expires_at ? debugTokenData.data.expires_at * 1000 : 0).toISOString(),
          data_access_expires_at: new Date(
            debugTokenData.data.data_access_expires_at ? debugTokenData.data.data_access_expires_at * 1000 : 0
          ).toISOString(),
          scopes: debugTokenData.data.scopes || [],
          has_insights_permission: (debugTokenData.data.scopes || []).some((s) => s.includes("insight")),
        }
      }

      diagnostics.push(accountDiag)
    }

    return NextResponse.json({
      success: true,
      message: "Instagram account diagnostic complete",
      diagnostics,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    )
  }
}
