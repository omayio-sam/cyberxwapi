// Migration script to update existing instances to use 5-digit alphanumeric instance IDs
import mongoose from 'mongoose';

// Connect to MongoDB
await mongoose.connect(process.env.DATABASE_URL || 'mongodb://localhost:27017/whatsapp-api');

const instanceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  instanceId: { type: String, required: true, unique: true },
  phoneNumber: { type: String },
  isConnected: { type: Boolean, default: false },
  sessionData: { type: mongoose.Schema.Types.Mixed },
  qrCode: { type: String },
  qrExpiry: { type: Date },
  status: { type: String, enum: ['active', 'inactive', 'expired'], default: 'inactive' },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
  webhookUrl: { type: String },
  webhookSecret: { type: String },
}, { timestamps: true });

const Instance = mongoose.model('Instance', instanceSchema);

// Generate a 5-digit alphanumeric instance ID
function generateInstanceId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '#';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function migrateInstances() {
  try {
    console.log('Starting instance migration...');
    
    // Find all instances that don't have the new format instanceId
    const instances = await Instance.find({
      $or: [
        { instanceId: { $regex: /^instance_/ } },  // Old format
        { instanceId: null },                       // Missing instanceId
        { instanceId: '' }                          // Empty instanceId
      ]
    });
    
    console.log(`Found ${instances.length} instances to migrate`);
    
    for (const instance of instances) {
      const newInstanceId = generateInstanceId();
      console.log(`Migrating instance ${instance._id} to ${newInstanceId}`);
      
      await Instance.findByIdAndUpdate(instance._id, {
        instanceId: newInstanceId
      });
    }
    
    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateInstances();