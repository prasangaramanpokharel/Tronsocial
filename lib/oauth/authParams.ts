import { generateAppSecretProof } from "@/lib/auth"

/**
 * Builds authentication parameters for social platform API calls.
 * Combines access token with optional app secret proof for verification.
 *
 * @param accessToken - The OAuth access token
 * @param appSecret - Optional app secret for generating proof
 * @param extra - Optional additional query parameters
 * @returns Query parameter string for API calls
 */
export function buildAuthParams(
  accessToken: string,
  appSecret: string | undefined,
  extra = ""
): string {
  const proof = appSecret
    ? generateAppSecretProof(accessToken, appSecret)
    : ""

  return `access_token=${accessToken}${proof ? `&appsecret_proof=${proof}` : ""}${extra}`
}

/**
 * Generates app secret proof for secure API calls.
 * Only needed when app secret is available (e.g., Facebook, Instagram).
 *
 * @param accessToken - The OAuth access token
 * @param appSecret - The app secret
 * @returns HMAC-SHA256 proof string, or empty string if no secret
 */
export function getAppSecretProof(
  accessToken: string,
  appSecret: string | undefined
): string {
  if (!appSecret) return ""
  return generateAppSecretProof(accessToken, appSecret)
}
