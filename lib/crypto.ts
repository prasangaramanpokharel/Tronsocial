import crypto from 'crypto'

/**
 * Token encryption/decryption utility
 * Uses AES-256-GCM for authenticated encryption
 * Prevents token exposure if database is compromised
 */

const algorithm = 'aes-256-gcm'
const saltLength = 16
const tagLength = 16
const ivLength = 16

/**
 * Get encryption key from environment
 * MUST be exactly 32 bytes (256 bits) for AES-256
 */
function getEncryptionKey(): Buffer {
  const keyHex = process.env.ENCRYPTION_KEY
  if (!keyHex) {
    throw new Error(
      'ENCRYPTION_KEY environment variable not set. Generate with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    )
  }

  const key = Buffer.from(keyHex, 'hex')
  if (key.length !== 32) {
    throw new Error(`ENCRYPTION_KEY must be 32 bytes (256 bits), got ${key.length}`)
  }
  return key
}

/**
 * Encrypt a token using AES-256-GCM
 * Returns: base64(iv:tag:ciphertext)
 * 
 * @param token - The plaintext token to encrypt
 * @returns Encrypted token in format: iv:tag:ciphertext
 */
export function encryptToken(token: string): string {
  try {
    const iv = crypto.randomBytes(ivLength)
    const key = getEncryptionKey()

    const cipher = crypto.createCipheriv(algorithm, key, iv)
    let encrypted = cipher.update(token, 'utf8', 'hex')
    encrypted += cipher.final('hex')

    const authTag = cipher.getAuthTag()

    // Format: base64(iv:authTag:ciphertext)
    const combined = `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`
    return Buffer.from(combined).toString('base64')
  } catch (error) {
    throw new Error(`Token encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Decrypt a token encrypted with encryptToken()
 * 
 * @param encryptedToken - Encrypted token from database
 * @returns Plaintext token
 */
export function decryptToken(encryptedToken: string): string {
  try {
    const combined = Buffer.from(encryptedToken, 'base64').toString('hex')
    const [ivHex, tagHex, ciphertextHex] = combined.split(':')

    if (!ivHex || !tagHex || !ciphertextHex) {
      throw new Error('Invalid encrypted token format')
    }

    const iv = Buffer.from(ivHex, 'hex')
    const authTag = Buffer.from(tagHex, 'hex')
    const key = getEncryptionKey()

    const decipher = crypto.createDecipheriv(algorithm, key, iv)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(ciphertextHex, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  } catch (error) {
    throw new Error(`Token decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Check if a token is encrypted (not plaintext)
 * Useful for migration from plaintext to encrypted tokens
 */
export function isEncrypted(token: string): boolean {
  try {
    // Try to decode as base64 and check format
    const combined = Buffer.from(token, 'base64').toString('hex')
    const parts = combined.split(':')
    return parts.length === 3 && parts[0].length === ivLength * 2 && parts[1].length === tagLength * 2
  } catch {
    return false
  }
}

/**
 * Rotate encryption key (for future key rotation strategy)
 * Can be used to re-encrypt all tokens with a new key
 */
export function rotateToken(encryptedToken: string, newKey: Buffer): string {
  const decrypted = decryptToken(encryptedToken)
  
  // Temporarily override key for re-encryption
  const originalKey = process.env.ENCRYPTION_KEY
  process.env.ENCRYPTION_KEY = newKey.toString('hex')
  
  try {
    const reencrypted = encryptToken(decrypted)
    return reencrypted
  } finally {
    // Restore original key
    process.env.ENCRYPTION_KEY = originalKey
  }
}
