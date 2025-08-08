import mongoose from 'mongoose';
import { z } from 'zod';

// User Schema
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
}, {
  timestamps: true,
});

// API Key Schema
const apiKeySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  keyHash: { type: String, required: true },
  keyPrefix: { type: String, required: true },
  isActive: { type: Boolean, default: true },
  creditsUsed: { type: Number, default: 0 },
  creditsLimit: { type: Number, default: 1000 },
  lastUsedAt: { type: Date },
}, {
  timestamps: true,
});

// WhatsApp Session Schema
const whatsappSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  phoneNumber: { type: String },
  isConnected: { type: Boolean, default: false },
  sessionData: { type: mongoose.Schema.Types.Mixed },
  qrCode: { type: String },
  qrExpiry: { type: Date },
}, {
  timestamps: true,
});

// Message History Schema
const messageHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiKey', required: true },
  recipient: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, required: true }, // 'sent', 'delivered', 'failed', 'pending'
  messageId: { type: String },
  errorMessage: { type: String },
}, {
  timestamps: true,
});

// Models
export const User = mongoose.model('User', userSchema);
export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
export const WhatsappSession = mongoose.model('WhatsappSession', whatsappSessionSchema);
export const MessageHistory = mongoose.model('MessageHistory', messageHistorySchema);

// Types
export type UserType = {
  _id: string;
  email: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ApiKeyType = {
  _id: string;
  userId: string;
  keyHash: string;
  keyPrefix: string;
  isActive: boolean;
  creditsUsed: number;
  creditsLimit: number;
  lastUsedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type WhatsappSessionType = {
  _id: string;
  userId: string;
  phoneNumber?: string;
  isConnected: boolean;
  sessionData?: any;
  qrCode?: string;
  qrExpiry?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type MessageHistoryType = {
  _id: string;
  userId: string;
  apiKeyId: string;
  recipient: string;
  message: string;
  status: string;
  messageId?: string;
  errorMessage?: string;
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
});

export type LoginRequest = z.infer<typeof loginSchema>;
export type RegisterRequest = z.infer<typeof registerSchema>;
export type SendMessageRequest = z.infer<typeof sendMessageSchema>;