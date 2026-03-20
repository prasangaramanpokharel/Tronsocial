const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:postgres%40123@db.ybjanwemycpgjoclnwvg.supabase.co:5432/postgres'
});

async function checkInstagramAccounts() {
  try {
    const client = await pool.connect();
    
    // Check all Instagram accounts
    console.log('\n=== ALL INSTAGRAM ACCOUNTS ===');
    const instagramAccounts = await client.query(`
      SELECT id, account_id, platform, username, display_name, 
             connection_status, connected_at, last_synced_at,
             user_id
      FROM social_accounts 
      WHERE platform = 'instagram'
      ORDER BY connected_at DESC
    `);
    
    console.log(`Found ${instagramAccounts.rows.length} Instagram accounts:`);
    instagramAccounts.rows.forEach((account, i) => {
      console.log(`${i + 1}. ${account.display_name} (@${account.username})`);
      console.log(`   Account ID: ${account.account_id}`);
      console.log(`   Status: ${account.connection_status}`);
      console.log(`   Connected: ${account.connected_at}`);
      console.log(`   User ID: ${account.user_id}`);
      console.log(`   Last Synced: ${account.last_synced_at}`);
      console.log('');
    });
    
    // Check all social accounts for the user (assuming recent user)
    console.log('\n=== ALL ACCOUNTS FOR RECENT USERS ===');
    const recentAccounts = await client.query(`
      SELECT sa.id, sa.account_id, sa.platform, sa.username, sa.display_name,
             sa.connection_status, sa.connected_at, sa.user_id,
             u.email as user_email
      FROM social_accounts sa
      JOIN users u ON sa.user_id = u.id
      WHERE sa.connected_at > NOW() - INTERVAL '1 day'
      ORDER BY sa.connected_at DESC
    `);
    
    console.log(`Found ${recentAccounts.rows.length} recent accounts:`);
    recentAccounts.rows.forEach((account, i) => {
      console.log(`${i + 1}. [${account.platform}] ${account.display_name} (@${account.username})`);
      console.log(`   Account ID: ${account.account_id}`);
      console.log(`   Status: ${account.connection_status}`);
      console.log(`   User: ${account.user_email}`);
      console.log(`   Connected: ${account.connected_at}`);
      console.log('');
    });
    
    client.release();
  } catch (error) {
    console.error('Database error:', error);
  } finally {
    await pool.end();
  }
}

checkInstagramAccounts();