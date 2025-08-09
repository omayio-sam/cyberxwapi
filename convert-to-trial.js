// Script to convert user account from Basic to proper Trial
import mongoose from 'mongoose';

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/whatsapp-api');

// Define schemas (simplified)
const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  plan: {
    name: { type: String, required: true },
    price: { type: Number, required: true },
    instances: { type: Number, required: true },
    duration: { type: Number, required: true },
    features: [{ type: String }]
  },
  status: { type: String, enum: ['trial', 'active', 'expired', 'cancelled', 'pending_payment', 'payment_failed'], default: 'trial' },
  startDate: { type: Date, default: Date.now },
  endDate: { type: Date },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  autoRenew: { type: Boolean, default: false },
}, {
  timestamps: true,
});

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isActive: { type: Boolean, default: true },
  lastLoginAt: { type: Date },
}, {
  timestamps: true,
});

const User = mongoose.model('User', userSchema);
const Subscription = mongoose.model('Subscription', subscriptionSchema);

async function convertToTrial() {
  try {
    // Find user by email
    const user = await User.findOne({ email: 'test@example.com' });
    if (!user) {
      console.log('❌ User not found');
      return;
    }

    console.log('👤 Found user:', user._id);

    // Delete any existing subscriptions for this user
    const deleteResult = await Subscription.deleteMany({ userId: user._id });
    console.log('🗑️ Deleted existing subscriptions:', deleteResult.deletedCount);

    // Create new 3-day trial subscription
    const trialPlan = {
      name: 'Trial',
      price: 0,
      instances: 1,
      duration: 3,
      features: ['WhatsApp API Integration', 'QR Code Authentication', '3-Day Trial']
    };

    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + (3 * 24 * 60 * 60 * 1000)); // 3 days

    const newSubscription = await Subscription.create({
      userId: user._id,
      plan: trialPlan,
      status: 'trial',
      startDate: startDate,
      endDate: endDate,
      autoRenew: false
    });

    console.log('✅ Created new trial subscription:', newSubscription._id);
    console.log('🏁 Trial starts:', startDate.toISOString());
    console.log('⏰ Trial expires:', endDate.toISOString());
    
    // Calculate remaining days
    const now = new Date();
    const diffTime = endDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    console.log('📅 Remaining days:', Math.max(0, diffDays));

    mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error);
    mongoose.disconnect();
  }
}

convertToTrial();