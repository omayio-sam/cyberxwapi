import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://admin:admin@whatsapp-cluster.38vq8k0.mongodb.net/nutterxxapi';

if (!MONGO_URI) {
  throw new Error('MONGO_URI must be set in environment variables');
}

let isConnected = false;

export const connectDB = async () => {
  if (isConnected) {
    return;
  }

  try {
    await mongoose.connect(MONGO_URI);
    isConnected = true;
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    throw error;
  }
};

export { mongoose };