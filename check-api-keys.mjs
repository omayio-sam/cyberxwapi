
// Check current API keys in database
import { connectDB } from './server/db.js';
import { ApiKey } from './shared/schema.js';

await connectDB();
const apiKeys = await ApiKey.find({});
console.log('Current API keys in database:');
apiKeys.forEach(key => {
  console.log({
    id: key._id,
    userId: key.userId,
    keyPrefix: key.keyPrefix,
    keyValue: key.keyValue ? key.keyValue.substring(0, 8) + '...' : 'NOT SET',
    hasKeyValue: !!key.keyValue
  });
});
process.exit(0);

