import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth';
import { storage } from '../storage';

export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  // Try to get token from cookies first, then from authorization header
  let token = (req as any).cookies?.accessToken;
  
  if (!token) {
    const authHeader = req.headers['authorization'];
    token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  }

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  const payload = AuthService.verifyAccessToken(token);
  if (!payload) {
    return res.status(403).json({ message: 'Invalid or expired token' });
  }

  (req as AuthenticatedRequest).user = payload;
  next();
}

export async function authenticateApiKey(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.body.apiKey || req.headers['x-api-key'] || req.headers['X-API-Key'];

  if (!apiKey) {
    return res.status(401).json({ 
      success: false, 
      error: 'API key required (provide in X-API-Key header or apiKey in body)' 
    });
  }

  try {
    console.log('Authenticating API key:', apiKey.substring(0, 10) + '...');
    
    // Get all API keys from storage
    const allApiKeys = await storage.getAllApiKeys();
    let apiKeyData = null;
    
    console.log(`Checking ${allApiKeys.length} API keys in database`);
    
    // Debug: log each API key details
    allApiKeys.forEach((key, index) => {
      console.log(`API Key ${index + 1}: prefix=${key.keyPrefix}, hasKeyValue=${!!key.keyValue}, isActive=${key.isActive}`);
    });
    
    for (const storedKey of allApiKeys) {
      // First, try direct keyValue match (for permanent API keys)
      if (storedKey.keyValue && storedKey.keyValue === apiKey) {
        console.log('Found API key by direct keyValue match');
        apiKeyData = storedKey;
        break;
      }
      
      // Then try bcrypt comparison (for hashed keys)
      try {
        const bcrypt = await import('bcryptjs');
        const isMatch = await bcrypt.default.compare(apiKey, storedKey.keyHash);
        if (isMatch) {
          console.log('Found API key by hash comparison');
          apiKeyData = storedKey;
          
          // Update the record with keyValue for future direct lookups
          await storage.updateApiKey(storedKey._id, { keyValue: apiKey });
          console.log('Updated API key record with keyValue for future use');
          break;
        }
      } catch (e) {
        // If bcrypt fails, try old SHA256 method for backwards compatibility
        const sha256Hash = AuthService.hashApiKey(apiKey);
        if (sha256Hash === storedKey.keyHash) {
          console.log('Found API key by SHA256 hash comparison');
          apiKeyData = storedKey;
          
          // Update the record with keyValue for future direct lookups
          await storage.updateApiKey(storedKey._id, { keyValue: apiKey });
          console.log('Updated API key record with keyValue for future use');
          break;
        }
      }
    }
    
    console.log('Found API key data:', apiKeyData ? 'Yes' : 'No');

    if (!apiKeyData) {
      return res.status(403).json({ 
        success: false, 
        error: 'Invalid API key' 
      });
    }

    // Check if API key is active
    if (!apiKeyData.isActive) {
      return res.status(403).json({ 
        success: false, 
        error: 'API key is inactive' 
      });
    }

    // Check credit limits
    if (apiKeyData.creditsUsed >= apiKeyData.creditsLimit) {
      return res.status(429).json({ 
        success: false, 
        error: 'Credit limit exceeded' 
      });
    }

    (req as AuthenticatedRequest).user = {
      userId: (apiKeyData as any).user._id,
      email: (apiKeyData as any).user.email,
    };

    // Store API key ID for usage tracking
    (req as any).apiKeyId = apiKeyData._id;

    next();
  } catch (error) {
    console.error('API key authentication error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Authentication failed' 
    });
  }
}
