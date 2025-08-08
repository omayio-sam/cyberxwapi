// Migration script to add sequential numbers to existing instances
import { storage } from './server/storage.js';
import { connectDB } from './server/db.js';

async function migrateSequentialNumbers() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
    
    // Update the first API key found with the test keyValue
    const testKey = 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6';
    
    console.log('Searching for API key to update...');
    
    // Use storage to get all API keys
    const allApiKeys = await storage.getAllApiKeys();
    console.log(`Found ${allApiKeys.length} API keys`);
    
    if (allApiKeys.length > 0) {
      const firstKey = allApiKeys[0];
      console.log(`Updating API key ID: ${firstKey._id}`);
      console.log(`Current keyValue: ${firstKey.keyValue ? 'EXISTS' : 'NOT SET'}`);
      
      // Update the API key with the test key value
      const updated = await storage.updateApiKey(firstKey._id, { 
        keyValue: testKey 
      });
      
      if (updated) {
        console.log('✅ Successfully updated API key with keyValue');
        console.log(`Updated keyValue: ${updated.keyValue ? updated.keyValue.substring(0, 8) + '...' : 'NOT SET'}`);
      } else {
        console.log('❌ Failed to update API key');
      }
    } else {
      console.log('No API keys found to update');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrateSequentialNumbers();