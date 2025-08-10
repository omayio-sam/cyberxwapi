import type { Express } from "express";
import { createServer, type Server } from "http";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import { AuthService } from "./services/auth";
import { whatsappService } from "./services/whatsapp";
import { darajaService } from "./services/daraja";
import { subscriptionService } from "./services/subscriptionService";
import { authenticateToken, authenticateApiKey, AuthenticatedRequest } from "./middleware/auth";
import { generalRateLimit, authRateLimit, apiRateLimit } from "./middleware/rateLimit";
import { apiRateLimiter, rateLimitMiddleware } from "./middleware/apiRateLimiter";
import { 
  loginSchema, 
  registerSchema, 
  sendMessageSchema,
  apiSendMessageSchema,
  updateUserSettingsSchema,
  type LoginRequest,
  type RegisterRequest,
  type SendMessageRequest,
  type UserSettingsRequest,
  mpesaPaymentSchema,
  type MpesaPaymentRequest
} from "@shared/schema";

// Generate a 5-digit alphanumeric instance ID (e.g., #46H7F)
function generateInstanceId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '#';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Helper function to get plan details
function getPlanDetails(planName: string) {
  const plans: Record<string, { name: string; price: number; instances: number; duration: number; features: string[] }> = {
    'Basic': {
      name: 'Basic',
      price: 500,
      instances: 1,
      duration: 30,
      features: ['WhatsApp API Integration', 'QR Code Authentication', 'API Key Management', 'Basic Support']
    },
    'Standard': {
      name: 'Standard',
      price: 1000,
      instances: 2,
      duration: 30,
      features: ['Everything in Basic', '2 WhatsApp Instances', 'Priority Support', 'Advanced Analytics']
    },
    'Quarterly': {
      name: 'Quarterly',
      price: 1500,
      instances: 2,
      duration: 90,
      features: ['2 WhatsApp Instances', '3 Months Coverage', 'Priority Support', 'Cost Savings']
    },
    'Semi-Annual': {
      name: 'Semi-Annual',
      price: 3000,
      instances: 2,
      duration: 180,
      features: ['2 WhatsApp Instances', '6 Months Coverage', 'Priority Support', 'Best Value']
    },
    'Annual': {
      name: 'Annual',
      price: 6000,
      instances: 2,
      duration: 365,
      features: ['2 WhatsApp Instances', '1 Year Coverage', 'Priority Support', 'Maximum Savings']
    }
  };
  return plans[planName] || null;
}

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

      // Auto-create 3-day free trial subscription for new users
      await subscriptionService.createTrialSubscription(user._id);

      // Generate API key for the new trial user
      const { key, hash, prefix } = AuthService.generateApiKey();
      await storage.createApiKey({
        userId: user._id,
        keyHash: hash,
        keyPrefix: prefix,
        keyValue: key, // Store the actual key value for permanent access
      });

      console.log('✅ Auto-created 3-day trial for new user:', user._id);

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
        message: 'Registration successful. Please choose a subscription plan to get started.',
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

  // Middleware to check subscription status or auto-create free trial
  const checkSubscription = async (req: any, res: any, next: any) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      let subscription = await storage.getSubscriptionByUserId(authReq.user.userId);
      
      // If no subscription, auto-create a free trial for new users
      if (!subscription) {
        console.log('No subscription found, creating auto trial for user:', authReq.user.userId);
        
        const trialPlan = {
          name: 'Free Trial',
          price: 0,
          instances: 1,
          duration: 3,
          features: ['WhatsApp API Integration', 'QR Code Authentication', '3-Day Trial']
        };

        subscription = await storage.createSubscription({
          userId: authReq.user.userId,
          plan: trialPlan,
          status: 'trial',
          startDate: new Date(),
          endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days
        });

        // Generate API key for the new trial user
        const { key, hash, prefix } = AuthService.generateApiKey();
        await storage.createApiKey({
          userId: authReq.user.userId,
          keyHash: hash,
          keyPrefix: prefix,
          keyValue: key, // Store the actual key value for permanent access
        });
        
        console.log('Auto-created trial subscription for user:', authReq.user.userId);
      }
      
      // Check if subscription has expired (but allow active and trial statuses)
      if (subscription.status === 'expired') {
        return res.status(403).json({ 
          message: 'Your subscription has expired. Please renew your plan.',
          requiresPayment: true 
        });
      }
      
      // For trial subscriptions, check if they're still within 3 days
      if (subscription.status === 'trial') {
        const trialEndDate = new Date(subscription.startDate.getTime() + 3 * 24 * 60 * 60 * 1000);
        if (new Date() > trialEndDate) {
          await storage.updateSubscription(subscription._id, { status: 'expired' });
          return res.status(403).json({ 
            message: 'Your free trial has expired. Please choose a paid plan to continue.',
            requiresPayment: true 
          });
        }
      }
      
      // For paid subscriptions, check end date
      if (subscription.status === 'active' && subscription.endDate && new Date() > new Date(subscription.endDate)) {
        await storage.updateSubscription(subscription._id, { status: 'expired' });
        return res.status(403).json({ 
          message: 'Your subscription has expired. Please renew your plan.',
          requiresPayment: true 
        });
      }
      
      req.subscription = subscription;
      
      // Auto-detect live WhatsApp instances on login
      try {
        const existingInstances = await storage.getInstancesByUserId(authReq.user.userId);
        const liveSessionStatus = await whatsappService.getSessionStatus(authReq.user.userId);
        
        if (liveSessionStatus.isConnected) {
          // If WhatsApp is connected but no instance exists, auto-create one
          if (existingInstances.length === 0) {
            const autoInstanceId = `auto_instance_${authReq.user.userId}_${Date.now()}`;
            await storage.createInstance({ 
              userId: authReq.user.userId, 
              instanceId: autoInstanceId
            });
            
            // Update the instance to connected status
            const newInstance = await storage.getInstanceByUserId(authReq.user.userId);
            if (newInstance) {
              await storage.updateInstance(newInstance._id, {
                isConnected: true,
                phoneNumber: liveSessionStatus.phoneNumber || undefined
              });
            }
            
            console.log('✅ Auto-detected live WhatsApp session - created instance for user:', authReq.user.userId);
          } else {
            // Update existing instance status to connected if it's not already
            const firstInstance = existingInstances[0];
            if (!firstInstance.isConnected) {
              await storage.updateInstance(firstInstance._id, {
                isConnected: true,
                phoneNumber: liveSessionStatus.phoneNumber || undefined
              });
              console.log('✅ Auto-updated instance status to connected for user:', authReq.user.userId);
            }
          }
        }
      } catch (instanceDetectionError) {
        console.log('Instance auto-detection failed (non-critical):', instanceDetectionError);
        // Don't block the request if instance detection fails
      }
      
      next();
    } catch (error) {
      console.error('Subscription check error:', error);
      res.status(500).json({ message: 'Failed to verify subscription' });
    }
  };

  // WhatsApp routes (now require subscription)
  app.post('/api/whatsapp/generate-qr', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const subscription = (req as any).subscription;
    
    try {
      // First clear any existing broken sessions and reset database status
      await whatsappService.clearSession(authReq.user.userId);
      
      // Update instance status to disconnected before generating new QR
      const instance = await storage.getInstanceByUserId(authReq.user.userId);
      if (instance) {
        await storage.updateInstance(instance._id, {
          isConnected: false,
          qrCode: undefined,
          qrExpiry: undefined,
          pairCode: undefined,
          pairCodeExpiry: undefined,
          phoneNumber: undefined
        });
      }
      
      console.log('Generating fresh QR code for user:', authReq.user.userId);
      const result = await whatsappService.initializeSession(authReq.user.userId, false);
      res.json({ qrCode: result?.qrCode || null });
    } catch (error) {
      console.error('QR generation error:', error);
      res.status(500).json({ message: 'Failed to generate QR code' });
    }
  });

  // Generate pair code for WhatsApp connection (instance-specific)
  app.post('/api/whatsapp/:instanceId/pair-code', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { instanceId } = req.params;
    const { phoneNumber } = req.body;
    
    try {
      if (!phoneNumber) {
        return res.status(400).json({ message: 'Phone number is required for pair code generation' });
      }

      // Verify the instance belongs to the user
      const instance = await storage.getInstanceByInstanceId(instanceId);
      if (!instance || instance.userId.toString() !== authReq.user.userId) {
        return res.status(404).json({ message: 'Instance not found' });
      }

      // First clear any existing broken sessions and reset database status
      await whatsappService.clearSession(authReq.user.userId);
      
      // Update instance status to disconnected before generating new pair code
      await storage.updateInstance(instance._id, {
        isConnected: false,
        qrCode: undefined,
        qrExpiry: undefined,
        pairCode: undefined,
        pairCodeExpiry: undefined,
        phoneNumber: undefined
      });
      
      console.log('Generating fresh pair code for instance:', instanceId, 'user:', authReq.user.userId, 'phone:', phoneNumber);
      const result = await whatsappService.initializeSession(authReq.user.userId, true, phoneNumber);
      res.json({ pairCode: result?.pairCode || null });
    } catch (error) {
      console.error('Pair code generation error:', error);
      res.status(500).json({ message: 'Failed to generate pair code' });
    }
  });

  // Generate pair code for WhatsApp connection (legacy endpoint)
  app.post('/api/whatsapp/generate-pair-code', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { phoneNumber } = req.body;
    
    try {
      if (!phoneNumber) {
        return res.status(400).json({ message: 'Phone number is required for pair code generation' });
      }

      // First clear any existing broken sessions and reset database status
      await whatsappService.clearSession(authReq.user.userId);
      
      // Update instance status to disconnected before generating new pair code
      const instance = await storage.getInstanceByUserId(authReq.user.userId);
      if (instance) {
        await storage.updateInstance(instance._id, {
          isConnected: false,
          qrCode: undefined,
          qrExpiry: undefined,
          pairCode: undefined,
          pairCodeExpiry: undefined,
          phoneNumber: undefined
        });
      }
      
      console.log('Generating fresh pair code for user:', authReq.user.userId, 'phone:', phoneNumber);
      const result = await whatsappService.initializeSession(authReq.user.userId, true, phoneNumber);
      res.json({ pairCode: result?.pairCode || null });
    } catch (error) {
      console.error('Pair code generation error:', error);
      res.status(500).json({ message: 'Failed to generate pair code' });
    }
  });

  // Get instances for authenticated user
  app.get('/api/whatsapp/instances', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const subscription = (req as any).subscription;
    
    try {
      const instances = await storage.getInstancesByUserId(authReq.user.userId);
      // Sort instances by creation date to ensure consistent numbering
      const sortedInstances = instances.sort((a, b) => 
        new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
      );
      
      const instancesWithStatus = await Promise.all(
        sortedInstances.map(async (instance, index) => {
          const statusInfo = await whatsappService.getSessionStatus(authReq.user.userId);
          const userInstanceNumber = index + 1; // Sequential numbering based on user's instances (1, 2, 3, etc.)
          
          return {
            id: instance._id,
            instanceId: instance.instanceId, // Keep internal ID for backend operations
            sequentialNumber: userInstanceNumber, // User-specific sequential number
            displayName: userInstanceNumber.toString(), // Simple number display (1, 2, 3)
            phoneNumber: statusInfo.phoneNumber || 'Not connected',
            status: statusInfo.isConnected ? 'connected' : 'disconnected',
            lastConnected: instance.connectedAt ? instance.connectedAt.toISOString() : undefined, // Use actual connection timestamp
            canReconnect: !statusInfo.isConnected
          };
        })
      );
      
      res.json({ 
        instances: instancesWithStatus,
        maxInstances: subscription.plan?.instances || 1,
        canAddMore: instancesWithStatus.length < (subscription.plan?.instances || 1)
      });
    } catch (error) {
      console.error('Instances fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch instances' });
    }
  });

  // Add new instance (with limits)
  app.post('/api/whatsapp/add-instance', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const subscription = (req as any).subscription;
    
    try {
      const instanceCount = await storage.getInstanceCountByUserId(authReq.user.userId);
      const maxInstances = subscription.plan?.instances || 1;
      
      if (instanceCount >= maxInstances) {
        return res.status(400).json({ 
          message: subscription.status === 'trial' 
            ? 'Free trial users are limited to one WhatsApp instance. Upgrade to a paid plan for multiple instances.'
            : `You have reached the maximum number of instances (${maxInstances}) for your plan.`,
          limitReached: true,
          requiresUpgrade: subscription.status === 'trial'
        });
      }

      const instanceId = generateInstanceId();
      const instance = await storage.createInstance({ 
        userId: authReq.user.userId, 
        instanceId
      });

      console.log('Created new instance for user:', authReq.user.userId);

      res.json({ 
        success: true, 
        instance: {
          id: instance._id,
          instanceId: instance.instanceId,
          status: 'disconnected',
          canReconnect: true
        }
      });
    } catch (error) {
      console.error('Add instance error:', error);
      res.status(500).json({ message: 'Failed to add instance' });
    }
  });

  app.get('/api/whatsapp/status', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const status = await whatsappService.getSessionStatus(authReq.user.userId);
      res.json(status);
    } catch (error) {
      console.error('Status fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch WhatsApp status' });
    }
  });

  app.post('/api/whatsapp/disconnect', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { instanceId } = req.body;
    
    try {
      if (!instanceId) {
        return res.status(400).json({ message: 'Instance ID is required' });
      }

      // Disconnect from WhatsApp
      await whatsappService.disconnectSession(authReq.user.userId);
      
      // Remove the instance completely from database
      await storage.deleteInstanceByInstanceId(instanceId);
      
      res.json({ message: 'WhatsApp session disconnected and instance removed' });
    } catch (error) {
      console.error('Disconnect error:', error);
      res.status(500).json({ message: 'Failed to disconnect WhatsApp session' });
    }
  });

  // Delete instance completely
  app.delete('/api/whatsapp/instance/:instanceId', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { instanceId } = req.params;
    
    try {
      // First disconnect if connected
      try {
        await whatsappService.disconnectSession(authReq.user.userId);
      } catch (disconnectError) {
        console.log('Instance was not connected or already disconnected:', disconnectError);
      }
      
      // Remove the instance completely from database
      await storage.deleteInstanceByInstanceId(instanceId);
      
      res.json({ message: 'Instance deleted successfully' });
    } catch (error) {
      console.error('Delete instance error:', error);
      res.status(500).json({ message: 'Failed to delete instance' });
    }
  });

  // API Key management (requires subscription)
  app.get('/api/user/api-keys', authenticateToken, checkSubscription, async (req, res) => {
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

  app.post('/api/user/regenerate-api-key', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const result = await storage.getOrCreatePermanentApiKey(authReq.user.userId);

      if (result.isNew) {
        console.log('Created new permanent API key for user:', authReq.user.userId);
        res.json({ 
          apiKey: result.key,
          message: 'Your permanent API key has been created. You can access it anytime from this page.',
          isNew: true
        });
      } else {
        console.log('Retrieved existing permanent API key for user:', authReq.user.userId);
        res.json({ 
          apiKey: result.key,
          message: 'Here is your permanent API key. You can copy it anytime you need it.',
          isNew: false
        });
      }
      
    } catch (error) {
      console.error('API key access error:', error);
      res.status(500).json({ message: 'Failed to get API key' });
    }
  });

  // User subscription info
  app.get('/api/user/subscription', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const subscription = await storage.getSubscriptionByUserId(authReq.user.userId);
      
      if (!subscription) {
        return res.status(404).json({ message: 'No subscription found' });
      }

      res.json({
        plan: subscription.plan,
        status: subscription.status,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        autoRenew: subscription.autoRenew
      });
    } catch (error) {
      console.error('Subscription fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch subscription' });
    }
  });

  // User settings
  app.get('/api/user/settings', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      let settings = await storage.getUserSettings(authReq.user.userId);
      
      // Create default settings if none exist
      if (!settings) {
        settings = await storage.createUserSettings(authReq.user.userId, {
          notifications: {
            email: true,
            webhook: false,
            sms: false,
          },
          security: {
            twoFactorEnabled: false,
            sessionTimeout: 24,
          },
          preferences: {
            timezone: 'UTC',
            language: 'en',
            theme: 'light',
          },
        });
      }
      
      res.json(settings);
    } catch (error) {
      console.error('Settings fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch settings' });
    }
  });

  app.put('/api/user/settings', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      // Validate request body
      const validatedData = updateUserSettingsSchema.parse(req.body);
      
      // Update settings in database
      const updatedSettings = await storage.updateUserSettings(authReq.user.userId, validatedData);
      
      if (!updatedSettings) {
        return res.status(404).json({ message: 'Settings not found' });
      }
      
      res.json(updatedSettings);
    } catch (error) {
      console.error('Settings update error:', error);
      if (error instanceof Error && 'issues' in error) {
        return res.status(400).json({ message: 'Invalid settings data', details: error });
      }
      res.status(500).json({ message: 'Failed to update settings' });
    }
  });

  // Message history
  app.get('/api/user/messages', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500); // Increased default to 100, max to 500
    
    try {
      const messages = await storage.getMessageHistoryByUserId(authReq.user.userId, limit);
      res.json(messages);
    } catch (error) {
      console.error('Message history fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch message history' });
    }
  });

  // Dashboard testing endpoint (uses JWT auth instead of API key)
  app.post('/api/dashboard/send-message', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { to, message } = req.body;
    
    try {
      if (!to || !message) {
        return res.status(400).json({
          success: false,
          error: 'Phone number and message are required'
        });
      }

      // Check if WhatsApp is connected
      const status = await whatsappService.getSessionStatus(authReq.user.userId);
      if (!status.isConnected) {
        return res.status(400).json({
          success: false,
          error: 'WhatsApp is not connected. Please generate and scan the QR code first.'
        });
      }

      // Send message via WhatsApp
      const messageId = await whatsappService.sendMessage(authReq.user.userId, to, message);
      
      // Get user's instance for message history
      const instance = await storage.getInstanceByUserId(authReq.user.userId);
      if (!instance) {
        throw new Error('No WhatsApp instance found for user');
      }

      // Update API key usage statistics
      const activeApiKey = await storage.getActiveApiKeyByUserId(authReq.user.userId);
      if (activeApiKey) {
        await storage.updateApiKey(activeApiKey._id, {
          creditsUsed: (activeApiKey.creditsUsed || 0) + 1,
          lastUsedAt: new Date()
        });
      }

      // Create message history record with messageId
      await storage.createMessageHistory({
        userId: authReq.user.userId,
        instanceId: instance._id,
        recipient: to,
        message: message,
        status: 'sent',
        messageId: messageId.messageId || null, // Extract the actual messageId string
        errorMessage: null
      });

      // Update user's last activity
      await storage.updateUser(authReq.user.userId, {
        lastLoginAt: new Date()
      });

      console.log('✅ System updated:', {
        messageId,
        userId: authReq.user.userId,
        recipient: to,
        apiKeyUsage: activeApiKey ? (activeApiKey.creditsUsed || 0) + 1 : 'No API key',
        timestamp: new Date().toISOString()
      });

      res.setHeader('Content-Type', 'application/json');
      res.json({
        success: true,
        messageId: messageId
      });
      
    } catch (error) {
      console.error('Dashboard send message error:', error);
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({
        success: false,
        error: 'Failed to send message: ' + (error instanceof Error ? error.message : 'Unknown error')
      });
    }
  });

  // Bulk messaging endpoint
  app.post('/api/dashboard/send-bulk-message', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { recipients, message } = req.body;
    
    try {
      if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Recipients array is required and must not be empty'
        });
      }

      if (!message || typeof message !== 'string' || message.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Message is required and must be a non-empty string'
        });
      }

      // Check if WhatsApp is connected
      const status = await whatsappService.getSessionStatus(authReq.user.userId);
      if (!status.isConnected) {
        return res.status(400).json({
          success: false,
          error: 'WhatsApp is not connected. Please generate and scan the QR code first.'
        });
      }

      // Get user's instance for message history
      const instance = await storage.getInstanceByUserId(authReq.user.userId);
      if (!instance) {
        return res.status(400).json({
          success: false,
          error: 'No WhatsApp instance found for user'
        });
      }

      let successCount = 0;
      let failureCount = 0;
      const errors: string[] = [];

      // Rate limiting: Send messages in batches of 10 every 30 seconds
      const BATCH_SIZE = 10;
      const BATCH_DELAY_MS = 30000; // 30 seconds
      
      console.log(`📤 Starting bulk message send to ${recipients.length} recipients (batches of ${BATCH_SIZE} every ${BATCH_DELAY_MS/1000}s)`);

      // Process recipients in batches
      for (let batchIndex = 0; batchIndex < recipients.length; batchIndex += BATCH_SIZE) {
        const batch = recipients.slice(batchIndex, batchIndex + BATCH_SIZE);
        const batchNumber = Math.floor(batchIndex / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(recipients.length / BATCH_SIZE);
        
        console.log(`📤 Processing batch ${batchNumber}/${totalBatches} (${batch.length} recipients)`);

        // Send messages in current batch
        for (const recipient of batch) {
          try {
            const phoneNumber = recipient.phone || recipient;
            if (!phoneNumber) {
              failureCount++;
              errors.push(`Invalid recipient: ${JSON.stringify(recipient)}`);
              continue;
            }

            // Send message via WhatsApp
            await whatsappService.sendMessage(authReq.user.userId, phoneNumber, message);
            
            // Create message history record
            await storage.createMessageHistory({
              userId: authReq.user.userId,
              instanceId: instance._id,
              recipient: phoneNumber,
              message: message,
              status: 'sent'
            });

            successCount++;
          } catch (error) {
            failureCount++;
            const errorMsg = `Failed to send to ${recipient.phone || recipient}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            errors.push(errorMsg);
            console.error(errorMsg);
          }
        }

        // Wait 30 seconds before next batch (except for the last batch)
        if (batchIndex + BATCH_SIZE < recipients.length) {
          console.log(`⏰ Waiting ${BATCH_DELAY_MS/1000} seconds before next batch to comply with WhatsApp rate limits...`);
          await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
        }
      }

      // Update API key usage statistics (add usage count)
      const activeApiKey = await storage.getActiveApiKeyByUserId(authReq.user.userId);
      if (activeApiKey) {
        await storage.updateApiKey(activeApiKey._id, {
          creditsUsed: (activeApiKey.creditsUsed || 0) + successCount,
          lastUsedAt: new Date()
        });
      }

      // Update user's last activity
      await storage.updateUser(authReq.user.userId, {
        lastLoginAt: new Date()
      });

      console.log('✅ Bulk message send complete:', {
        userId: authReq.user.userId,
        totalRecipients: recipients.length,
        successCount,
        failureCount,
        timestamp: new Date().toISOString()
      });

      res.setHeader('Content-Type', 'application/json');
      res.json({
        success: successCount > 0,
        totalRecipients: recipients.length,
        successCount,
        failureCount,
        errors: errors.length > 0 ? errors : undefined
      });
      
    } catch (error) {
      console.error('Bulk message send error:', error);
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({
        success: false,
        totalRecipients: 0,
        successCount: 0,
        failureCount: 0,
        errors: ['Failed to send bulk messages: ' + (error instanceof Error ? error.message : 'Unknown error')]
      });
    }
  });

  // Send message to all system recipients endpoint
  app.post('/api/dashboard/send-to-system-recipients', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { message } = req.body;
    
    try {
      if (!message || typeof message !== 'string' || message.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Message is required and must be a non-empty string'
        });
      }

      // Check if WhatsApp is connected
      const status = await whatsappService.getSessionStatus(authReq.user.userId);
      if (!status.isConnected) {
        return res.status(400).json({
          success: false,
          error: 'WhatsApp is not connected. Please generate and scan the QR code first.'
        });
      }

      // Get all system recipients (unique phone numbers from message history)
      const systemRecipients = await storage.getSystemRecipients(authReq.user.userId);
      
      if (systemRecipients.length === 0) {
        return res.status(200).json({
          success: true,
          totalRecipients: 0,
          successCount: 0,
          failureCount: 0,
          message: 'No system recipients found'
        });
      }

      // Get user's instance for message history
      const instance = await storage.getInstanceByUserId(authReq.user.userId);
      if (!instance) {
        return res.status(400).json({
          success: false,
          error: 'No WhatsApp instance found for user'
        });
      }

      let successCount = 0;
      let failureCount = 0;
      const errors: string[] = [];

      // Rate limiting: Send messages in batches of 10 every 30 seconds
      const BATCH_SIZE = 10;
      const BATCH_DELAY_MS = 30000; // 30 seconds
      
      console.log(`📤 Starting system broadcast to ${systemRecipients.length} recipients (batches of ${BATCH_SIZE} every ${BATCH_DELAY_MS/1000}s)`);

      // Process recipients in batches
      for (let batchIndex = 0; batchIndex < systemRecipients.length; batchIndex += BATCH_SIZE) {
        const batch = systemRecipients.slice(batchIndex, batchIndex + BATCH_SIZE);
        const batchNumber = Math.floor(batchIndex / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(systemRecipients.length / BATCH_SIZE);
        
        console.log(`📤 Processing batch ${batchNumber}/${totalBatches} (${batch.length} recipients)`);

        // Send messages in current batch
        for (const recipient of batch) {
          try {
            // Send message via WhatsApp
            await whatsappService.sendMessage(authReq.user.userId, recipient.phoneNumber, message);
            
            // Create message history record
            await storage.createMessageHistory({
              userId: authReq.user.userId,
              instanceId: instance._id,
              recipient: recipient.phoneNumber,
              message: message,
              status: 'sent'
            });

            successCount++;
          } catch (error) {
            failureCount++;
            const errorMsg = `Failed to send to ${recipient.phoneNumber}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            errors.push(errorMsg);
            console.error(errorMsg);
          }
        }

        // Wait 30 seconds before next batch (except for the last batch)
        if (batchIndex + BATCH_SIZE < systemRecipients.length) {
          console.log(`⏰ Waiting ${BATCH_DELAY_MS/1000} seconds before next batch to comply with WhatsApp rate limits...`);
          await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
        }
      }

      // Update API key usage statistics (add usage count)
      const activeApiKey = await storage.getActiveApiKeyByUserId(authReq.user.userId);
      if (activeApiKey) {
        await storage.updateApiKey(activeApiKey._id, {
          creditsUsed: (activeApiKey.creditsUsed || 0) + successCount,
          lastUsedAt: new Date()
        });
      }

      // Update user's last activity
      await storage.updateUser(authReq.user.userId, {
        lastLoginAt: new Date()
      });

      console.log('✅ System broadcast complete:', {
        userId: authReq.user.userId,
        totalRecipients: systemRecipients.length,
        successCount,
        failureCount,
        timestamp: new Date().toISOString()
      });

      res.setHeader('Content-Type', 'application/json');
      res.json({
        success: successCount > 0,
        totalRecipients: systemRecipients.length,
        successCount,
        failureCount,
        errors: errors.length > 0 ? errors : undefined
      });
      
    } catch (error) {
      console.error('System broadcast error:', error);
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({
        success: false,
        totalRecipients: 0,
        successCount: 0,
        failureCount: 0,
        errors: ['Failed to send system broadcast: ' + (error instanceof Error ? error.message : 'Unknown error')]
      });
    }
  });

  // Get system recipients endpoint  
  app.get('/api/dashboard/system-recipients', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const systemRecipients = await storage.getSystemRecipients(authReq.user.userId);
      res.json(systemRecipients);
    } catch (error) {
      console.error('System recipients fetch error:', error);
      res.status(500).json({ message: 'Failed to fetch system recipients' });
    }
  });

  // Convert account to trial (for fixing stuck accounts)
  app.post('/api/subscription/convert-to-trial', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const trialSubscription = await subscriptionService.convertToTrial(authReq.user.userId);
      console.log('✅ Converted account to trial for user:', authReq.user.userId);
      res.json({ 
        message: 'Account converted to trial successfully',
        subscription: trialSubscription
      });
    } catch (error: any) {
      console.error('Convert to trial error:', error);
      res.status(500).json({ message: 'Failed to convert account: ' + error.message });
    }
  });

  // Trial route for free trial users to start their 3-day trial
  app.post('/api/whatsapp/start-free-trial', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const { phoneNumber } = req.body;
    
    try {
      if (!phoneNumber) {
        return res.status(400).json({ message: 'Phone number is required for trial registration' });
      }

      // Check if phone number has already used free trial
      const hasUsedTrial = await storage.checkFreeTrialUsed(phoneNumber);
      if (hasUsedTrial) {
        return res.status(403).json({ 
          message: 'This phone number has already used the free trial. Please choose a paid plan.' 
        });
      }

      // Check if user already has a subscription
      const existingSubscription = await storage.getSubscriptionByUserId(authReq.user.userId);
      if (existingSubscription) {
        return res.status(400).json({ 
          message: 'You already have an active subscription.' 
        });
      }

      // Create trial subscription
      const trialPlan = {
        name: 'Free Trial',
        price: 0,
        instances: 1,
        duration: 3,
        features: ['WhatsApp API Integration', 'QR Code Authentication', '3-Day Trial']
      };

      const subscription = await storage.createSubscription({
        userId: authReq.user.userId,
        plan: trialPlan,
        status: 'trial',
        startDate: new Date(),
        endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days
      });

      // Create instance for trial user
      const instanceId = `trial_instance_${authReq.user.userId}_${Date.now()}`;
      await storage.createInstance({ 
        userId: authReq.user.userId, 
        instanceId
      });

      // Get or create permanent API key for the trial user
      const { apiKey, key, isNew } = await storage.getOrCreatePermanentApiKey(authReq.user.userId);

      // Record free trial usage
      await storage.recordFreeTrialUsage(phoneNumber, authReq.user.userId);

      res.json({
        success: true,
        message: 'Free trial started successfully! You can now generate QR code to connect WhatsApp.',
        subscription: {
          plan: trialPlan.name,
          status: 'trial',
          endDate: subscription.endDate
        },
        apiKey: key
      });

    } catch (error) {
      console.error('Free trial start error:', error);
      res.status(500).json({ message: 'Failed to start free trial' });
    }
  });

  // Subscription and payment routes
  app.get('/api/subscription/plans', async (req, res) => {
    try {
      const plans = subscriptionService.getAvailablePlans();
      res.json({ plans });
    } catch (error) {
      console.error('Failed to get subscription plans:', error);
      res.status(500).json({ message: 'Failed to get subscription plans' });
    }
  });

  app.get('/api/subscription/current', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      console.log('🔍 Getting subscription for user:', authReq.user.userId);
      const subscription = await subscriptionService.getUserSubscription(authReq.user.userId);
      console.log('📋 Found subscription:', subscription ? 'YES' : 'NO');
      
      if (!subscription) {
        console.log('❌ No active subscription found');
        return res.json({ subscription: null });
      }

      console.log('📊 Subscription details:');
      console.log('   Status:', subscription.status);
      console.log('   Plan:', subscription.plan?.name);
      console.log('   Start:', subscription.startDate);
      console.log('   End:', subscription.endDate);

      const remainingDays = subscriptionService.getRemainingDays(subscription);
      const instanceLimits = await subscriptionService.canAddInstance(authReq.user.userId);

      console.log('⏰ Remaining days calculated:', remainingDays);

      res.json({
        subscription: {
          ...subscription.toObject(),
          remainingDays,
          instanceLimits
        }
      });
    } catch (error) {
      console.error('Failed to get current subscription:', error);
      res.status(500).json({ message: 'Failed to get subscription details' });
    }
  });

  // Fix user subscription to proper trial (temporary endpoint)
  app.post('/api/subscription/convert-to-trial', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      console.log('🔄 Converting subscription to trial for user:', authReq.user.userId);
      
      // Find current subscription
      const { Subscription } = require('@shared/schema');
      const currentSub = await Subscription.findOne({ 
        userId: authReq.user.userId, 
        status: { $in: ['active', 'trial'] } 
      });

      console.log('📋 Current subscription found:', currentSub ? 'YES' : 'NO');
      if (currentSub) {
        console.log('   Current plan:', currentSub.plan?.name);
        console.log('   Current status:', currentSub.status);
      }

      if (currentSub) {
        // Convert to trial
        const trialPlan = subscriptionService.getAvailablePlans().trial;
        const trialStartDate = new Date();
        const trialEndDate = new Date(trialStartDate.getTime() + (trialPlan?.duration || 3) * 24 * 60 * 60 * 1000);

        currentSub.plan = trialPlan;
        currentSub.status = 'trial';
        currentSub.startDate = trialStartDate;
        currentSub.endDate = trialEndDate;
        
        await currentSub.save();
        
        console.log('✅ Successfully converted subscription to trial:');
        console.log('   User ID:', authReq.user.userId);
        console.log('   Plan:', trialPlan?.name);
        console.log('   Duration:', trialPlan?.duration, 'days');
        console.log('   Start Date:', trialStartDate);
        console.log('   End Date:', trialEndDate);

        res.json({ 
          success: true, 
          message: 'Converted to trial subscription',
          trial: {
            plan: trialPlan?.name,
            duration: trialPlan?.duration,
            startDate: trialStartDate,
            endDate: trialEndDate
          }
        });
      } else {
        console.log('❌ No subscription found to convert');
        res.status(404).json({ message: 'No subscription found' });
      }
    } catch (error) {
      console.error('❌ Failed to convert to trial:', error);
      res.status(500).json({ message: 'Failed to convert subscription', error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.post('/api/payments/initiate-mpesa', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const { phoneNumber, planName } = req.body;

      if (!phoneNumber || !planName) {
        return res.status(400).json({ message: 'Phone number and plan name are required' });
      }

      const result = await subscriptionService.initiatePayment(
        authReq.user.userId,
        planName.toLowerCase(),
        phoneNumber
      );

      res.json({
        success: true,
        checkoutRequestID: result.checkoutRequestId,
        merchantRequestID: result.merchantRequestId,
        message: 'STK push initiated successfully. Check your phone for the payment prompt.'
      });

    } catch (error) {
      console.error('M-Pesa initiation error:', error);
      res.status(400).json({ 
        message: error instanceof Error ? error.message : 'Failed to initiate M-Pesa payment' 
      });
    }
  });

  app.get('/api/payments/status/:checkoutRequestID', authenticateToken, async (req, res) => {
    const { checkoutRequestID } = req.params;
    
    try {
      const result = await subscriptionService.checkPaymentStatus(checkoutRequestID);
      
      res.json({
        status: result.payment.status,
        message: result.payment.status === 'success' 
          ? 'Payment completed successfully' 
          : result.payment.status === 'failed'
          ? result.payment.failureReason || 'Payment failed'
          : 'Payment is still pending',
        mpesaDetails: result.mpesaStatus
      });

    } catch (error) {
      console.error('Payment status check error:', error);
      res.status(404).json({ 
        status: 'not_found', 
        message: 'Payment not found or status unavailable' 
      });
    }
  });

  // M-Pesa callback endpoint
  app.post('/api/payments/mpesa/callback', async (req, res) => {
    try {
      console.log('M-Pesa callback received:', JSON.stringify(req.body, null, 2));
      
      await subscriptionService.processPaymentCallback(req.body);
      
      // Always respond with success to M-Pesa
      res.json({ 
        ResultCode: 0, 
        ResultDesc: 'Success' 
      });

    } catch (error) {
      console.error('M-Pesa callback processing error:', error);
      
      // Still respond with success to avoid retries
      res.json({ 
        ResultCode: 0, 
        ResultDesc: 'Success' 
      });
    }
  });

  // Public API endpoint for sending messages - uses simple hex API keys (alternative route)
  app.post('/api/whatsapp/send', 
    rateLimitMiddleware, // Add advanced rate limiting middleware
    authenticateApiKey,
    async (req, res) => {
      const authReq = req as AuthenticatedRequest;
      
      try {
        const validatedData = apiSendMessageSchema.parse(req.body);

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
          // Use advanced rate limiting system
          const result = await apiRateLimiter.checkRateLimit(
            req,
            authReq.user.userId,
            validatedData.to,
            validatedData.message
          );

          // Update message status
          await storage.updateMessageStatus(
            messageEntry._id,
            result.queued ? 'queued' : 'sent',
            result.messageId || 'queued'
          );

          // Update API key usage statistics and user activity
          const activeApiKey = await storage.getApiKeyById((req as any).apiKeyId);
          if (activeApiKey) {
            await storage.updateApiKey((req as any).apiKeyId, {
              creditsUsed: (activeApiKey.creditsUsed || 0) + 1,
              lastUsedAt: new Date()
            });
          }

          console.log('✅ WhatsApp message sent via API:', {
            messageId: result.messageId,
            userId: authReq.user.userId,
            recipient: validatedData.to,
          });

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
            sendError instanceof Error ? sendError.message : String(sendError)
          );

          console.error('Failed to send WhatsApp message:', sendError);
          res.status(500).json({
            success: false,
            error: sendError instanceof Error ? sendError.message : 'Failed to send message',
          });
        }
      } catch (validationError) {
        console.error('Message validation error:', validationError);
        res.status(400).json({
          success: false,
          error: 'Invalid request format. Expected: { "to": "254...", "message": "..." }',
        });
      }
    });

  // Ultra-flexible API endpoint - NO HEADERS REQUIRED! API key can be anywhere
  app.all('/api/send-message', 
    apiRateLimit.middleware(),
    async (req, res) => {
      console.log('🌍 ULTRA-FLEXIBLE API - NO HEADERS REQUIRED:');
      console.log(`   → Method: ${req.method}`);
      console.log(`   → Headers: ${JSON.stringify(req.headers, null, 2)}`);
      console.log(`   → Raw Body: ${JSON.stringify(req.body)}`);
      console.log(`   → Query: ${JSON.stringify(req.query)}`);
      console.log(`   → Content-Type: ${req.get('content-type')}`);
      
      // Try to extract data from various sources
      let requestData = req.body;
      
      // If body is string, try to parse as JSON
      if (typeof requestData === 'string') {
        try {
          requestData = JSON.parse(requestData);
        } catch (e) {
          console.log('Body is not JSON, treating as text');
        }
      }
      
      // Merge query parameters with body data
      requestData = { ...requestData, ...req.query };
      
      console.log(`   → Merged Data: ${JSON.stringify(requestData)}`);
      
      // Extract API key from multiple sources (NO HEADERS REQUIRED!)
      let apiKey = requestData.api_key || 
                   requestData.apikey || 
                   requestData.key || 
                   requestData.token ||
                   req.headers['x-api-key'] ||
                   req.headers['authorization']?.replace('Bearer ', '');
      
      console.log(`   → API Key Found: ${apiKey ? 'YES' : 'NO'}`);
      
      if (!apiKey) {
        return res.status(401).json({
          success: false,
          error: 'API key required. Include it as: api_key, apikey, key, or token in body/query, or X-API-Key header'
        });
      }
      
      // Authenticate the API key manually
      let authenticatedUser;
      try {
        const apiKeyData = await storage.getApiKeyByValue(apiKey);
        if (!apiKeyData) {
          return res.status(401).json({
            success: false,
            error: 'Invalid API key'
          });
        }
        
        const user = await storage.getUserById(apiKeyData.userId);
        if (!user) {
          return res.status(401).json({
            success: false,
            error: 'User not found'
          });
        }
        
        authenticatedUser = user;
        console.log(`   → User Authenticated: ${user.email}`);
      } catch (error) {
        return res.status(401).json({
          success: false,
          error: 'Authentication failed'
        });
      }
      
      try {
        // Flexible validation - try to extract to and message from various formats
        let to = requestData.to || requestData.phone || requestData.number || requestData.recipient;
        let message = requestData.message || requestData.text || requestData.msg || requestData.body;
        
        console.log(`   → Extracted TO: ${to}`);
        console.log(`   → Extracted MESSAGE: ${message}`);
        
        if (!to || !message) {
          return res.status(400).json({
            success: false,
            error: 'Missing required fields. Need "to" (phone number) and "message" (text). API key can be: api_key/apikey/key/token in body/query'
          });
        }
        
        const validatedData = { to: String(to), message: String(message) };

        // Get user's instance to log the message
        const instance = await storage.getInstanceByUserId(authenticatedUser._id);
        if (!instance) {
          return res.status(400).json({ 
            success: false, 
            error: 'No active WhatsApp instance found' 
          });
        }
        
        // Find the API key data for logging
        const apiKeyData = await storage.getApiKeyByValue(apiKey);
        
        // Create message history entry
        const messageEntry = await storage.createMessageHistory({
          userId: authenticatedUser._id,
          instanceId: instance._id,
          apiKeyId: apiKeyData!._id,
          recipient: validatedData.to,
          message: validatedData.message,
          status: 'pending',
        });

        try {
          // Send the message
          const result = await whatsappService.sendMessage(
            authenticatedUser._id,
            validatedData.to,
            validatedData.message
          );

          // Update message status
          await storage.updateMessageStatus(
            messageEntry._id,
            'sent',
            result.messageId
          );

          // Update API key usage statistics and user activity
          if (apiKeyData) {
            await storage.updateApiKey(apiKeyData._id, {
              creditsUsed: (apiKeyData.creditsUsed || 0) + 1,
              lastUsedAt: new Date()
            });
          }

          // Update user's last activity
          await storage.updateUser(authenticatedUser._id, {
            lastLoginAt: new Date()
          });

          console.log('✅ ULTRA-FLEXIBLE API message sent - NO HEADERS REQUIRED:', {
            messageId: result.messageId,
            userId: authenticatedUser._id,
            recipient: validatedData.to,
            source: 'Ultra-flexible API - NO headers required',
            timestamp: new Date().toISOString()
          });

          return res.json({
            success: true,
            messageId: result.messageId,
            status: 'sent',
            to: validatedData.to,
            message: validatedData.message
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

  // Ultra-flexible external API endpoint - accepts any format with API key anywhere
  app.post('/api/v1/send', 
    rateLimitMiddleware,
    authenticateApiKey,
    async (req, res) => {
      const authReq = req as AuthenticatedRequest;
      
      try {
        // Extract data from anywhere in the request
        const { to, message, phone, text, recipient, msg } = req.body;
        const phoneNumber = to || phone || recipient;
        const messageText = message || text || msg;

        if (!phoneNumber || !messageText) {
          return res.status(400).json({
            success: false,
            error: 'Phone number and message are required',
            hint: 'Use "to"/"phone"/"recipient" for phone number and "message"/"text"/"msg" for message content'
          });
        }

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
          recipient: phoneNumber,
          message: messageText,
          status: 'pending',
        });

        try {
          // Use advanced rate limiting system
          const result = await apiRateLimiter.checkRateLimit(
            req,
            authReq.user.userId,
            phoneNumber,
            messageText
          );

          // Update message status
          await storage.updateMessageStatus(
            messageEntry._id,
            result.queued ? 'queued' : 'sent',
            result.messageId || 'queued'
          );

          // Update API key usage statistics and user activity
          const activeApiKey = await storage.getApiKeyById((req as any).apiKeyId);
          if (activeApiKey) {
            await storage.updateApiKey(activeApiKey._id, {
              creditsUsed: (activeApiKey.creditsUsed || 0) + 1,
              lastUsedAt: new Date()
            });
          }

          await storage.updateUser(authReq.user.userId, {
            lastLoginAt: new Date()
          });

          const queueStatus = apiRateLimiter.getQueueStatus(req);

          res.json({
            success: true,
            messageId: result.messageId,
            status: result.queued ? 'queued' : 'sent',
            queue: {
              size: queueStatus.queueSize,
              estimatedWaitTime: queueStatus.estimatedWaitTime
            }
          });

        } catch (error) {
          console.error('API v1 message send error:', error);
          
          // Update message status to failed
          await storage.updateMessageStatus(
            messageEntry._id,
            'failed',
            undefined,
            error instanceof Error ? error.message : 'Unknown error'
          );

          return res.status(500).json({
            success: false,
            error: 'Failed to send message: ' + (error instanceof Error ? error.message : 'Unknown error')
          });
        }

      } catch (error) {
        console.error('API v1 validation or database error:', error);
        return res.status(400).json({
          success: false,
          error: error instanceof Error ? error.message : 'Invalid request'
        });
      }
    }
  );

  // API rate limiting status endpoint
  app.get('/api/v1/status', 
    rateLimitMiddleware,
    authenticateApiKey,
    async (req, res) => {
      try {
        const stats = apiRateLimiter.getSenderStats(req);
        
        res.json({
          success: true,
          rateLimiting: {
            senderKey: stats.senderKey.startsWith('api:') ? 'API Key' : 'IP Address',
            currentWindow: {
              messagesSent: stats.currentWindow.messageCount,
              maxMessages: stats.currentWindow.maxMessages,
              windowDuration: `${stats.currentWindow.windowDuration / 1000}s`,
              windowResetTime: new Date(stats.currentWindow.windowStart + stats.currentWindow.windowDuration).toISOString()
            },
            queue: {
              size: stats.queue.size,
              estimatedWaitTime: `${stats.queue.estimatedWaitTime / 1000}s`
            },
            lastMessageSent: stats.lastSentTime > 0 ? new Date(stats.lastSentTime).toISOString() : null
          }
        });
      } catch (error) {
        console.error('API status error:', error);
        res.status(500).json({
          success: false,
          error: 'Failed to get rate limiting status'
        });
      }
    }
  );

  const httpServer = createServer(app);
  return httpServer;
}
