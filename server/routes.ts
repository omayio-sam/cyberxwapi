import type { Express } from "express";
import { createServer, type Server } from "http";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import { AuthService } from "./services/auth";
import { whatsappService } from "./services/whatsapp";
import { authenticateToken, authenticateApiKey, AuthenticatedRequest } from "./middleware/auth";
import { generalRateLimit, authRateLimit, apiRateLimit } from "./middleware/rateLimit";
import { 
  loginSchema, 
  registerSchema, 
  sendMessageSchema,
  type LoginRequest,
  type RegisterRequest,
  type SendMessageRequest
} from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Apply general rate limiting to all routes
  app.use('/api', generalRateLimit.middleware());

  // Auth routes with stricter rate limiting
  app.post('/api/auth/register', authRateLimit.middleware(), async (req, res) => {
    try {
      const validatedData = registerSchema.parse(req.body) as RegisterRequest;
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(validatedData.email);
      if (existingUser) {
        return res.status(400).json({ message: 'User already exists with this email' });
      }

      // Hash password and create user
      const hashedPassword = await AuthService.hashPassword(validatedData.password);
      const user = await storage.createUser({
        email: validatedData.email,
        password: hashedPassword,
      });

      // Generate API key for the user
      const { key, hash, prefix } = AuthService.generateApiKey();
      await storage.createApiKey({
        userId: user._id,
        keyHash: hash,
        keyPrefix: prefix,
      });

      // Auto-create an instance for the new user (SaaS requirement)
      const instanceId = `instance_${user._id}_${Date.now()}`;
      await storage.createInstance({ 
        userId: user._id, 
        instanceId 
      });
      
      // Create a trial subscription for the new user
      await storage.createSubscription({
        userId: user._id,
        plan: {
          name: 'Free Trial',
          price: 0,
          instances: 1,
          duration: 3, // 3 days trial
          features: ['WhatsApp API', 'QR Code Authentication', 'Basic Support']
        },
        status: 'trial',
        endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3 days from now
      });

      // Generate JWT tokens
      const tokens = AuthService.generateTokens(user);

      // Set HTTP-only cookies
      res.cookie('accessToken', tokens.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000, // 15 minutes
      });

      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        user: {
          id: user._id,
          email: user.email,
        },
        apiKey: key, // Only send the actual key on registration
      });
    } catch (error) {
      console.error('Registration error:', error);
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Registration failed' });
      }
    }
  });

  app.post('/api/auth/login', authRateLimit.middleware(), async (req, res) => {
    try {
      const validatedData = loginSchema.parse(req.body) as LoginRequest;

      const user = await storage.getUserByEmail(validatedData.email);
      if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const isPasswordValid = await AuthService.comparePassword(validatedData.password, user.password);
      if (!isPasswordValid) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const tokens = AuthService.generateTokens(user);

      res.cookie('accessToken', tokens.accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000,
      });

      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({
        user: {
          id: user._id,
          email: user.email,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Login failed' });
      }
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    res.json({ message: 'Logged out successfully' });
  });

  app.post('/api/auth/refresh', async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token required' });
    }

    const payload = AuthService.verifyRefreshToken(refreshToken);
    if (!payload) {
      return res.status(403).json({ message: 'Invalid refresh token' });
    }

    const user = await storage.getUser(payload.userId);
    if (!user) {
      return res.status(403).json({ message: 'User not found' });
    }

    const tokens = AuthService.generateTokens(user);

    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    res.json({ message: 'Token refreshed successfully' });
  });

  // Protected routes
  app.get('/api/user/profile', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const user = await storage.getUser(authReq.user.userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      res.json({
        id: user._id,
        email: user.email,
      });
    } catch (error) {
      console.error('Profile fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch profile' });
    }
  });

  // WhatsApp routes
  app.post('/api/whatsapp/generate-qr', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const qrCode = await whatsappService.initializeSession(authReq.user.userId);
      res.json({ qrCode });
    } catch (error) {
      console.error('QR generation error:', error);
      res.status(500).json({ message: 'Failed to generate QR code' });
    }
  });

  app.get('/api/whatsapp/status', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const status = await whatsappService.getSessionStatus(authReq.user.userId);
      res.json(status);
    } catch (error) {
      console.error('Status fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch WhatsApp status' });
    }
  });

  app.post('/api/whatsapp/disconnect', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      await whatsappService.disconnectSession(authReq.user.userId);
      res.json({ message: 'WhatsApp session disconnected' });
    } catch (error) {
      console.error('Disconnect error:', error);
      res.status(500).json({ message: 'Failed to disconnect WhatsApp session' });
    }
  });

  // API Key management
  app.get('/api/user/api-keys', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const apiKeys = await storage.getApiKeysByUserId(authReq.user.userId);
      
      // Return only safe information, not the actual keys
      const safeApiKeys = apiKeys.map(key => ({
        id: key._id,
        keyPrefix: key.keyPrefix,
        isActive: key.isActive,
        creditsUsed: key.creditsUsed,
        creditsLimit: key.creditsLimit,
        createdAt: key.createdAt,
        lastUsedAt: key.lastUsedAt,
      }));

      res.json(safeApiKeys);
    } catch (error) {
      console.error('API keys fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch API keys' });
    }
  });

  app.post('/api/user/regenerate-api-key', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      // Deactivate old keys
      const oldKeys = await storage.getApiKeysByUserId(authReq.user.userId);
      for (const oldKey of oldKeys) {
        await storage.updateApiKey(oldKey._id, { isActive: false });
      }

      // Generate new key
      const { key, hash, prefix } = AuthService.generateApiKey();
      await storage.createApiKey({
        userId: authReq.user.userId,
        keyHash: hash,
        keyPrefix: prefix,
      });

      res.json({ apiKey: key });
    } catch (error) {
      console.error('API key regeneration error:', error);
      res.status(500).json({ message: 'Failed to regenerate API key' });
    }
  });

  // Message history
  app.get('/api/user/messages', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 100);
    
    try {
      const messages = await storage.getMessageHistoryByUserId(authReq.user.userId, limit);
      res.json(messages);
    } catch (error) {
      console.error('Message history fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch message history' });
    }
  });

  // Public API endpoint for sending messages
  app.post('/api/send-message', 
    apiRateLimit.middleware(),
    authenticateApiKey,
    async (req, res) => {
      const authReq = req as AuthenticatedRequest;
      
      try {
        const validatedData = sendMessageSchema.parse(req.body) as SendMessageRequest;

        // Get user's instance to log the message
        const instance = await storage.getInstanceByUserId(authReq.user.userId);
        if (!instance) {
          return res.status(400).json({ 
            success: false, 
            error: 'No active WhatsApp instance found' 
          });
        }
        
        // Create message history entry
        const messageEntry = await storage.createMessageHistory({
          userId: authReq.user.userId,
          instanceId: instance._id,
          apiKeyId: (req as any).apiKeyId,
          recipient: validatedData.to,
          message: validatedData.message,
          status: 'pending',
        });

        try {
          // Send the message
          const result = await whatsappService.sendMessage(
            authReq.user.userId,
            validatedData.to,
            validatedData.message
          );

          // Update message status
          await storage.updateMessageStatus(
            messageEntry._id,
            'sent',
            result.messageId
          );

          // Increment API key usage
          await storage.incrementApiKeyUsage((req as any).apiKeyId);

          res.json({
            success: true,
            messageId: result.messageId,
          });
        } catch (sendError) {
          // Update message status with error
          await storage.updateMessageStatus(
            messageEntry._id,
            'failed',
            undefined,
            sendError instanceof Error ? sendError.message : 'Unknown error'
          );

          throw sendError;
        }
      } catch (error) {
        console.error('Send message error:', error);
        
        if (error instanceof Error) {
          res.status(400).json({
            success: false,
            error: error.message,
          });
        } else {
          res.status(500).json({
            success: false,
            error: 'Failed to send message',
          });
        }
      }
    }
  );

  const httpServer = createServer(app);
  return httpServer;
}
