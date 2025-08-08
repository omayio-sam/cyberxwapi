import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.DATABASE_URL);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    process.exit(1);
  }
};

// Define the API Key schema
const apiKeySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  keyHash: { type: String, required: true },
  keyPrefix: { type: String, required: true },
  keyValue: { type: String }, // This is what we're adding
  isActive: { type: Boolean, default: true },
  creditsUsed: { type: Number, default: 0 },
  creditsLimit: { type: Number, default: 1000 },
  lastUsedAt: { type: Date },
}, {
  timestamps: true,
});

const ApiKey = mongoose.model('ApiKey', apiKeySchema);

async function migrateApiKeys() {
  try {
    await connectDB();
    
    // Find all API keys that don't have keyValue field
    const apiKeysWithoutValue = await ApiKey.find({ keyValue: { $exists: false } });
    
    console.log(`Found ${apiKeysWithoutValue.length} API keys without keyValue field`);
    
    for (const apiKey of apiKeysWithoutValue) {
      // Generate a new key value for existing keys
      const newKeyValue = crypto.randomBytes(32).toString('hex');
      const newHash = await bcrypt.hash(newKeyValue, 12);
      
      // Update the API key with the new value and hash
      await ApiKey.updateOne(
        { _id: apiKey._id },
        { 
          keyValue: newKeyValue,
          keyHash: newHash
        }
      );
      
      console.log(`Updated API key for user ${apiKey.userId} with new keyValue`);
    }
    
    console.log('Migration completed successfully');
    process.exit(0);
    
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateApiKeys();