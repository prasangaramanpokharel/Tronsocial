const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:postgres%40123@db.ybjanwemycpgjoclnwvg.supabase.co:5432/postgres'
});

async function transferInstagramAccount() {
  try {
    const client = await pool.connect();
    
    const currentUserId = '4b25b1c1-1625-43eb-b82a-7a3f24b35e9e'; // Facebook user
    const instagramAccountId = 'instagram_17841469432641045';
    
    console.log('=== TRANSFERRING INSTAGRAM ACCOUNT ===');
    console.log(`From old user ID: 52f49d4d-ef81-413c-8daa-92c63161604f`);
    console.log(`To current user ID: ${currentUserId}`);
    console.log(`Instagram Account ID: ${instagramAccountId}`);
    
    // Update the Instagram account to belong to the current user
    const result = await client.query(`
      UPDATE social_accounts 
      SET user_id = $1, 
          last_synced_at = NOW()
      WHERE account_id = $2
      RETURNING id, account_id, platform, username, display_name, user_id
    `, [currentUserId, instagramAccountId]);
    
    if (result.rows.length > 0) {
      console.log('✅ Successfully transferred Instagram account!');
      console.log('Updated account:', result.rows[0]);
    } else {
      console.log('❌ No Instagram account found to transfer');
    }
    
    // Verify the transfer worked
    console.log('\n=== VERIFICATION: ALL ACCOUNTS FOR CURRENT USER ===');
    const userAccounts = await client.query(`
      SELECT account_id, platform, username, display_name, connection_status, connected_at
      FROM social_accounts
      WHERE user_id = $1
      ORDER BY connected_at DESC
    `, [currentUserId]);
    
    console.log(`Found ${userAccounts.rows.length} accounts for current user:`);
    userAccounts.rows.forEach((account, i) => {
      console.log(`${i + 1}. [${account.platform}] ${account.display_name} (@${account.username})`);
      console.log(`   Account ID: ${account.account_id}`);
      console.log(`   Status: ${account.connection_status}`);
      console.log('');
    });
    
    client.release();
  } catch (error) {
    console.error('Database error:', error);
  } finally {
    await pool.end();
  }
}

transferInstagramAccount();