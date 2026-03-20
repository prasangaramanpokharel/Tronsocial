const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:postgres%40123@db.ybjanwemycpgjoclnwvg.supabase.co:5432/postgres'
});

async function checkCurrentUser() {
  try {
    const client = await pool.connect();
    
    // Check the user who has the Facebook account (recent connection)
    console.log('\n=== CURRENT USER (Facebook account) ===');
    const fbUser = await client.query(`
      SELECT sa.user_id, u.email, u.name
      FROM social_accounts sa
      JOIN users u ON sa.user_id = u.id
      WHERE sa.account_id = 'facebook_359887823884379'
    `);
    
    if (fbUser.rows.length > 0) {
      const currentUserId = fbUser.rows[0].user_id;
      const userEmail = fbUser.rows[0].email;
      const userName = fbUser.rows[0].name;
      
      console.log(`Current User: ${userName} (${userEmail})`);
      console.log(`User ID: ${currentUserId}`);
      
      // Check all accounts for this user
      console.log('\n=== ALL ACCOUNTS FOR CURRENT USER ===');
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
        console.log(`   Connected: ${account.connected_at}`);
        console.log('');
      });
    }
    
    // Check the user who has the Instagram account  
    console.log('\n=== INSTAGRAM ACCOUNT OWNER ===');
    const igUser = await client.query(`
      SELECT sa.user_id, u.email, u.name
      FROM social_accounts sa
      JOIN users u ON sa.user_id = u.id
      WHERE sa.account_id = 'instagram_17841469432641045'
    `);
    
    if (igUser.rows.length > 0) {
      console.log(`Instagram Owner: ${igUser.rows[0].name} (${igUser.rows[0].email})`);
      console.log(`User ID: ${igUser.rows[0].user_id}`);
    }
    
    client.release();
  } catch (error) {
    console.error('Database error:', error);
  } finally {
    await pool.end();
  }
}

checkCurrentUser();