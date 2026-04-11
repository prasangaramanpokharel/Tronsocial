/**
 * One-time script to migrate plaintext tokens to encrypted tokens
 * Run ONCE after deploying code changes:
 * 
 * node -e "require('dotenv').config(); require('./db/scripts/encryptTokensMigration.ts').run()"
 */

import { query } from '@/lib/db'
import { encryptToken } from '@/lib/crypto'

interface AccountWithPlaintextTokens {
  id: string
  access_token: string | null
  refresh_token: string | null
}

export async function migrateTokensToEncrypted() {
  console.log('🔐 Starting token encryption migration...')
  
  try {
    // Get all accounts with plaintext tokens
    const accounts = await query<AccountWithPlaintextTokens>(
      `SELECT id, access_token, refresh_token 
       FROM social_accounts 
       WHERE access_token IS NOT NULL 
       AND access_token_encrypted IS NULL 
       LIMIT 100`
    )

    console.log(`Found ${accounts.length} accounts to encrypt`)

    let encrypted = 0
    let failed = 0

    for (const account of accounts) {
      try {
        const encryptedAccessToken = account.access_token 
          ? encryptToken(account.access_token)
          : null

        const encryptedRefreshToken = account.refresh_token
          ? encryptToken(account.refresh_token)
          : null

        await query(
          `UPDATE social_accounts 
           SET 
             access_token_encrypted = $1,
             refresh_token_encrypted = $2,
             token_encrypted_at = NOW()
           WHERE id = $3`,
          [encryptedAccessToken, encryptedRefreshToken, account.id]
        )

        encrypted++
        process.stdout.write(`\r✓ Encrypted ${encrypted}/${accounts.length}`)
      } catch (error) {
        console.error(`\n✗ Failed to encrypt account ${account.id}:`, error)
        failed++
      }
    }

    console.log(`\n\n✅ Migration complete: ${encrypted} encrypted, ${failed} failed`)

    // Check if all tokens are encrypted
    const remaining = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM social_accounts 
       WHERE access_token IS NOT NULL AND access_token_encrypted IS NULL`
    )

    if (parseInt(remaining[0]?.count || '0') > 0) {
      console.log(`⚠️ Still ${remaining[0]?.count} accounts to encrypt. Run again if needed.`)
      return false
    }

    console.log('\n🔐 All tokens encrypted successfully!')
    return true
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  }
}

// Run if called directly
if (require.main === module) {
  migrateTokensToEncrypted()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error)
      process.exit(1)
    })
}
