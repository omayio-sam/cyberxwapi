// Script to fix user account and convert to proper 3-day trial
import { MongoClient } from 'mongodb';

const MONGODB_URI = process.env.MONGO_URI || 'mongodb+srv://admin:admin@whatsapp-cluster.38vq8k0.mongodb.net/nutterxxapi';

async function fixUserAccount() {
  let client;
  
  try {
    // Connect to MongoDB
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    console.log('✅ Connected to MongoDB');
    
    const db = client.db();
    
    // Find user by ID from the logs
    const { ObjectId } = await import('mongodb');
    const user = await db.collection('users').findOne({ _id: new ObjectId('6895e9731826427cf7e91134') });
    if (!user) {
      console.log('❌ User not found');
      return;
    }
    
    console.log('👤 Found user:', user._id);
    
    // Delete all existing subscriptions for this user
    const deleteResult = await db.collection('subscriptions').deleteMany({ userId: user._id });
    console.log('🗑️ Deleted existing subscriptions:', deleteResult.deletedCount);
    
    // Create new 3-day trial subscription
    const now = new Date();
    const trialEnd = new Date(now.getTime() + (3 * 24 * 60 * 60 * 1000)); // 3 days from now
    
    const trialSubscription = {
      userId: user._id,
      plan: {
        name: 'Trial',
        price: 0,
        instances: 1,
        duration: 3,
        features: ['WhatsApp API Integration', 'QR Code Authentication', '3-Day Trial']
      },
      status: 'trial',
      startDate: now,
      endDate: trialEnd,
      autoRenew: false,
      createdAt: now,
      updatedAt: now
    };
    
    const result = await db.collection('subscriptions').insertOne(trialSubscription);
    console.log('✅ Created new trial subscription:', result.insertedId);
    console.log('🏁 Trial starts:', now.toISOString());
    console.log('⏰ Trial expires:', trialEnd.toISOString());
    
    // Calculate remaining days
    const diffTime = trialEnd.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    console.log('📅 Days remaining:', diffDays);
    
    // Also clean up any pending payments for this user
    const paymentsDeleted = await db.collection('payments').deleteMany({ 
      userId: user._id, 
      status: { $in: ['pending', 'failed'] }
    });
    console.log('🧹 Cleaned up pending payments:', paymentsDeleted.deletedCount);
    
    console.log('\n🎉 Account successfully converted to 3-day trial!');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    if (client) {
      await client.close();
      console.log('📤 Disconnected from MongoDB');
    }
  }
}

fixUserAccount();