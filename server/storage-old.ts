import mongoose from 'mongoose';
import { 
  User, ApiKey, Instance, MessageHistory, Subscription, Payment,
  type UserType, type ApiKeyType, type InstanceType, type MessageHistoryType, type SubscriptionType, type PaymentType
} from "@shared/schema";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<UserType | undefined>;
  getUserByEmail(email: string): Promise<UserType | undefined>;
  createUser(userData: { email: string; password: string }): Promise<UserType>;

  // API Key methods
  getApiKeyByHash(keyHash: string): Promise<(ApiKeyType & { user: UserType }) | undefined>;
  getApiKeysByUserId(userId: string): Promise<ApiKeyType[]>;
  createApiKey(apiKeyData: { userId: string; keyHash: string; keyPrefix: string }): Promise<ApiKeyType>;
  updateApiKey(id: string, updates: Partial<ApiKeyType>): Promise<ApiKeyType | undefined>;
  incrementApiKeyUsage(id: string): Promise<void>;

  // Instance methods
  getInstanceByUserId(userId: string): Promise<InstanceType | undefined>;
  getInstancesByUserId(userId: string): Promise<InstanceType[]>;
  getInstanceById(instanceId: string): Promise<InstanceType | undefined>;
  createInstance(instanceData: { userId: string; instanceId: string }): Promise<InstanceType>;
  updateInstance(instanceId: string, updates: Partial<InstanceType>): Promise<InstanceType | undefined>;
  
  // Subscription methods
  getSubscriptionByUserId(userId: string): Promise<SubscriptionType | undefined>;
  createSubscription(subscriptionData: Partial<SubscriptionType>): Promise<SubscriptionType>;
  updateSubscription(subscriptionId: string, updates: Partial<SubscriptionType>): Promise<SubscriptionType | undefined>;
  
  // Payment methods
  createPayment(paymentData: Partial<PaymentType>): Promise<PaymentType>;
  getPaymentById(paymentId: string): Promise<PaymentType | undefined>;
  updatePayment(paymentId: string, updates: Partial<PaymentType>): Promise<PaymentType | undefined>;

  // Message history methods
  createMessageHistory(messageData: {
    userId: string;
    apiKeyId: string;
    recipient: string;
    message: string;
    status: string;
  }): Promise<MessageHistoryType>;
  getMessageHistoryByUserId(userId: string, limit?: number): Promise<MessageHistoryType[]>;
  updateMessageStatus(id: string, status: string, messageId?: string, errorMessage?: string): Promise<void>;
}

export class MongoStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<UserType | undefined> {
    try {
      // Check if it's a valid ObjectId, if not try to find by the old UUID format
      let user;
      if (mongoose.Types.ObjectId.isValid(id)) {
        user = await User.findById(id);
      } else {
        // For backward compatibility with UUID-style IDs
        user = await User.findOne({ oldId: id });
      }
      if (!user) return undefined;
      const userObj = user.toObject();
      return {
        ...userObj,
        _id: userObj._id.toString(),
      };
    } catch (error) {
      console.error('Error fetching user:', error);
      return undefined;
    }
  }

  async getUserByEmail(email: string): Promise<UserType | undefined> {
    const user = await User.findOne({ email });
    if (!user) return undefined;
    const userObj = user.toObject();
    return {
      ...userObj,
      _id: userObj._id.toString(),
    };
  }

  async createUser(userData: { email: string; password: string }): Promise<UserType> {
    const user = new User(userData);
    await user.save();
    const userObj = user.toObject();
    return {
      ...userObj,
      _id: userObj._id.toString(),
    };
  }

  // API Key methods
  async getApiKeyByHash(keyHash: string): Promise<(ApiKeyType & { user: UserType }) | undefined> {
    const apiKey = await ApiKey.findOne({ keyHash, isActive: true }).populate('userId');
    if (!apiKey) return undefined;
    
    const apiKeyObj = apiKey.toObject();
    const userObj = (apiKey.userId as any).toObject();
    
    return {
      ...apiKeyObj,
      _id: apiKeyObj._id.toString(),
      userId: apiKeyObj.userId.toString(),
      user: {
        ...userObj,
        _id: userObj._id.toString(),
      },
    };
  }

  async getApiKeysByUserId(userId: string): Promise<ApiKeyType[]> {
    const apiKeys = await ApiKey.find({ userId });
    return apiKeys.map(key => {
      const keyObj = key.toObject();
      return {
        ...keyObj,
        _id: keyObj._id.toString(),
        userId: keyObj.userId.toString(),
      };
    });
  }

  async createApiKey(apiKeyData: { userId: string; keyHash: string; keyPrefix: string }): Promise<ApiKeyType> {
    const apiKey = new ApiKey(apiKeyData);
    await apiKey.save();
    const keyObj = apiKey.toObject();
    return {
      ...keyObj,
      _id: keyObj._id.toString(),
      userId: keyObj.userId.toString(),
    };
  }

  async updateApiKey(id: string, updates: Partial<ApiKeyType>): Promise<ApiKeyType | undefined> {
    const apiKey = await ApiKey.findByIdAndUpdate(id, updates, { new: true });
    if (!apiKey) return undefined;
    const keyObj = apiKey.toObject();
    return {
      ...keyObj,
      _id: keyObj._id.toString(),
      userId: keyObj.userId.toString(),
    };
  }

  async incrementApiKeyUsage(id: string): Promise<void> {
    await ApiKey.findByIdAndUpdate(id, {
      $inc: { creditsUsed: 1 },
      lastUsedAt: new Date(),
    });
  }

  // WhatsApp session methods
  async getWhatsappSessionByUserId(userId: string): Promise<WhatsappSessionType | undefined> {
    const session = await WhatsappSession.findOne({ userId });
    if (!session) return undefined;
    const sessionObj = session.toObject();
    return {
      ...sessionObj,
      _id: sessionObj._id.toString(),
      userId: sessionObj.userId.toString(),
    };
  }

  async createWhatsappSession(sessionData: { userId: string }): Promise<WhatsappSessionType> {
    const session = new WhatsappSession(sessionData);
    await session.save();
    const sessionObj = session.toObject();
    return {
      ...sessionObj,
      _id: sessionObj._id.toString(),
      userId: sessionObj.userId.toString(),
    };
  }

  async updateWhatsappSession(userId: string, updates: Partial<WhatsappSessionType>): Promise<WhatsappSessionType | undefined> {
    const session = await WhatsappSession.findOneAndUpdate(
      { userId },
      updates,
      { new: true, upsert: true }
    );
    if (!session) return undefined;
    const sessionObj = session.toObject();
    return {
      ...sessionObj,
      _id: sessionObj._id.toString(),
      userId: sessionObj.userId.toString(),
    };
  }

  // Message history methods
  async createMessageHistory(messageData: {
    userId: string;
    apiKeyId: string;
    recipient: string;
    message: string;
    status: string;
  }): Promise<MessageHistoryType> {
    const message = new MessageHistory(messageData);
    await message.save();
    const msgObj = message.toObject();
    return {
      ...msgObj,
      _id: msgObj._id.toString(),
      userId: msgObj.userId.toString(),
      apiKeyId: msgObj.apiKeyId.toString(),
    };
  }

  async getMessageHistoryByUserId(userId: string, limit: number = 10): Promise<MessageHistoryType[]> {
    const messages = await MessageHistory.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit);
    return messages.map(msg => {
      const msgObj = msg.toObject();
      return {
        ...msgObj,
        _id: msgObj._id.toString(),
        userId: msgObj.userId.toString(),
        apiKeyId: msgObj.apiKeyId.toString(),
      };
    });
  }

  async updateMessageStatus(id: string, status: string, messageId?: string, errorMessage?: string): Promise<void> {
    await MessageHistory.findByIdAndUpdate(id, {
      status,
      ...(messageId && { messageId }),
      ...(errorMessage && { errorMessage }),
    });
  }
}

export const storage = new MongoStorage();