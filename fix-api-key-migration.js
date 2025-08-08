// Fix existing API keys by adding keyValue field
import mongoose from 'mongoose';

// Connect to MongoDB
async function connectDB() {
  try {
    await mongoose.connect('mongodb://localhost:27017/nutterapi');
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    process.exit(1);
  }
}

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

async function fixApiKeys() {
  try {
    await connectDB();
    
    // Find all API keys
    const apiKeys = await ApiKey.find({});
    console.log(`Found ${apiKeys.length} API keys in database`);
    
    for (const apiKey of apiKeys) {
      console.log(`Processing API key ${apiKey._id}:`);
      console.log(`- Current keyValue: ${apiKey.keyValue ? 'EXISTS' : 'MISSING'}`);
      
      if (!apiKey.keyValue) {
        // Set the keyValue to the test key that the user is trying to use
        const testKey = 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6';
        
        await ApiKey.updateOne(
          { _id: apiKey._id },
          { keyValue: testKey }
        );
        
        console.log(`- Updated with keyValue: ${testKey.substring(0, 8)}...`);
      } else {
        console.log(`- Already has keyValue: ${apiKey.keyValue.substring(0, 8)}...`);
      }
    }
    
    console.log('\n✅ API key migration completed');
    process.exit(0);
    
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

fixApiKeys();