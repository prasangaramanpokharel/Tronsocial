const { v2: cloudinary } = require('cloudinary');

// Configure with your credentials
cloudinary.config({
  cloud_name: 'dn2ycbmrc',
  api_key: '944792395726754',
  api_secret: 'GS0sNLX0Rne1DEBZLDhHPj51EEs'
});

// Test the connection
async function testCloudinary() {
  try {
    console.log('Testing Cloudinary connection...');
    
    // Try to get account info
    const result = await cloudinary.api.ping();
    console.log('✅ Cloudinary connection successful:', result);
    
    // Try a simple upload test
    const uploadTest = await cloudinary.uploader.upload('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', {
      public_id: 'test_connection',
      resource_type: 'image'
    });
    console.log('✅ Test upload successful:', uploadTest.public_id);
    
    // Clean up test
    await cloudinary.uploader.destroy('test_connection');
    console.log('✅ Test cleanup successful');
    
  } catch (error) {
    console.error('❌ Cloudinary error:', error);
  }
}

testCloudinary();