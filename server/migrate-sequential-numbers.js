import mongoose from 'mongoose';

// Connect to MongoDB
mongoose.connect(process.env.DATABASE_URL || 'mongodb://localhost:27017/whatsapp-api')
  .then(async () => {
    console.log('Connected to MongoDB');
    
    // Define schema
    const instanceSchema = new mongoose.Schema({
      sequentialNumber: Number,
      instanceId: String,
      userId: String
    });
    
    const Instance = mongoose.model('Instance', instanceSchema);
    
    // Get all instances without sequential numbers
    const instancesWithoutNumbers = await Instance.find({ 
      $or: [
        { sequentialNumber: { $exists: false } },
        { sequentialNumber: null }
      ]
    }).sort({ createdAt: 1 });
    
    console.log(`Found ${instancesWithoutNumbers.length} instances without sequential numbers`);
    
    // Update each instance with sequential number
    for (let i = 0; i < instancesWithoutNumbers.length; i++) {
      const instance = instancesWithoutNumbers[i];
      const sequentialNumber = i + 1;
      
      await Instance.updateOne(
        { _id: instance._id },
        { $set: { sequentialNumber } }
      );
      
      console.log(`Updated instance ${instance.instanceId} with sequential number: ${sequentialNumber}`);
    }
    
    console.log('Migration completed successfully');
    process.exit(0);
  })
  .catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
  });