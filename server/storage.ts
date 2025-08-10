import mongoose from 'mongoose';
import { 
  User, ApiKey, Instance, MessageHistory, Subscription, Payment, FreeTrialUsage, UserSettings,
  type UserType, type ApiKeyType, type InstanceType, type MessageHistoryType, type SubscriptionType, type PaymentType, type FreeTrialUsageType, type UserSettingsType
} from "@shared/schema";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<UserType | undefined>;
  getUserByEmail(email: string): Promise<UserType | undefined>;
  createUser(userData: { email: string; password: string; role?: 'user' | 'admin' }): Promise<UserType>;
  updateUser(id: string, updates: Partial<UserType>): Promise<UserType | undefined>;

  // API Key methods
  getApiKeyByHash(keyHash: string): Promise<(ApiKeyType & { user: UserType }) | undefined>;
  getApiKeysByUserId(userId: string): Promise<ApiKeyType[]>;
  getActiveApiKeyByUserId(userId: string): Promise<ApiKeyType | undefined>;
  getApiKeyById(id: string): Promise<ApiKeyType | undefined>;
  createApiKey(apiKeyData: { userId: string; keyHash: string; keyPrefix: string }): Promise<ApiKeyType>;
  getOrCreatePermanentApiKey(userId: string): Promise<{ apiKey: ApiKeyType; key: string; isNew: boolean }>;
  updateApiKey(id: string, updates: Partial<ApiKeyType>): Promise<ApiKeyType | undefined>;
  incrementApiKeyUsage(id: string): Promise<void>;

  // Instance methods
  getInstanceByUserId(userId: string): Promise<InstanceType | undefined>;
  getInstancesByUserId(userId: string): Promise<InstanceType[]>;
  getInstanceCountByUserId(userId: string): Promise<number>;
  getInstanceById(instanceId: string): Promise<InstanceType | undefined>;
  createInstance(instanceData: { userId: string; instanceId: string }): Promise<InstanceType>;
  updateInstance(instanceId: string, updates: Partial<InstanceType>): Promise<InstanceType | undefined>;
  deleteInstance(instanceId: string): Promise<void>;
  getAllConnectedInstances(): Promise<InstanceType[]>;
  
  // Subscription methods
  getSubscriptionByUserId(userId: string): Promise<SubscriptionType | undefined>;
  createSubscription(subscriptionData: Partial<SubscriptionType>): Promise<SubscriptionType>;
  updateSubscription(subscriptionId: string, updates: Partial<SubscriptionType>): Promise<SubscriptionType | undefined>;
  
  // Payment methods
  createPayment(paymentData: Partial<PaymentType>): Promise<PaymentType>;
  getPaymentById(paymentId: string): Promise<PaymentType | undefined>;
  getPaymentByTransactionId(transactionId: string): Promise<PaymentType | undefined>;
  updatePayment(paymentId: string, updates: Partial<PaymentType>): Promise<PaymentType | undefined>;
  
  // Free trial methods
  checkFreeTrialUsed(phoneNumber: string): Promise<boolean>;
  recordFreeTrialUsage(phoneNumber: string, userId: string): Promise<FreeTrialUsageType>;

  // User settings methods
  getUserSettings(userId: string): Promise<UserSettingsType | undefined>;
  createUserSettings(userId: string, settings: Partial<UserSettingsType>): Promise<UserSettingsType>;
  updateUserSettings(userId: string, updates: Partial<UserSettingsType>): Promise<UserSettingsType | undefined>;

  // Message history methods
  createMessageHistory(messageData: {
    userId: string;
    instanceId: string;
    apiKeyId?: string;
    recipient: string;
    message: string;
    status: string;
    messageType?: string;
    isBulk?: boolean;
  }): Promise<MessageHistoryType>;
  getMessageHistoryByUserId(userId: string, limit?: number): Promise<MessageHistoryType[]>;
  getMessageHistoryByInstanceId(instanceId: string, limit?: number): Promise<MessageHistoryType[]>;
  getSystemRecipients(userId: string): Promise<Array<{ phoneNumber: string; messageCount: number; lastMessageDate: string }>>;
  updateMessageStatus(id: string, status: string, messageId?: string, errorMessage?: string): Promise<void>;
}

const convertObjectId = (obj: any) => {
  if (obj && obj._id) {
    return {
      ...obj,
      _id: obj._id.toString(),
      userId: obj.userId?.toString(),
      instanceId: obj.instanceId?.toString(),
      apiKeyId: obj.apiKeyId?.toString(),
      subscriptionId: obj.subscriptionId?.toString(),
      paymentId: obj.paymentId?.toString(),
    };
  }
  return obj;
};

export class SaaSStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<UserType | undefined> {
    try {
      const user = await User.findById(id);
      if (!user) return undefined;
      return convertObjectId(user.toObject());
    } catch (error) {
      console.error('Error fetching user:', error);
      return undefined;
    }
  }

  async getUserByEmail(email: string): Promise<UserType | undefined> {
    try {
      const user = await User.findOne({ email });
      if (!user) return undefined;
      return convertObjectId(user.toObject());
    } catch (error) {
      console.error('Error fetching user by email:', error);
      return undefined;
    }
  }

  async createUser(userData: { email: string; password: string; role?: 'user' | 'admin' }): Promise<UserType> {
    try {
      const user = await User.create({
        ...userData,
        role: userData.role || 'user'
      });
      return convertObjectId(user.toObject());
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  async updateUser(id: string, updates: Partial<UserType>): Promise<UserType | undefined> {
    try {
      const user = await User.findByIdAndUpdate(id, updates, { new: true });
      if (!user) return undefined;
      return convertObjectId(user.toObject());
    } catch (error) {
      console.error('Error updating user:', error);
      return undefined;
    }
  }

  // API Key methods
  async getApiKeyByHash(keyHash: string): Promise<(ApiKeyType & { user: UserType }) | undefined> {
    try {
      const apiKey = await ApiKey.findOne({ keyHash }).populate('userId');
      if (!apiKey) return undefined;
      const apiKeyObj = apiKey.toObject();
      return {
        ...convertObjectId(apiKeyObj),
        user: convertObjectId(apiKeyObj.userId)
      };
    } catch (error) {
      console.error('Error fetching API key:', error);
      return undefined;
    }
  }

  async getApiKeysByUserId(userId: string): Promise<ApiKeyType[]> {
    try {
      const apiKeys = await ApiKey.find({ userId });
      return apiKeys.map(key => convertObjectId(key.toObject()));
    } catch (error) {
      console.error('Error fetching API keys:', error);
      return [];
    }
  }

  async getAllApiKeys(): Promise<ApiKeyType[]> {
    try {
      const results = await ApiKey.find({ isActive: true });
      const apiKeysWithUsers = [];
      
      for (const apiKey of results) {
        const user = await User.findById(apiKey.userId);
        if (user) {
          apiKeysWithUsers.push(convertObjectId({
            ...apiKey.toObject(),
            user: convertObjectId(user.toObject()),
          }));
        }
      }
      
      return apiKeysWithUsers;
    } catch (error) {
      console.error('Error fetching all API keys:', error);
      return [];
    }
  }

  async getActiveApiKeyByUserId(userId: string): Promise<ApiKeyType | undefined> {
    try {
      const apiKey = await ApiKey.findOne({ userId, isActive: true });
      if (!apiKey) return undefined;
      return convertObjectId(apiKey.toObject());
    } catch (error) {
      console.error('Error fetching active API key by user ID:', error);
      return undefined;
    }
  }

  async getApiKeyById(id: string): Promise<ApiKeyType | undefined> {
    try {
      const apiKey = await ApiKey.findById(id);
      if (!apiKey) return undefined;
      return convertObjectId(apiKey.toObject());
    } catch (error) {
      console.error('Error fetching API key by ID:', error);
      return undefined;
    }
  }

  async createApiKey(apiKeyData: { userId: string; keyHash: string; keyPrefix: string; keyValue: string }): Promise<ApiKeyType> {
    try {
      const apiKey = await ApiKey.create(apiKeyData);
      return convertObjectId(apiKey.toObject());
    } catch (error) {
      console.error('Error creating API key:', error);
      throw error;
    }
  }

  // Get or create permanent API key for user - allows retrieving existing key anytime
  async getOrCreatePermanentApiKey(userId: string): Promise<{ apiKey: ApiKeyType; key: string; isNew: boolean }> {
    try {
      // Check if user already has an API key
      const existingKeys = await this.getApiKeysByUserId(userId);
      
      if (existingKeys.length > 0) {
        // User already has a permanent API key - return it so they can copy it
        const existingKey = existingKeys[0];
        
        return { 
          apiKey: existingKey, 
          key: existingKey.keyValue || '', // Return the stored key value with fallback
          isNew: false 
        };
      }

      // Create new permanent API key only if none exists
      const crypto = await import('crypto');
      const bcrypt = await import('bcryptjs');
      
      // Generate API key directly here
      const apiKeyValue = crypto.default.randomBytes(32).toString('hex');
      const prefix = `cyber-x_${crypto.default.randomBytes(4).toString('hex')}`;
      const key = apiKeyValue; // Simple hex string without prefix
      const hash = await bcrypt.default.hash(key, 12);
      const newApiKey = await this.createApiKey({
        userId,
        keyHash: hash,
        keyPrefix: prefix,
        keyValue: key, // Store the actual key for future retrieval
      });

      return { 
        apiKey: newApiKey, 
        key: key, 
        isNew: true 
      };
    } catch (error) {
      console.error('Error getting or creating permanent API key:', error);
      throw error;
    }
  }

  async updateApiKey(id: string, updates: Partial<ApiKeyType>): Promise<ApiKeyType | undefined> {
    try {
      const apiKey = await ApiKey.findByIdAndUpdate(id, updates, { new: true });
      if (!apiKey) return undefined;
      return convertObjectId(apiKey.toObject());
    } catch (error) {
      console.error('Error updating API key:', error);
      return undefined;
    }
  }

  async incrementApiKeyUsage(id: string): Promise<void> {
    try {
      await ApiKey.findByIdAndUpdate(id, { 
        $inc: { creditsUsed: 1 },
        $set: { lastUsedAt: new Date() }
      });
    } catch (error) {
      console.error('Error incrementing API key usage:', error);
    }
  }

  // Instance methods
  async getInstanceByUserId(userId: string): Promise<InstanceType | undefined> {
    try {
      const instance = await Instance.findOne({ userId, status: { $ne: 'expired' } });
      if (!instance) return undefined;
      return convertObjectId(instance.toObject());
    } catch (error) {
      console.error('Error fetching instance:', error);
      return undefined;
    }
  }

  async getInstanceCountByUserId(userId: string): Promise<number> {
    try {
      return await Instance.countDocuments({ userId, status: { $ne: 'expired' } });
    } catch (error) {
      console.error('Error counting instances:', error);
      return 0;
    }
  }

  async getInstancesByUserId(userId: string): Promise<InstanceType[]> {
    try {
      const instances = await Instance.find({ userId });
      return instances.map(instance => convertObjectId(instance.toObject()));
    } catch (error) {
      console.error('Error fetching instances:', error);
      return [];
    }
  }

  async getInstanceById(instanceId: string): Promise<InstanceType | undefined> {
    try {
      const instance = await Instance.findById(instanceId);
      if (!instance) return undefined;
      return convertObjectId(instance.toObject());
    } catch (error) {
      console.error('Error fetching instance by ID:', error);
      return undefined;
    }
  }

  async getInstanceByInstanceId(instanceId: string): Promise<InstanceType | undefined> {
    try {
      const instance = await Instance.findOne({ instanceId });
      if (!instance) return undefined;
      return convertObjectId(instance.toObject());
    } catch (error) {
      console.error('Error fetching instance by instanceId:', error);
      return undefined;
    }
  }

  async createInstance(instanceData: { userId: string; instanceId: string }): Promise<InstanceType> {
    try {
      // Get the next sequential number
      const lastInstance = await Instance.findOne({}, {}, { sort: { sequentialNumber: -1 } });
      const nextSequentialNumber = (lastInstance?.sequentialNumber || 0) + 1;
      
      const instance = await Instance.create({
        ...instanceData,
        sequentialNumber: nextSequentialNumber,
        status: 'inactive'
      });
      return convertObjectId(instance.toObject());
    } catch (error) {
      console.error('Error creating instance:', error);
      throw error;
    }
  }

  async updateInstance(instanceId: string, updates: Partial<InstanceType>): Promise<InstanceType | undefined> {
    try {
      const instance = await Instance.findByIdAndUpdate(instanceId, updates, { new: true });
      if (!instance) return undefined;
      return convertObjectId(instance.toObject());
    } catch (error) {
      console.error('Error updating instance:', error);
      return undefined;
    }
  }

  async updateInstanceByInstanceId(instanceId: string, updates: Partial<InstanceType>): Promise<InstanceType | undefined> {
    try {
      const instance = await Instance.findOneAndUpdate({ instanceId }, updates, { new: true });
      if (!instance) return undefined;
      return convertObjectId(instance.toObject());
    } catch (error) {
      console.error('Error updating instance by instanceId:', error);
      return undefined;
    }
  }

  async deleteInstance(instanceId: string): Promise<void> {
    try {
      await Instance.findByIdAndDelete(instanceId);
    } catch (error) {
      console.error('Error deleting instance:', error);
      throw error;
    }
  }

  async deleteInstanceByInstanceId(instanceId: string): Promise<void> {
    try {
      await Instance.findOneAndDelete({ instanceId });
    } catch (error) {
      console.error('Error deleting instance by instanceId:', error);
      throw error;
    }
  }

  async getAllConnectedInstances(): Promise<InstanceType[]> {
    try {
      return await Instance.find({ isConnected: true });
    } catch (error) {
      console.error('Error getting connected instances:', error);
      return [];
    }
  }

  // Subscription methods
  async getSubscriptionByUserId(userId: string): Promise<SubscriptionType | undefined> {
    try {
      const subscription = await Subscription.findOne({ 
        userId, 
        status: { $in: ['trial', 'active'] } 
      });
      if (!subscription) return undefined;
      return convertObjectId(subscription.toObject());
    } catch (error) {
      console.error('Error fetching subscription:', error);
      return undefined;
    }
  }

  async createSubscription(subscriptionData: Partial<SubscriptionType>): Promise<SubscriptionType> {
    try {
      const subscription = await Subscription.create(subscriptionData);
      return convertObjectId(subscription.toObject());
    } catch (error) {
      console.error('Error creating subscription:', error);
      throw error;
    }
  }

  async updateSubscription(subscriptionId: string, updates: Partial<SubscriptionType>): Promise<SubscriptionType | undefined> {
    try {
      const subscription = await Subscription.findByIdAndUpdate(subscriptionId, updates, { new: true });
      if (!subscription) return undefined;
      return convertObjectId(subscription.toObject());
    } catch (error) {
      console.error('Error updating subscription:', error);
      return undefined;
    }
  }

  // Payment methods
  async createPayment(paymentData: Partial<PaymentType>): Promise<PaymentType> {
    try {
      const payment = await Payment.create(paymentData);
      return convertObjectId(payment.toObject());
    } catch (error) {
      console.error('Error creating payment:', error);
      throw error;
    }
  }

  async getPaymentById(paymentId: string): Promise<PaymentType | undefined> {
    try {
      const payment = await Payment.findById(paymentId);
      if (!payment) return undefined;
      return convertObjectId(payment.toObject());
    } catch (error) {
      console.error('Error fetching payment:', error);
      return undefined;
    }
  }

  async getPaymentByTransactionId(transactionId: string): Promise<PaymentType | undefined> {
    try {
      const payment = await Payment.findOne({ transactionId });
      if (!payment) return undefined;
      return convertObjectId(payment.toObject());
    } catch (error) {
      console.error('Error fetching payment by transaction ID:', error);
      return undefined;
    }
  }
  
  async updatePayment(paymentId: string, updates: Partial<PaymentType>): Promise<PaymentType | undefined> {
    try {
      const payment = await Payment.findByIdAndUpdate(paymentId, updates, { new: true });
      if (!payment) return undefined;
      return convertObjectId(payment.toObject());
    } catch (error) {
      console.error('Error updating payment:', error);
      return undefined;
    }
  }
  
  // Free trial methods
  async checkFreeTrialUsed(phoneNumber: string): Promise<boolean> {
    try {
      const usage = await FreeTrialUsage.findOne({ phoneNumber });
      return !!usage;
    } catch (error) {
      console.error('Error checking free trial usage:', error);
      return false;
    }
  }
  
  async recordFreeTrialUsage(phoneNumber: string, userId: string): Promise<FreeTrialUsageType> {
    try {
      const usage = await FreeTrialUsage.create({ phoneNumber, userId });
      return convertObjectId(usage.toObject());
    } catch (error) {
      console.error('Error recording free trial usage:', error);
      throw error;
    }
  }

  // User settings methods
  async getUserSettings(userId: string): Promise<UserSettingsType | undefined> {
    try {
      const settings = await UserSettings.findOne({ userId });
      if (!settings) return undefined;
      return convertObjectId(settings.toObject());
    } catch (error) {
      console.error('Error fetching user settings:', error);
      return undefined;
    }
  }

  async createUserSettings(userId: string, settingsData: Partial<UserSettingsType>): Promise<UserSettingsType> {
    try {
      const settings = await UserSettings.create({
        userId,
        ...settingsData
      });
      return convertObjectId(settings.toObject());
    } catch (error) {
      console.error('Error creating user settings:', error);
      throw error;
    }
  }

  async updateUserSettings(userId: string, updates: Partial<UserSettingsType>): Promise<UserSettingsType | undefined> {
    try {
      const settings = await UserSettings.findOneAndUpdate(
        { userId },
        updates,
        { new: true, upsert: true }
      );
      if (!settings) return undefined;
      return convertObjectId(settings.toObject());
    } catch (error) {
      console.error('Error updating user settings:', error);
      return undefined;
    }
  }

  // Message history methods
  async createMessageHistory(messageData: {
    userId: string;
    instanceId: string;
    apiKeyId?: string;
    recipient: string;
    message: string;
    status: string;
    messageType?: string;
    isBulk?: boolean;
  }): Promise<MessageHistoryType> {
    try {
      const messageHistory = await MessageHistory.create({
        ...messageData,
        messageType: messageData.messageType || 'text',
        isBulk: messageData.isBulk || false
      });
      return convertObjectId(messageHistory.toObject());
    } catch (error) {
      console.error('Error creating message history:', error);
      throw error;
    }
  }

  async getMessageHistoryByUserId(userId: string, limit = 50): Promise<MessageHistoryType[]> {
    try {
      const messages = await MessageHistory.find({ userId })
        .sort({ createdAt: -1 })
        .limit(limit);
      return messages.map(msg => convertObjectId(msg.toObject()));
    } catch (error) {
      console.error('Error fetching message history:', error);
      return [];
    }
  }

  async getMessageHistoryByInstanceId(instanceId: string, limit = 50): Promise<MessageHistoryType[]> {
    try {
      const messages = await MessageHistory.find({ instanceId })
        .sort({ createdAt: -1 })
        .limit(limit);
      return messages.map(msg => convertObjectId(msg.toObject()));
    } catch (error) {
      console.error('Error fetching message history by instance:', error);
      return [];
    }
  }

  async getSystemRecipients(userId: string): Promise<Array<{ phoneNumber: string; messageCount: number; lastMessageDate: string }>> {
    try {
      console.log('🔍 DEBUG: Fetching system recipients for userId:', userId);
      
      // Convert string userId to ObjectId for MongoDB query
      const userObjectId = new mongoose.Types.ObjectId(userId);
      console.log('🔍 DEBUG: Converted to ObjectId:', userObjectId);
      
      // First, check if we have any messages for this user
      const totalMessages = await MessageHistory.countDocuments({ userId: userObjectId });
      console.log('🔍 DEBUG: Total messages found for user:', totalMessages);
      
      if (totalMessages === 0) {
        console.log('🔍 DEBUG: No messages found, returning empty array');
        return [];
      }
      
      // Get a sample of messages to debug
      const sampleMessages = await MessageHistory.find({ userId: userObjectId }).limit(3);
      console.log('🔍 DEBUG: Sample messages:', sampleMessages.map(m => ({ 
        recipient: m.recipient, 
        userId: m.userId, 
        createdAt: m.createdAt 
      })));
      
      const systemRecipients = await MessageHistory.aggregate([
        { $match: { userId: userObjectId } },
        { 
          $group: {
            _id: '$recipient',
            messageCount: { $sum: 1 },
            lastMessageDate: { $max: '$createdAt' }
          }
        },
        { $sort: { lastMessageDate: -1 } },
        {
          $project: {
            _id: 0,
            phoneNumber: '$_id',
            messageCount: 1,
            lastMessageDate: 1
          }
        }
      ]);
      
      console.log('🔍 DEBUG: Aggregation result:', systemRecipients);
      
      return systemRecipients.map(recipient => ({
        phoneNumber: recipient.phoneNumber,
        messageCount: recipient.messageCount,
        lastMessageDate: recipient.lastMessageDate.toISOString()
      }));
    } catch (error) {
      console.error('Error fetching system recipients:', error);
      return [];
    }
  }

  async updateMessageStatus(id: string, status: string, messageId?: string, errorMessage?: string): Promise<void> {
    try {
      const updates: any = { status };
      if (messageId) updates.messageId = messageId;
      if (errorMessage) updates.errorMessage = errorMessage;
      
      await MessageHistory.findByIdAndUpdate(id, updates);
    } catch (error) {
      console.error('Error updating message status:', error);
    }
  }

  // Get API key by its value (for ultra-flexible authentication)
  async getApiKeyByValue(keyValue: string): Promise<ApiKeyType | null> {
    try {
      const apiKey = await ApiKey.findOne({ keyValue: keyValue });
      return apiKey ? convertObjectId(apiKey.toObject()) : null;
    } catch (error) {
      console.error('Error finding API key by value:', error);
      return null;
    }
  }

  // Get user by ID  
  async getUserById(userId: string): Promise<UserType | null> {
    try {
      const user = await User.findById(userId);
      return user ? convertObjectId(user.toObject()) : null;
    } catch (error) {
      console.error('Error finding user by ID:', error);
      return null;
    }
  }
}

export const storage = new SaaSStorage();