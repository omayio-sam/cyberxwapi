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
    
    // Try to find API key by comparing with stored hashes using bcrypt
    const allApiKeys = await storage.getAllApiKeys();
    let apiKeyData = null;
    
    for (const storedKey of allApiKeys) {
      try {
        const bcrypt = await import('bcryptjs');
        const isMatch = await bcrypt.default.compare(apiKey, storedKey.keyHash);
        if (isMatch) {
          apiKeyData = storedKey;
          break;
        }
      } catch (e) {
        // If bcrypt fails, try old SHA256 method for backwards compatibility
        const sha256Hash = AuthService.hashApiKey(apiKey);
        if (sha256Hash === storedKey.keyHash) {
          apiKeyData = storedKey;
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
