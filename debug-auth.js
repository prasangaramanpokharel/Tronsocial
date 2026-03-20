const fetch = require('node-fetch');

async function testAuth() {
  try {
    // Test the auth endpoint to see current user
    const response = await fetch('https://ctywuwcnxf.localto.net/api/v1/auth/me', {
      method: 'GET',
      headers: {
        'Cookie': 'next-auth.session-token=your-session-token', // We'll need the actual session
      }
    });
    
    console.log('Auth response status:', response.status);
    const data = await response.json();
    console.log('Current user:', JSON.stringify(data, null, 2));
    
  } catch (error) {
    console.error('Error testing auth:', error);
  }
}

testAuth();