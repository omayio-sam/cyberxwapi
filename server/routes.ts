import type { Express } from "express";
import { createServer, type Server } from "http";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import { AuthService } from "./services/auth";
import { whatsappService } from "./services/whatsapp";
import { darajaService } from "./services/daraja";
import { authenticateToken, authenticateApiKey, AuthenticatedRequest } from "./middleware/auth";
import { generalRateLimit, authRateLimit, apiRateLimit } from "./middleware/rateLimit";
import { 
  loginSchema, 
  registerSchema, 
  sendMessageSchema,
  updateUserSettingsSchema,
  type LoginRequest,
  type RegisterRequest,
  type SendMessageRequest,
  type UserSettingsRequest,
  mpesaPaymentSchema,
  type MpesaPaymentRequest
} from "@shared/schema";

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

      // Don't auto-generate API key - user must have valid subscription first

      // Don't auto-create instances or subscriptions - user must choose a plan first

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
            
            console.log('✅ Auto-detected live WhatsApp session - created instance:', autoInstanceId);
          } else {
            // Update existing instance status to connected if it's not already
            const firstInstance = existingInstances[0];
            if (!firstInstance.isConnected) {
              await storage.updateInstance(firstInstance._id, {
                isConnected: true,
                phoneNumber: liveSessionStatus.phoneNumber || undefined
              });
              console.log('✅ Auto-updated instance status to connected:', firstInstance.instanceId);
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
      const qrCode = await whatsappService.initializeSession(authReq.user.userId);
      res.json({ qrCode });
    } catch (error) {
      console.error('QR generation error:', error);
      res.status(500).json({ message: 'Failed to generate QR code' });
    }
  });

  // Get instances for authenticated user
  app.get('/api/whatsapp/instances', authenticateToken, checkSubscription, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const subscription = (req as any).subscription;
    
    try {
      const instances = await storage.getInstancesByUserId(authReq.user.userId);
      const instancesWithStatus = await Promise.all(
        instances.map(async (instance) => {
          const statusInfo = await whatsappService.getSessionStatus(authReq.user.userId);
          return {
            id: instance._id,
            instanceId: instance.instanceId,
            phoneNumber: statusInfo.phoneNumber || 'Not connected',
            status: statusInfo.isConnected ? 'connected' : 'disconnected',
            lastConnected: statusInfo.isConnected ? new Date().toISOString() : undefined,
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

      const instanceId = `instance_${authReq.user.userId}_${Date.now()}`;
      const instance = await storage.createInstance({ 
        userId: authReq.user.userId, 
        instanceId
      });

      console.log('Created new instance:', instanceId, 'for user:', authReq.user.userId);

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
      await storage.deleteInstance(instanceId);
      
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
      await storage.deleteInstance(instanceId);
      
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
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 100);
    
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

      // Create message history record
      await storage.createMessageHistory({
        userId: authReq.user.userId,
        instanceId: instance._id,
        recipient: to,
        message: message,
        status: 'sent'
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

      // Generate API key for the trial user
      const { key, hash, prefix } = AuthService.generateApiKey();
      await storage.createApiKey({
        userId: authReq.user.userId,
        keyHash: hash,
        keyPrefix: prefix,
      });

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

  // Payment routes
  app.post('/api/payments/initiate-mpesa', authenticateToken, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      const validatedData = mpesaPaymentSchema.parse(req.body) as MpesaPaymentRequest;

      // Check if phone number has already used free trial
      const hasUsedTrial = await storage.checkFreeTrialUsed(validatedData.phoneNumber);
      
      // Create payment record
      const payment = await storage.createPayment({
        userId: authReq.user.userId,
        amount: validatedData.amount,
        phoneNumber: validatedData.phoneNumber,
        paymentMethod: 'mpesa',
        status: 'pending',
        metadata: {
          planName: validatedData.planName,
          hasUsedTrial
        }
      });

      // Initiate STK push
      const callbackUrl = `${req.protocol}://${req.get('host')}/api/payments/mpesa-callback`;
      const stkResult = await darajaService.initiateSTKPush({
        phoneNumber: validatedData.phoneNumber,
        amount: validatedData.amount,
        accountReference: payment._id,
        transactionDesc: `Payment for ${validatedData.planName} plan`,
        callbackUrl
      });

      // Update payment with transaction details
      await storage.updatePayment(payment._id, {
        transactionId: stkResult.CheckoutRequestID,
        metadata: {
          ...payment.metadata,
          merchantRequestID: stkResult.MerchantRequestID,
          checkoutRequestID: stkResult.CheckoutRequestID
        }
      });

      res.json({
        success: true,
        checkoutRequestID: stkResult.CheckoutRequestID,
        message: 'STK push initiated successfully'
      });

    } catch (error) {
      console.error('M-Pesa initiation error:', error);
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Failed to initiate M-Pesa payment' });
      }
    }
  });

  app.get('/api/payments/status/:checkoutRequestID', authenticateToken, async (req, res) => {
    const { checkoutRequestID } = req.params;
    
    try {
      const payment = await storage.getPaymentByTransactionId(checkoutRequestID);
      if (!payment) {
        return res.status(404).json({ 
          status: 'not_found', 
          message: 'Payment not found' 
        });
      }

      // If payment is already completed, return status
      if (payment.status === 'success' || payment.status === 'failed') {
        return res.json({
          status: payment.status,
          message: payment.status === 'success' ? 'Payment completed' : payment.failureReason
        });
      }

      // Query M-Pesa API for current status
      try {
        const stkResult = await darajaService.querySTKStatus({ checkoutRequestID });
        
        let status = 'pending';
        let message = 'Payment is still pending';
        
        if (stkResult.ResultCode === '0') {
          status = 'success';
          message = 'Payment completed successfully';
          
          // Update payment status
          await storage.updatePayment(payment._id, {
            status: 'success',
            mpesaReceiptNumber: stkResult.ResultDesc || ''
          });
          
        } else if (stkResult.ResultCode && stkResult.ResultCode !== '0') {
          status = 'failed';
          message = stkResult.ResultDesc || 'Payment failed';
          
          // Update payment status
          await storage.updatePayment(payment._id, {
            status: 'failed',
            failureReason: message
          });
        }

        res.json({ status, message });
        
      } catch (stkError) {
        // STK query failed, but payment record exists
        res.json({
          status: 'pending',
          message: 'Payment is being processed'
        });
      }

    } catch (error) {
      console.error('Payment status check error:', error);
      res.status(500).json({ 
        status: 'error', 
        message: 'Failed to check payment status' 
      });
    }
  });

  // M-Pesa callback endpoint
  app.post('/api/payments/mpesa-callback', async (req, res) => {
    try {
      console.log('M-Pesa callback received:', JSON.stringify(req.body, null, 2));
      
      const { stkCallback } = req.body;
      if (!stkCallback) {
        return res.status(400).json({ message: 'Invalid callback format' });
      }

      const checkoutRequestID = stkCallback.CheckoutRequestID;
      const resultCode = stkCallback.ResultCode;
      const resultDesc = stkCallback.ResultDesc;

      // Find payment by transaction ID
      const payment = await storage.getPaymentByTransactionId(checkoutRequestID);
      if (!payment) {
        console.log('Payment not found for CheckoutRequestID:', checkoutRequestID);
        return res.status(404).json({ message: 'Payment not found' });
      }

      if (resultCode === 0) {
        // Payment successful
        const callbackMetadata = stkCallback.CallbackMetadata;
        const mpesaReceiptNumber = callbackMetadata?.Item?.find(
          (item: any) => item.Name === 'MpesaReceiptNumber'
        )?.Value || '';

        // Update payment status
        await storage.updatePayment(payment._id, {
          status: 'success',
          mpesaReceiptNumber
        });

        // Create/update subscription
        const planDetails = getPlanDetails(payment.metadata?.planName || '');
        if (planDetails) {
          const subscription = await storage.createSubscription({
            userId: payment.userId,
            plan: planDetails,
            status: 'active',
            startDate: new Date(),
            endDate: new Date(Date.now() + planDetails.duration * 24 * 60 * 60 * 1000),
            paymentId: payment._id
          });

          // Auto-create an instance and API key for the new subscriber
          // For trial users, only create one instance. For paid users, respect their plan limit.
          const existingInstanceCount = await storage.getInstanceCountByUserId(payment.userId);
          const maxInstances = planDetails.instances;
          
          if (existingInstanceCount < maxInstances) {
            const instanceId = `instance_${payment.userId}_${Date.now()}`;
            await storage.createInstance({ 
              userId: payment.userId, 
              instanceId
            });
          }
          
          // Generate API key for the user
          const { key, hash, prefix } = AuthService.generateApiKey();
          await storage.createApiKey({
            userId: payment.userId,
            keyHash: hash,
            keyPrefix: prefix,
          });

          console.log('Subscription created with instance and API key:', subscription._id);
        }

        // Record free trial usage if applicable
        if (!payment.metadata?.hasUsedTrial) {
          await storage.recordFreeTrialUsage(payment.phoneNumber, payment.userId);
        }

      } else {
        // Payment failed
        await storage.updatePayment(payment._id, {
          status: 'failed',
          failureReason: resultDesc || 'Payment failed'
        });
      }

      res.status(200).json({ message: 'Callback processed successfully' });
      
    } catch (error) {
      console.error('M-Pesa callback processing error:', error);
      res.status(500).json({ message: 'Failed to process callback' });
    }
  });

  // Public API endpoint for sending messages - uses cyber-x formatted API keys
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

          // Update API key usage statistics and user activity
          const activeApiKey = await storage.getApiKeyById((req as any).apiKeyId);
          if (activeApiKey) {
            await storage.updateApiKey((req as any).apiKeyId, {
              creditsUsed: (activeApiKey.creditsUsed || 0) + 1,
              lastUsedAt: new Date()
            });
          }

          // Update user's last activity
          await storage.updateUser(authReq.user.userId, {
            lastLoginAt: new Date()
          });

          console.log('✅ External API message sent - System updated:', {
            messageId: result.messageId,
            userId: authReq.user.userId,
            recipient: validatedData.to,
            source: 'External API with cyber-x key',
            timestamp: new Date().toISOString()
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
