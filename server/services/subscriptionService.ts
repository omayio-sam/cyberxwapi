import { Subscription, Payment, User, Instance } from '@shared/schema';
import { darajaService, DarajaService } from './daraja';

// Predefined subscription plans
export const SUBSCRIPTION_PLANS = {
  trial: {
    name: 'Trial',
    price: 0,
    instances: 1,
    duration: 3, // 3 days
    features: ['WhatsApp API Integration', 'QR Code Authentication', 'API Key Management', 'Limited Support']
  },
  basic: {
    name: 'Basic',
    price: 500,
    instances: 1,
    duration: 30, // 30 days
    features: ['WhatsApp API Integration', 'QR Code Authentication', 'API Key Management', 'Basic Support']
  },
  standard: {
    name: 'Standard',
    price: 1000,
    instances: 2,
    duration: 30, // 30 days
    features: ['Everything in Basic', '2 WhatsApp Instances', 'Priority Support', 'Advanced Analytics']
  },
  quarterly: {
    name: 'Quarterly',
    price: 1500,
    instances: 2,
    duration: 90, // 90 days (3 months)
    features: ['2 WhatsApp Instances', '3 Months Coverage', 'Priority Support', 'Cost Savings']
  },
  semiannual: {
    name: 'Semi-Annual',
    price: 3000,
    instances: 2,
    duration: 180, // 180 days (6 months)
    features: ['2 WhatsApp Instances', '6 Months Coverage', 'Priority Support', 'Best Value']
  },
  annual: {
    name: 'Annual',
    price: 6000,
    instances: 2,
    duration: 365, // 365 days (1 year)
    features: ['2 WhatsApp Instances', '1 Year Coverage', 'Priority Support', 'Maximum Savings']
  }
};

export class SubscriptionService {
  // Create a pending subscription (only activated after payment)
  async createPendingSubscription(userId: string, planName: string): Promise<any> {
    const plan = SUBSCRIPTION_PLANS[planName as keyof typeof SUBSCRIPTION_PLANS];
    if (!plan) {
      throw new Error('Invalid subscription plan');
    }

    const subscription = new Subscription({
      userId,
      plan,
      status: 'pending_payment', // Not active until payment confirmed
      startDate: null, // Will be set when payment confirms
      endDate: null, // Will be set when payment confirms
      autoRenew: false,
      paymentStatus: 'pending'
    });

    return await subscription.save();
  }

  // Activate subscription after successful payment
  async activateSubscription(subscriptionId: string): Promise<any> {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
      throw new Error('Subscription not found');
    }

    const plan = subscription.plan;
    const startDate = new Date(); // Service starts exactly when payment confirms
    const endDate = new Date(startDate.getTime() + (plan.duration * 24 * 60 * 60 * 1000));

    subscription.status = 'active';
    subscription.startDate = startDate;
    subscription.endDate = endDate;
    subscription.paymentStatus = 'paid';

    return await subscription.save();
  }

  // Initiate M-Pesa payment for subscription
  async initiatePayment(userId: string, planName: string, phoneNumber: string): Promise<any> {
    const plan = SUBSCRIPTION_PLANS[planName as keyof typeof SUBSCRIPTION_PLANS];
    if (!plan) {
      throw new Error('Invalid subscription plan');
    }

    // Validate phone number
    if (!DarajaService.validatePhoneNumber(phoneNumber)) {
      throw new Error('Invalid phone number format');
    }

    // Create pending subscription (not activated until payment confirms)
    const subscription = await this.createPendingSubscription(userId, planName);

    // Create payment record
    const payment = new Payment({
      userId,
      subscriptionId: subscription._id,
      amount: plan.price,
      currency: 'KES',
      paymentMethod: 'mpesa',
      phoneNumber,
      status: 'pending'
    });

    const savedPayment = await payment.save();

    try {
      // Initiate STK Push
      const stkResponse = await darajaService.initiateSTKPush(
        phoneNumber,
        plan.price,
        `SUB-${subscription._id}`,
        `Payment for ${plan.name} subscription`
      );

      // Update payment with transaction details
      savedPayment.transactionId = stkResponse.CheckoutRequestID;
      savedPayment.metadata = stkResponse;
      await savedPayment.save();

      return {
        success: true,
        checkoutRequestId: stkResponse.CheckoutRequestID,
        merchantRequestId: stkResponse.MerchantRequestID,
        subscription,
        payment: savedPayment
      };
    } catch (error: any) {
      // Mark payment as failed
      savedPayment.status = 'failed';
      savedPayment.failureReason = error.message;
      await savedPayment.save();

      throw error;
    }
  }

  // Process M-Pesa callback
  async processPaymentCallback(callbackData: any): Promise<void> {
    const { CheckoutRequestID, ResultCode, ResultDesc } = callbackData.Body.stkCallback;

    const payment = await Payment.findOne({ transactionId: CheckoutRequestID });
    if (!payment) {
      console.error('Payment not found for CheckoutRequestID:', CheckoutRequestID);
      return;
    }

    if (ResultCode === 0) {
      // Payment successful
      const callbackMetadata = callbackData.Body.stkCallback.CallbackMetadata;
      const items = callbackMetadata?.Item || [];
      
      let mpesaReceiptNumber = '';
      for (const item of items) {
        if (item.Name === 'MpesaReceiptNumber') {
          mpesaReceiptNumber = item.Value;
          break;
        }
      }

      payment.status = 'success';
      payment.mpesaReceiptNumber = mpesaReceiptNumber;
      payment.metadata = { ...payment.metadata, callback: callbackData };
      await payment.save();

      // Activate subscription with precise timing - ONLY NOW does service start
      const activatedSubscription = await this.activateSubscription(payment.subscriptionId);
      if (activatedSubscription) {
        console.log('✅ PAYMENT SUCCESS - Service countdown started');
        console.log('🏁 Service starts NOW:', activatedSubscription.startDate.toISOString());
        console.log('⏰ Service expires at:', activatedSubscription.endDate.toISOString());

        // Update user instances limit if needed
        await this.updateUserInstancesLimit(activatedSubscription.userId.toString(), activatedSubscription.plan.instances);
      }

      console.log('Payment successful for subscription:', activatedSubscription?._id);
    } else {
      // Payment failed
      payment.status = 'failed';
      payment.failureReason = ResultDesc;
      payment.metadata = { ...payment.metadata, callback: callbackData };
      await payment.save();

      // Mark subscription as failed (never activated)
      const subscription = await Subscription.findById(payment.subscriptionId);
      if (subscription) {
        subscription.status = 'payment_failed';
        await subscription.save();
      }

      console.log('Payment failed for subscription:', subscription?._id, 'Reason:', ResultDesc);
    }
  }

  // Check payment status
  async checkPaymentStatus(checkoutRequestId: string): Promise<any> {
    const payment = await Payment.findOne({ transactionId: checkoutRequestId });
    if (!payment) {
      throw new Error('Payment not found');
    }

    try {
      const statusResponse = await darajaService.querySTKPushStatus(checkoutRequestId);
      
      // Update payment metadata with status response
      payment.metadata = { ...payment.metadata, statusQuery: statusResponse };
      await payment.save();

      return {
        payment,
        mpesaStatus: statusResponse
      };
    } catch (error: any) {
      throw new Error('Failed to check payment status: ' + error.message);
    }
  }

  // Get user's current subscription (only active and trial subscriptions count)
  async getUserSubscription(userId: string): Promise<any> {
    const subscription = await Subscription.findOne({
      userId,
      status: { $in: ['trial', 'active'] } // Only return ACTIVE subscriptions, not pending_payment
    }).sort({ createdAt: -1 });

    if (!subscription) {
      return null;
    }

    // Check if subscription has expired
    if (subscription.endDate && subscription.endDate < new Date()) {
      subscription.status = 'expired';
      await subscription.save();
      return null;
    }

    return subscription;
  }

  // Update user instances limit based on subscription
  async updateUserInstancesLimit(userId: string, maxInstances: number): Promise<void> {
    // Get current instances count
    const currentInstancesCount = await Instance.countDocuments({ userId });
    
    // If user has more instances than allowed, mark excess as expired
    if (currentInstancesCount > maxInstances) {
      const excessInstances = await Instance.find({ userId })
        .sort({ createdAt: -1 })
        .skip(maxInstances);
      
      for (const instance of excessInstances) {
        instance.status = 'expired';
        await instance.save();
      }
    }
  }

  // Create a trial subscription for new users (activated immediately)
  async createTrialSubscription(userId: string): Promise<any> {
    // Check if user already has a trial or active subscription
    const existingSubscription = await this.getUserSubscription(userId);
    if (existingSubscription) {
      throw new Error('User already has an active subscription');
    }

    const trialPlan = SUBSCRIPTION_PLANS.trial;
    const startDate = new Date(); // Trial starts immediately upon registration
    const endDate = new Date(startDate.getTime() + (trialPlan.duration * 24 * 60 * 60 * 1000));

    const subscription = new Subscription({
      userId,
      plan: trialPlan,
      status: 'trial', // Trial is active immediately
      startDate,
      endDate,
      paymentStatus: 'free' // Trial is free
    });

    console.log('✅ TRIAL CREATED - 3-day countdown started');
    console.log('🏁 Trial starts NOW:', startDate.toISOString());
    console.log('⏰ Trial expires at:', endDate.toISOString());

    return await subscription.save();
  }

  // Clean up failed/pending subscriptions for user
  async cleanupFailedSubscriptions(userId: string): Promise<void> {
    await Subscription.deleteMany({
      userId,
      status: { $in: ['pending_payment', 'payment_failed'] }
    });
    console.log('🧹 Cleaned up pending/failed subscriptions for user:', userId);
  }

  // Convert existing subscription to trial (for fixing stuck accounts)
  async convertToTrial(userId: string): Promise<any> {
    // First clean up any failed/pending subscriptions
    await this.cleanupFailedSubscriptions(userId);

    // Delete any existing active subscriptions
    await Subscription.deleteMany({ userId });

    // Create fresh trial subscription
    return await this.createTrialSubscription(userId);
  }

  // Get subscription plans
  getAvailablePlans(): Partial<typeof SUBSCRIPTION_PLANS> {
    // Return all plans except the trial plan (trial is only for new users, not for upgrades)
    const { trial, ...availablePlans } = SUBSCRIPTION_PLANS;
    return availablePlans;
  }

  // Calculate remaining days for subscription
  getRemainingDays(subscription: any): number {
    if (!subscription?.endDate) return 0;
    
    const now = new Date();
    const endDate = new Date(subscription.endDate);
    const diffTime = endDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return Math.max(0, diffDays);
  }

  // Check if user can add more instances
  async canAddInstance(userId: string): Promise<{ canAdd: boolean; maxInstances: number; currentCount: number }> {
    const subscription = await this.getUserSubscription(userId);
    const currentCount = await Instance.countDocuments({ userId });
    
    if (!subscription) {
      // No active subscription, can't add instances
      return { canAdd: false, maxInstances: 0, currentCount };
    }

    const maxInstances = subscription?.plan?.instances || 0;
    const canAdd = currentCount < maxInstances;

    return { canAdd, maxInstances, currentCount };
  }
}

export const subscriptionService = new SubscriptionService();