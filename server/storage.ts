import { 
  users, apiKeys, whatsappSessions, messageHistory,
  type User, type InsertUser, type ApiKey, type InsertApiKey,
  type WhatsappSession, type InsertWhatsappSession,
  type MessageHistory, type InsertMessageHistory
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // API Key methods
  getApiKeyByHash(keyHash: string): Promise<(ApiKey & { user: User }) | undefined>;
  getApiKeysByUserId(userId: string): Promise<ApiKey[]>;
  createApiKey(apiKey: InsertApiKey): Promise<ApiKey>;
  updateApiKey(id: string, updates: Partial<ApiKey>): Promise<ApiKey | undefined>;
  incrementApiKeyUsage(id: string): Promise<void>;

  // WhatsApp session methods
  getWhatsappSessionByUserId(userId: string): Promise<WhatsappSession | undefined>;
  createWhatsappSession(session: InsertWhatsappSession): Promise<WhatsappSession>;
  updateWhatsappSession(userId: string, updates: Partial<WhatsappSession>): Promise<WhatsappSession | undefined>;

  // Message history methods
  createMessageHistory(message: InsertMessageHistory): Promise<MessageHistory>;
  getMessageHistoryByUserId(userId: string, limit?: number): Promise<MessageHistory[]>;
  updateMessageStatus(id: string, status: string, messageId?: string, errorMessage?: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // API Key methods
  async getApiKeyByHash(keyHash: string): Promise<(ApiKey & { user: User }) | undefined> {
    const [result] = await db
      .select()
      .from(apiKeys)
      .innerJoin(users, eq(apiKeys.userId, users.id))
      .where(and(eq(apiKeys.keyHash, keyHash), eq(apiKeys.isActive, true)));
    
    if (!result) return undefined;
    
    return {
      ...result.api_keys,
      user: result.users,
    };
  }

  async getApiKeysByUserId(userId: string): Promise<ApiKey[]> {
    return await db.select().from(apiKeys).where(eq(apiKeys.userId, userId));
  }

  async createApiKey(insertApiKey: InsertApiKey): Promise<ApiKey> {
    const [apiKey] = await db
      .insert(apiKeys)
      .values(insertApiKey)
      .returning();
    return apiKey;
  }

  async updateApiKey(id: string, updates: Partial<ApiKey>): Promise<ApiKey | undefined> {
    const [apiKey] = await db
      .update(apiKeys)
      .set(updates)
      .where(eq(apiKeys.id, id))
      .returning();
    return apiKey || undefined;
  }

  async incrementApiKeyUsage(id: string): Promise<void> {
    await db
      .update(apiKeys)
      .set({ 
        creditsUsed: sql`${apiKeys.creditsUsed} + 1`,
        lastUsedAt: new Date(),
      })
      .where(eq(apiKeys.id, id));
  }

  // WhatsApp session methods
  async getWhatsappSessionByUserId(userId: string): Promise<WhatsappSession | undefined> {
    const [session] = await db
      .select()
      .from(whatsappSessions)
      .where(eq(whatsappSessions.userId, userId));
    return session || undefined;
  }

  async createWhatsappSession(insertSession: InsertWhatsappSession): Promise<WhatsappSession> {
    const [session] = await db
      .insert(whatsappSessions)
      .values(insertSession)
      .returning();
    return session;
  }

  async updateWhatsappSession(userId: string, updates: Partial<WhatsappSession>): Promise<WhatsappSession | undefined> {
    const [session] = await db
      .update(whatsappSessions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(whatsappSessions.userId, userId))
      .returning();
    return session || undefined;
  }

  // Message history methods
  async createMessageHistory(insertMessage: InsertMessageHistory): Promise<MessageHistory> {
    const [message] = await db
      .insert(messageHistory)
      .values(insertMessage)
      .returning();
    return message;
  }

  async getMessageHistoryByUserId(userId: string, limit: number = 10): Promise<MessageHistory[]> {
    return await db
      .select()
      .from(messageHistory)
      .where(eq(messageHistory.userId, userId))
      .orderBy(desc(messageHistory.createdAt))
      .limit(limit);
  }

  async updateMessageStatus(id: string, status: string, messageId?: string, errorMessage?: string): Promise<void> {
    await db
      .update(messageHistory)
      .set({ status, messageId, errorMessage })
      .where(eq(messageHistory.id, id));
  }
}

export const storage = new DatabaseStorage();
