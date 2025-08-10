import mongoose from 'mongoose';
import { z } from 'zod';

// User Schema
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isActive: { type: Boolean, default: true },
  lastLoginAt: { type: Date },
}, {
  timestamps: true,
});

// API Key Schema
const apiKeySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  keyHash: { type: String, required: true },
  keyPrefix: { type: String, required: true },
  keyValue: { type: String, required: true }, // Store the actual key for retrieval
  isActive: { type: Boolean, default: true },
  creditsUsed: { type: Number, default: 0 },
  creditsLimit: { type: Number, default: 1000 },
  lastUsedAt: { type: Date },
}, {
  timestamps: true,
});

// Instance Schema (replaces WhatsApp Session)
const instanceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  instanceId: { type: String, required: true, unique: true },
  sequentialNumber: { type: Number, unique: true }, // Sequential numbering: 1, 2, 3, etc.
  phoneNumber: { type: String },
  isConnected: { type: Boolean, default: false },
  sessionData: { type: mongoose.Schema.Types.Mixed },
  qrCode: { type: String },
  qrExpiry: { type: Date },
  pairCode: { type: String },
  pairCodeExpiry: { type: Date },
  status: { type: String, enum: ['active', 'inactive', 'expired'], default: 'inactive' },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
  webhookUrl: { type: String },
  webhookSecret: { type: String },
  connectedAt: { type: Date }, // Exact timestamp when WhatsApp was first connected/linked
}, {
  timestamps: true,
});

// Subscription Schema
const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  plan: {
    name: { type: String, required: true }, // 'Basic', 'Standard', etc.
    price: { type: Number, required: true },
    instances: { type: Number, required: true },
    duration: { type: Number, required: true }, // in days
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

// Payment Schema
const paymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'KES' },
  paymentMethod: { type: String, enum: ['mpesa'], required: true },
  transactionId: { type: String },
  mpesaReceiptNumber: { type: String },
  phoneNumber: { type: String, required: true },
  status: { type: String, enum: ['pending', 'success', 'failed', 'cancelled'], default: 'pending' },
  failureReason: { type: String },
  metadata: { type: mongoose.Schema.Types.Mixed },
}, {
  timestamps: true,
});

// Message History Schema
const messageHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  instanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Instance', required: true },
  apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiKey' },
  recipient: { type: String, required: true },
  message: { type: String, required: true },
  messageType: { type: String, enum: ['text', 'image', 'document', 'audio', 'video'], default: 'text' },
  status: { type: String, required: true }, // 'sent', 'delivered', 'failed', 'pending'
  messageId: { type: String },
  errorMessage: { type: String },
  isBulk: { type: Boolean, default: false },
  bulkJobId: { type: String },
}, {
  timestamps: true,
});

// Free Trial Usage Schema
const freeTrialUsageSchema = new mongoose.Schema({
  phoneNumber: { type: String, required: true, unique: true },
  usedAt: { type: Date, default: Date.now },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, {
  timestamps: true,
});

// User Settings Schema
const userSettingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  notifications: {
    email: { type: Boolean, default: true },
    webhook: { type: Boolean, default: false },
    sms: { type: Boolean, default: false },
  },
  security: {
    twoFactorEnabled: { type: Boolean, default: false },
    sessionTimeout: { type: Number, default: 24 }, // hours
  },
  preferences: {
    timezone: { type: String, default: 'UTC' },
    language: { type: String, default: 'en' },
    theme: { type: String, enum: ['light', 'dark', 'auto'], default: 'light' },
  },
}, {
  timestamps: true,
});

// Webhook Log Schema
const webhookLogSchema = new mongoose.Schema({
  instanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Instance', required: true },
  event: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed },
  response: { type: mongoose.Schema.Types.Mixed },
  status: { type: String, enum: ['success', 'failed', 'retry'], required: true },
  attempts: { type: Number, default: 1 },
  nextRetryAt: { type: Date },
}, {
  timestamps: true,
});

// Models
export const User = mongoose.model('User', userSchema);
export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
export const Instance = mongoose.model('Instance', instanceSchema);
export const Subscription = mongoose.model('Subscription', subscriptionSchema);
export const Payment = mongoose.model('Payment', paymentSchema);
export const MessageHistory = mongoose.model('MessageHistory', messageHistorySchema);
export const FreeTrialUsage = mongoose.model('FreeTrialUsage', freeTrialUsageSchema);
export const UserSettings = mongoose.model('UserSettings', userSettingsSchema);
export const WebhookLog = mongoose.model('WebhookLog', webhookLogSchema);

// Types
export type UserType = {
  _id: string;
  email: string;
  password: string;
  role: 'user' | 'admin';
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type ApiKeyType = {
  _id: string;
  userId: string;
  keyHash: string;
  keyPrefix: string;
  keyValue?: string; // Store the actual key value for permanent keys
  isActive: boolean;
  creditsUsed: number;
  creditsLimit: number;
  lastUsedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type InstanceType = {
  _id: string;
  userId: string;
  instanceId: string;
  sequentialNumber?: number;
  displayName?: string;
  phoneNumber?: string;
  isConnected: boolean;
  sessionData?: any;
  qrCode?: string;
  qrExpiry?: Date;
  pairCode?: string;
  pairCodeExpiry?: Date;
  status: 'active' | 'inactive' | 'expired';
  subscriptionId?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  connectedAt?: Date; // Exact timestamp when WhatsApp was first connected/linked
  createdAt: Date;
  updatedAt: Date;
};

export type SubscriptionType = {
  _id: string;
  userId: string;
  plan: {
    name: string;
    price: number;
    instances: number;
    duration: number;
    features: string[];
  };
  status: 'trial' | 'active' | 'expired' | 'cancelled';
  startDate: Date;
  endDate?: Date;
  paymentId?: string;
  autoRenew: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PaymentType = {
  _id: string;
  userId: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  paymentMethod: 'mpesa';
  transactionId?: string;
  mpesaReceiptNumber?: string;
  phoneNumber: string;
  status: 'pending' | 'success' | 'failed' | 'cancelled';
  failureReason?: string;
  metadata?: any;
  createdAt: Date;
  updatedAt: Date;
};

export type MessageHistoryType = {
  _id: string;
  userId: string;
  instanceId: string;
  apiKeyId?: string;
  recipient: string;
  message: string;
  messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
  status: string;
  messageId?: string;
  errorMessage?: string;
  isBulk: boolean;
  bulkJobId?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type FreeTrialUsageType = {
  _id: string;
  phoneNumber: string;
  usedAt: Date;
  userId?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type UserSettingsType = {
  _id: string;
  userId: string;
  notifications: {
    email: boolean;
    webhook: boolean;
    sms: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
    sessionTimeout: number;
  };
  preferences: {
    timezone: string;
    language: string;
    theme: 'light' | 'dark' | 'auto';
  };
  createdAt: Date;
  updatedAt: Date;
};

export type WebhookLogType = {
  _id: string;
  instanceId: string;
  event: string;
  payload: any;
  response: any;
  status: 'success' | 'failed' | 'retry';
  attempts: number;
  nextRetryAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

// Validation schemas
export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const sendMessageSchema = z.object({
  apiKey: z.string().min(1, "API key is required"),
  to: z.string().min(1, "Recipient is required"),
  message: z.string().min(1, "Message is required"),
  messageType: z.enum(['text', 'image', 'document', 'audio', 'video']).optional().default('text'),
});

// Schema for API calls that use header-based authentication
export const apiSendMessageSchema = z.object({
  to: z.string().min(1, "Recipient is required"),
  message: z.string().min(1, "Message is required"),
  messageType: z.enum(['text', 'image', 'document', 'audio', 'video']).optional().default('text'),
});

export const bulkMessageSchema = z.object({
  apiKey: z.string().min(1, "API key is required"),
  recipients: z.array(z.string()).min(1, "At least one recipient is required"),
  message: z.string().min(1, "Message is required"),
  messageType: z.enum(['text', 'image', 'document', 'audio', 'video']).optional().default('text'),
});

export const createInstanceSchema = z.object({
  instanceId: z.string().optional(),
});

export const updateWebhookSchema = z.object({
  webhookUrl: z.string().url("Invalid webhook URL").optional(),
  webhookSecret: z.string().optional(),
});

export const mpesaPaymentSchema = z.object({
  phoneNumber: z.string().regex(/^254\d{9}$/, "Phone number must be in format 254XXXXXXXXX"),
  amount: z.number().min(1, "Amount must be greater than 0"),
  planName: z.string().min(1, "Plan name is required"),
});

export const updateUserSettingsSchema = z.object({
  notifications: z.object({
    email: z.boolean(),
    webhook: z.boolean(),
    sms: z.boolean(),
  }),
  security: z.object({
    twoFactorEnabled: z.boolean(),
    sessionTimeout: z.number().min(1).max(168), // 1 hour to 1 week
  }),
  preferences: z.object({
    timezone: z.string(),
    language: z.string(),
    theme: z.enum(['light', 'dark', 'auto']),
  }),
});

export const adminUserUpdateSchema = z.object({
  email: z.string().email("Invalid email").optional(),
  role: z.enum(['user', 'admin']).optional(),
  isActive: z.boolean().optional(),
});

export type LoginRequest = z.infer<typeof loginSchema>;
export type RegisterRequest = z.infer<typeof registerSchema>;
export type SendMessageRequest = z.infer<typeof sendMessageSchema>;
export type BulkMessageRequest = z.infer<typeof bulkMessageSchema>;
export type CreateInstanceRequest = z.infer<typeof createInstanceSchema>;
export type UpdateWebhookRequest = z.infer<typeof updateWebhookSchema>;
export type MpesaPaymentRequest = z.infer<typeof mpesaPaymentSchema>;
export type UserSettingsRequest = z.infer<typeof updateUserSettingsSchema>;
export type AdminUserUpdateRequest = z.infer<typeof adminUserUpdateSchema>;