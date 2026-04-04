/**
 * OAuth token refresh utilities - consolidated from 4+ route handlers
 * Centralizes token refresh logic for YouTube, TikTok, and other providers
 */

import { OAUTH_ENDPOINTS } from "./endpoints"

interface TokenRefreshParams {
  clientId: string
  clientSecret: string
  refreshToken: string
  redirectUri?: string
}

interface TokenRefreshResponse {
  accessToken: string
  refreshToken?: string
  expiresIn: number
  tokenType: string
}

/**
 * Refresh Google/YouTube access token using refresh token
 */
export async function refreshGoogleToken(params: TokenRefreshParams): Promise<TokenRefreshResponse> {
  const { clientId, clientSecret, refreshToken } = params

  const response = await fetch(OAUTH_ENDPOINTS.google.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(`Token refresh failed: ${error.error_description || error.error}`)
  }

  const data = await response.json()
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresIn: data.expires_in,
    tokenType: data.token_type,
  }
}

/**
 * Refresh TikTok access token using refresh token
 */
export async function refreshTikTokToken(params: TokenRefreshParams): Promise<TokenRefreshResponse> {
  const { clientId, clientSecret, refreshToken } = params

  const response = await fetch(OAUTH_ENDPOINTS.tiktok.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(`TikTok token refresh failed: ${error.error_description || error.error}`)
  }

  const data = await response.json()
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresIn: data.expires_in,
    tokenType: data.token_type,
  }
}

/**
 * Exchange OAuth authorization code for access token
 */
export async function exchangeCodeForToken(
  provider: "google" | "tiktok",
  params: {
    code: string
    clientId: string
    clientSecret: string
    redirectUri: string
  }
): Promise<TokenRefreshResponse> {
  const { code, clientId, clientSecret, redirectUri } = params

  if (provider === "google") {
    const response = await fetch(OAUTH_ENDPOINTS.google.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }).toString(),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`Token exchange failed: ${error.error_description || error.error}`)
    }

    const data = await response.json()
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      tokenType: data.token_type,
    }
  }

  if (provider === "tiktok") {
    const response = await fetch(OAUTH_ENDPOINTS.tiktok.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`TikTok token exchange failed: ${error.error_description || error.error}`)
    }

    const data = await response.json()
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      tokenType: data.token_type,
    }
  }

  throw new Error(`Unknown OAuth provider: ${provider}`)
}
