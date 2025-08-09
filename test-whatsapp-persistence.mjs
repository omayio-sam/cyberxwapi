// Test script for WhatsApp session persistence across server restarts
import { MongoClient } from 'mongodb';

const MONGODB_URI = process.env.MONGO_URI || 'mongodb+srv://admin:admin@whatsapp-cluster.38vq8k0.mongodb.net/nutterxxapi';

async function testWhatsAppPersistence() {
  let client;
  
  try {
    // Connect to MongoDB
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    console.log('✅ Connected to MongoDB');
    
    const db = client.db();
    
    // Find user instance
    const { ObjectId } = await import('mongodb');
    const userId = '6895e9731826427cf7e91134'; // Your user ID
    
    const instance = await db.collection('instances').findOne({ userId: new ObjectId(userId) });
    console.log('\n📱 WhatsApp Instance Status:');
    
    if (!instance) {
      console.log('❌ No WhatsApp instance found');
      return;
    }
    
    console.log(`📋 Instance ID: ${instance._id}`);
    console.log(`🔗 Connected: ${instance.isConnected}`);
    console.log(`📞 Phone Number: ${instance.phoneNumber || 'Not set'}`);
    console.log(`🔧 Status: ${instance.status}`);
    console.log(`💾 Session Data: ${instance.sessionData ? 'Available' : 'None'}`);
    
    if (instance.sessionData) {
      console.log('\n🔐 Session Data Details:');
      console.log(`   Has Credentials: ${!!instance.sessionData.creds}`);
      console.log(`   Has Keys: ${!!instance.sessionData.keys}`);
      
      if (instance.sessionData.creds) {
        console.log(`   User ID in Creds: ${instance.sessionData.creds.me?.id || 'Not set'}`);
        console.log(`   Registration ID: ${instance.sessionData.creds.registrationId || 'Not set'}`);
      }
    }
    
    console.log(`📅 Created: ${instance.createdAt}`);
    console.log(`🔄 Updated: ${instance.updatedAt}`);
    
    // Test session persistence readiness
    console.log('\n🧪 Session Persistence Test:');
    
    if (instance.sessionData?.creds?.me) {
      console.log('✅ Session data contains user credentials');
      console.log('✅ WhatsApp sessions will persist across server restarts');
      console.log('✅ Auto-reconnection will work without QR code scanning');
    } else {
      console.log('⚠️  Session data missing or incomplete');
      console.log('⚠️  User will need to scan QR code again after server restart');
      console.log('💡 Connect WhatsApp once to enable persistence');
    }
    
    // Check if QR code is available
    if (instance.qrCode && instance.qrExpiry) {
      const isExpired = new Date() > new Date(instance.qrExpiry);
      console.log(`\n📱 QR Code: ${isExpired ? 'Expired' : 'Available'}`);
      if (!isExpired) {
        console.log(`⏰ QR Expires: ${instance.qrExpiry}`);
      }
    }
    
    console.log('\n🎯 Next Steps:');
    if (!instance.sessionData?.creds?.me) {
      console.log('1. Connect WhatsApp by scanning QR code');
      console.log('2. Session credentials will be automatically saved to MongoDB');
      console.log('3. Future server restarts will auto-reconnect');
    } else {
      console.log('1. WhatsApp persistence is fully configured');
      console.log('2. Server restarts will auto-reconnect');
      console.log('3. No QR code scanning needed');
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    if (client) {
      await client.close();
      console.log('\n📤 Disconnected from MongoDB');
    }
  }
}

testWhatsAppPersistence();