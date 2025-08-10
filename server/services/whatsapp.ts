import * as baileys from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import QRCode from 'qrcode';
import { storage } from '../storage';
import path from 'path';
import fs from 'fs';

// Extract Baileys functions
const { makeWASocket, DisconnectReason, useMultiFileAuthState } = baileys;

// TypeScript interfaces for Baileys types
interface WASocket {
  ev: any;
  sendMessage: any;
  end: any;
}

interface WAMessage {
  key: any;
  message: any;
}

interface proto {
  WebMessageInfo: any;
}

interface WhatsAppSession {
  socket: WASocket | null;
  qr: string | null;
  isConnected: boolean;
  phoneNumber: string | null;
}

class WhatsAppService {
  private sessions: Map<string, WhatsAppSession> = new Map();
  private initialized = false;

  async initialize() {
    if (this.initialized) return;
    
    console.log('Initializing WhatsApp service...');
    
    // Only restore sessions that have valid credentials, no automatic QR generation
    try {
      const connectedInstances = await storage.getAllConnectedInstances();
      console.log(`Found ${connectedInstances.length} previously connected instances, attempting to restore only existing valid sessions...`);
      
      for (const instance of connectedInstances) {
        try {
          // Only attempt restore if we have session data - no QR generation
          if (instance.sessionData?.creds?.me) {
            await this.autoRestoreSession(instance.userId);
            console.log(`Auto-restored session for user: ${instance.userId}`);
          } else {
            console.log(`No valid session data for user ${instance.userId}, marking as disconnected (user must manually generate QR)`);
            await storage.updateInstance(instance._id, { 
              isConnected: false,
              qrCode: undefined 
            });
          }
        } catch (error) {
          console.log(`Could not auto-restore session for user ${instance.userId}, marking as disconnected`);
          await storage.updateInstance(instance._id, { 
            isConnected: false,
            qrCode: undefined 
          });
        }
      }
    } catch (error) {
      console.error('Error during WhatsApp service initialization:', error);
    }
    
    this.initialized = true;
    console.log('WhatsApp service initialization complete - existing sessions restored, no automatic QR generation');
  }

  async clearSession(userId: string): Promise<void> {
    console.log('Clearing WhatsApp session for user:', userId);
    
    // Close existing socket if any
    const existingSession = this.sessions.get(userId);
    if (existingSession?.socket) {
      try {
        existingSession.socket.end();
      } catch (e) {
        console.log('Ignoring socket end error:', e);
      }
    }
    
    // Remove from memory
    this.sessions.delete(userId);
    
    // Clear session files
    const sessionPath = this.getSessionPath(userId);
    if (fs.existsSync(sessionPath)) {
      try {
        const files = fs.readdirSync(sessionPath);
        files.forEach(file => {
          try {
            fs.unlinkSync(path.join(sessionPath, file));
            console.log('Deleted session file:', file);
          } catch (e) {
            console.log('Could not delete file:', file);
          }
        });
      } catch (e) {
        console.log('Could not read session directory');
      }
    }
    
    console.log('Session cleared for user:', userId);
  }

  private getSessionPath(userId: string): string {
    const sessionsDir = path.join(process.cwd(), 'sessions');
    if (!fs.existsSync(sessionsDir)) {
      fs.mkdirSync(sessionsDir, { recursive: true });
    }
    return path.join(sessionsDir, `session_${userId}`);
  }

  private async restoreSession(userId: string): Promise<void> {
    // Try to restore from MongoDB first
    const instance = await storage.getInstanceByUserId(userId);
    if (instance?.sessionData) {
      console.log(`Restoring session from MongoDB for user: ${userId}`);
      
      // Extract credentials from stored session data
      if (instance.sessionData.creds && instance.sessionData.creds.me) {
        this.sessions.set(userId, {
          socket: null,
          qr: null,
          isConnected: instance.isConnected,
          phoneNumber: instance.sessionData.creds.me.id?.split(':')[0] || instance.phoneNumber
        });
        console.log(`MongoDB session restored for user ${userId}`);
        return;
      }
    }
    
    // Fallback to filesystem if MongoDB doesn't have session data
    const sessionPath = this.getSessionPath(userId);
    const { state } = await useMultiFileAuthState(sessionPath);
    
    // Check if we have valid credentials
    if (!state.creds || !state.creds.me) {
      throw new Error('No valid credentials found');
    }
    
    // Store session data in MongoDB for future use
    if (instance) {
      await storage.updateInstance(instance._id, {
        sessionData: {
          creds: state.creds,
          keys: state.keys
        },
        phoneNumber: state.creds.me.id?.split(':')[0] || undefined
      });
      console.log(`Session data backed up to MongoDB for user ${userId}`);
    }
    
    // Don't actually connect the socket here, just mark that session exists
    this.sessions.set(userId, {
      socket: null,
      qr: null,
      isConnected: false,
      phoneNumber: state.creds.me.id?.split(':')[0] || null
    });
    
    console.log(`Session restored for user ${userId}`);
  }

  private async autoRestoreSession(userId: string): Promise<void> {
    // If there's already a session for this user, don't create another one
    if (this.sessions.has(userId)) {
      console.log(`Session already exists for user ${userId}, skipping auto-restore`);
      return;
    }
    
    console.log(`Auto-restoring WhatsApp session for user: ${userId}`);
    
    let instance = await storage.getInstanceByUserId(userId);
    let sessionData = null;
    let phoneNumber = null;
    
    // Try to restore from MongoDB first
    if (instance?.sessionData?.creds?.me) {
      console.log(`Using session data from MongoDB for user: ${userId}`);
      sessionData = instance.sessionData;
      phoneNumber = instance.sessionData.creds.me.id?.split(':')[0] || null;
    } else {
      // Fallback to filesystem if MongoDB doesn't have session data
      const sessionPath = this.getSessionPath(userId);
      
      // Check if session files exist
      if (!fs.existsSync(sessionPath)) {
        throw new Error('No session files found in filesystem or MongoDB');
      }
      
      const { state } = await useMultiFileAuthState(sessionPath);
      
      // Check if we have valid credentials
      if (!state.creds || !state.creds.me) {
        throw new Error('No valid credentials found');
      }
      
      sessionData = {
        creds: state.creds,
        keys: state.keys
      };
      phoneNumber = state.creds.me.id?.split(':')[0] || null;
      
      // Store in MongoDB for future use
      if (instance) {
        await storage.updateInstance(instance._id, {
          sessionData: sessionData,
          phoneNumber: phoneNumber || undefined
        });
        console.log(`Session data migrated to MongoDB for user: ${userId}`);
      }
    }
    
    // Set database status to connected
    if (instance) {
      await storage.updateInstance(instance._id, {
        isConnected: true,
        phoneNumber: phoneNumber || undefined,
        qrCode: undefined,
        qrExpiry: undefined,
        status: 'active',
        sessionData: sessionData, // Ensure session data is stored
        connectedAt: instance.connectedAt || new Date() // Keep existing timestamp or set new one
      });
      console.log(`Database status set to connected for user: ${userId}`);
    } else {
      // Create new instance for auto-restored connection
      console.log('Creating new instance for auto-restored WhatsApp connection');
      const newInstance = await storage.createInstance({
        userId: userId,
        instanceId: `whatsapp_${userId}`,
      });
      
      // Update the newly created instance with connection status
      if (newInstance) {
        await storage.updateInstance(newInstance._id, {
          isConnected: true,
          phoneNumber: phoneNumber || undefined,
          qrCode: undefined,
          qrExpiry: undefined,
          status: 'active',
          connectedAt: new Date() // Set connection timestamp for new instance
        });
      }
    }
    
    // Create custom auth state using MongoDB session data
    const customAuth = {
      creds: sessionData.creds,
      keys: sessionData.keys || {}
    };
    
    const socket = makeWASocket({
      auth: customAuth,
      printQRInTerminal: false,
      browser: ['CYBERX(API)', 'CYBERX(API)', 'Windows'],
    });
    
    // Immediately store session in memory as connected
    this.sessions.set(userId, {
      socket,
      qr: null,
      isConnected: true,
      phoneNumber: phoneNumber || null,
    });

    socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect } = update;

      if (connection === 'close') {
        const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
        console.log('Auto-restored connection closed, status code:', statusCode);
        
        // Only disconnect if user explicitly logged out or session was invalidated
        if (statusCode === DisconnectReason.loggedOut) {
          console.log('Auto-restored connection closed, user logged out');
          const instance = await storage.getInstanceByUserId(userId);
          if (instance) {
            await storage.updateInstance(instance._id, {
              isConnected: false,
              phoneNumber: undefined,
              sessionData: undefined,
            });
          }
          this.sessions.delete(userId);
        } else {
          // For other disconnection reasons (conflict, network issues), stay connected in database
          // but remove from memory to prevent duplicate connections
          console.log('Auto-restored connection closed due to:', statusCode, 'staying connected in database');
          this.sessions.delete(userId);
        }
      } else if (connection === 'open') {
        console.log('Auto-restored WhatsApp connection opened for user:', userId);
        
        const phoneNumber = socket.user?.id.split(':')[0] || null;
        
        // Update in-memory session FIRST for immediate response
        const memorySession = this.sessions.get(userId);
        if (memorySession) {
          memorySession.isConnected = true;
          memorySession.phoneNumber = phoneNumber || null;
          memorySession.qr = null;
        }
        
        // Update database with latest connection info or create new instance
        let instance = await storage.getInstanceByUserId(userId);
        if (instance) {
          await storage.updateInstance(instance._id, {
            isConnected: true,
            phoneNumber: phoneNumber || undefined,
            qrCode: undefined,
            qrExpiry: undefined,
            status: 'active',
          });
        } else {
          // Create new instance for auto-restored connection
          console.log('Creating new instance for auto-restored WhatsApp connection');
          const newInstance = await storage.createInstance({
            userId: userId,
            instanceId: `whatsapp_${userId}`,
          });
          
          // Update the newly created instance with connection status
          if (newInstance) {
            await storage.updateInstance(newInstance._id, {
              isConnected: true,
              phoneNumber: phoneNumber || undefined,
              qrCode: undefined,
              qrExpiry: undefined,
              status: 'active',
            });
          }
        }
      }
    });

    // Save credentials to MongoDB whenever they change
    socket.ev.on('creds.update', async (creds) => {
      console.log(`Updating credentials in MongoDB for user: ${userId}`);
      try {
        const instance = await storage.getInstanceByUserId(userId);
        if (instance) {
          await storage.updateInstance(instance._id, {
            sessionData: {
              creds: creds,
              keys: sessionData.keys || {}
            }
          });
          console.log(`Credentials updated in MongoDB for user: ${userId}`);
        }
      } catch (error) {
        console.error(`Error updating credentials for user ${userId}:`, error);
      }
    });
    
    console.log(`Auto-restore session established for user: ${userId}`);
  }

  async initializeSession(userId: string, usePairCode: boolean = false, phoneNumber?: string): Promise<{ qrCode?: string; pairCode?: string } | null> {
    // Ensure service is initialized
    await this.initialize();
    
    try {
      const sessionPath = this.getSessionPath(userId);
      const { state, saveCreds } = await useMultiFileAuthState(sessionPath);

      const socket = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        browser: ['CYBERX(API)', 'CYBERX(API)', 'Windows'],
        qrTimeout: 60000, // 60 seconds timeout for QR generation
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 10000,
        retryRequestDelayMs: 10000,
        generateHighQualityLinkPreview: true,
        patchMessageBeforeSending: (message) => {
          const requiresPatch = !!(
            message.buttonsMessage ||
            message.templateMessage ||
            message.listMessage
          );
          if (requiresPatch) {
            message = {
              viewOnceMessage: {
                message: {
                  messageContextInfo: {
                    deviceListMetadataVersion: 2,
                    deviceListMetadata: {},
                  },
                  ...message,
                },
              },
            };
          }
          return message;
        },
      });

      let qrCode: string | null = null;
      let pairCode: string | null = null;
      
      // Store session in memory immediately
      this.sessions.set(userId, {
        socket,
        qr: qrCode,
        isConnected: false,
        phoneNumber: null,
      });

      // Return a promise that resolves when QR code/pair code is generated or connection established
      return new Promise((resolve, reject) => {
        let codeGenerated = false; // Prevent multiple code generation
        
        // Set a timeout to return existing codes if available
        const timeout = setTimeout(() => {
          const session = this.sessions.get(userId);
          if (session && (session.qr || pairCode)) {
            resolve({ qrCode: session.qr || undefined, pairCode: pairCode || undefined });
          } else {
            resolve(null);
          }
        }, 8000); // Wait 8 seconds for code generation

        socket.ev.on('connection.update', async (update) => {
          const { connection, lastDisconnect, qr } = update;

          if (qr && !codeGenerated) {
            codeGenerated = true; // Prevent duplicate requests
            try {
              if (usePairCode && phoneNumber) {
                // Format phone number properly for WhatsApp pairing code request
                let formattedPhoneNumber = phoneNumber.replace(/\D/g, ''); // Remove non-digits
                
                // Remove leading + if present
                if (formattedPhoneNumber.startsWith('+')) {
                  formattedPhoneNumber = formattedPhoneNumber.substring(1);
                }
                
                // If starts with 0, replace with country code (254 for Kenya)
                if (formattedPhoneNumber.startsWith('0')) {
                  formattedPhoneNumber = '254' + formattedPhoneNumber.substring(1);
                }
                
                // Ensure it has country code (add 254 if missing and length suggests local number)
                if (!formattedPhoneNumber.startsWith('254') && formattedPhoneNumber.length === 9) {
                  formattedPhoneNumber = '254' + formattedPhoneNumber;
                }
                
                console.log('📞 Original phone:', phoneNumber, '→ Formatted for pairing:', formattedPhoneNumber);
                console.log('🔄 Requesting SINGLE pairing code from Baileys for:', formattedPhoneNumber);
                console.log('⚠️  IMPORTANT: WhatsApp will send notification to this number for device linking');
                
                // CRITICAL: Wait for socket to be fully ready before requesting pair code
                await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds for stability
                
                // Generate pair code from Baileys directly with properly formatted number
                try {
                  pairCode = await socket.requestPairingCode(formattedPhoneNumber);
                  console.log('✅ Pairing code generated by Baileys:', pairCode);
                  console.log('📱 WhatsApp should now send notification to phone:', formattedPhoneNumber);
                  console.log('🔔 User should check WhatsApp app for device linking notification');
                } catch (pairError) {
                  console.error('❌ Failed to request pairing code:', pairError);
                  throw new Error(`Failed to request pairing code: ${pairError instanceof Error ? pairError.message : 'Unknown error'}`);
                }
                
                // Store pair code in database with expiry (shorter window - pair codes expire quickly)
                const expiryTime = new Date(Date.now() + 2 * 60 * 1000); // 2 minutes instead of 5
                const instance = await storage.getInstanceByUserId(userId);
                if (instance) {
                  await storage.updateInstance(instance._id, {
                    pairCode,
                    pairCodeExpiry: expiryTime,
                    isConnected: false,
                  });
                }
                
                // Resolve the promise with the pair code
                clearTimeout(timeout);
                resolve({ pairCode });
              } else {
                // Generate QR code
                qrCode = await QRCode.toDataURL(qr);
                
                // Update in-memory session FIRST
                const session = this.sessions.get(userId);
                if (session) {
                  session.qr = qrCode;
                  session.isConnected = false; // Ensure we're marked as not connected while QR is active
                }
                
                // Store QR code in database with expiry
                const expiryTime = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
                const instance = await storage.getInstanceByUserId(userId);
                if (instance) {
                  await storage.updateInstance(instance._id, {
                    qrCode,
                    qrExpiry: expiryTime,
                    isConnected: false,
                  });
                }
                
                // Resolve the promise with the QR code
                clearTimeout(timeout);
                resolve({ qrCode });
              }
            } catch (error) {
              console.error('Error generating codes:', error);
              clearTimeout(timeout);
              reject(error);
            }
          }

          if (connection === 'close') {
            const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            
            if (shouldReconnect) {
              console.log('Connection closed, reconnecting...');
              setTimeout(() => this.initializeSession(userId, false), 3000);
            } else {
              console.log('Connection closed, user logged out');
              const instance = await storage.getInstanceByUserId(userId);
              if (instance) {
                await storage.updateInstance(instance._id, {
                  isConnected: false,
                  phoneNumber: undefined,
                  sessionData: undefined,
                });
              }
              this.sessions.delete(userId);
            }
          } else if (connection === 'open') {
            console.log('WhatsApp connection opened for user:', userId);
            
            const phoneNumber = socket.user?.id.split(':')[0] || null;
            const connectedAt = new Date(); // Record exact connection time
            
            // Update in-memory session FIRST for immediate response
            const session = this.sessions.get(userId);
            if (session) {
              session.isConnected = true;
              session.phoneNumber = phoneNumber || null;
              session.qr = null;
            }
            
            // Then update database status
            const instance = await storage.getInstanceByUserId(userId);
            if (instance) {
              await storage.updateInstance(instance._id, {
                isConnected: true,
                phoneNumber: phoneNumber || undefined,
                qrCode: undefined,
                qrExpiry: undefined,
                status: 'active',
                connectedAt: connectedAt, // Store exact connection timestamp
              });
            }
            
            // Clear timeout and resolve (connection successful)
            clearTimeout(timeout);
            resolve(null); // No QR needed since connected
          }
        });

        // Save credentials both to filesystem (Baileys requirement) and MongoDB (persistence)
        socket.ev.on('creds.update', async (creds) => {
          // Save to filesystem first (required by Baileys)
          saveCreds();
          
          // Then save to MongoDB for persistence across server restarts
          console.log(`Saving credentials to MongoDB for user: ${userId}`);
          try {
            const instance = await storage.getInstanceByUserId(userId);
            if (instance) {
              await storage.updateInstance(instance._id, {
                sessionData: {
                  creds: creds,
                  keys: instance.sessionData?.keys || {}
                }
              });
              console.log(`Credentials saved to MongoDB for user: ${userId}`);
            }
          } catch (error) {
            console.error(`Error saving credentials to MongoDB for user ${userId}:`, error);
          }
        });
      });
    } catch (error) {
      console.error('Error initializing WhatsApp session:', error);
      throw new Error('Failed to initialize WhatsApp session');
    }
  }

  async sendMessage(userId: string, to: string, message: string): Promise<{ messageId: string; success: boolean }> {
    // Ensure service is initialized
    await this.initialize();
    
    const session = this.sessions.get(userId);
    console.log('Send message - session exists:', !!session);
    console.log('Send message - socket exists:', !!session?.socket);
    console.log('Send message - isConnected:', session?.isConnected);
    console.log('Send message - attempting for userId:', userId, 'to:', to);
    
    if (!session || !session.socket || !session.isConnected) {
      // Update database status to reflect actual disconnection
      const dbSession = await storage.getInstanceByUserId(userId);
      if (dbSession && dbSession.isConnected) {
        console.log('Updating database to reflect disconnected status');
        await storage.updateInstance(dbSession._id, { isConnected: false });
      }
      console.log('WhatsApp session not connected for userId:', userId);
      console.log('Available sessions:', Array.from(this.sessions.keys()));
      throw new Error('WhatsApp session not connected');
    }

    try {
      // Format phone number for WhatsApp (international format)
      let formattedNumber = to.replace(/\D/g, '');
      
      // If number starts with '0', remove it and add country code
      if (formattedNumber.startsWith('0')) {
        formattedNumber = formattedNumber.substring(1);
      }
      
      // Add country code if not present
      if (!formattedNumber.startsWith('254') && formattedNumber.length === 9) {
        formattedNumber = '254' + formattedNumber;
      }
      
      const jid = `${formattedNumber}@s.whatsapp.net`;

      console.log('Sending message to JID:', jid, 'with message:', message);
      const sentMessage = await session.socket.sendMessage(jid, { text: message });
      console.log('Message sent successfully, messageId:', sentMessage?.key?.id);
      
      return {
        messageId: sentMessage?.key?.id || 'unknown',
        success: true,
      };
    } catch (error) {
      console.error('Error sending WhatsApp message:', error);
      // If socket error, update database status
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('Connection Closed')) {
        const dbSession = await storage.getInstanceByUserId(userId);
        if (dbSession) {
          console.log('Socket connection closed, updating database status');
          await storage.updateInstance(dbSession._id, { isConnected: false });
        }
      }
      throw new Error('Failed to send WhatsApp message: ' + errorMessage);
    }
  }

  async getSessionStatus(userId: string): Promise<{
    isConnected: boolean;
    phoneNumber: string | null;
    qrCode: string | null;
    pairCode: string | null;
  }> {
    // Ensure service is initialized
    await this.initialize();
    const dbSession = await storage.getInstanceByUserId(userId);
    const memorySession = this.sessions.get(userId);

    // Prioritize memory session for immediate connection status (fastest response)
    let isConnected = false;
    
    if (memorySession && memorySession.isConnected) {
      // Memory session is most up-to-date for connection status
      isConnected = true;
    } else if (dbSession?.isConnected) {
      // If memory doesn't show connected but database does, check if socket is valid
      if (memorySession?.socket) {
        // We have a socket but it's not marked as connected yet - trust database
        isConnected = true;
      } else {
        // Database says connected but no active socket - likely disconnected
        isConnected = false;
        
        // Update database to reflect actual status
        if (dbSession) {
          await storage.updateInstance(dbSession._id, {
            isConnected: false
          });
        }
      }
    }

    // Only return codes if they're fresh and user is not connected
    let qrCode = null;
    let pairCode = null;
    
    if (!isConnected && dbSession) {
      // Check QR code
      if (dbSession.qrCode && dbSession.qrExpiry) {
        if (new Date() < new Date(dbSession.qrExpiry)) {
          qrCode = dbSession.qrCode;
        } else {
          // QR code expired, clear it from database
          await storage.updateInstance(dbSession._id, {
            qrCode: undefined,
            qrExpiry: undefined
          });
        }
      }
      
      // Check pair code
      if (dbSession.pairCode && dbSession.pairCodeExpiry) {
        if (new Date() < new Date(dbSession.pairCodeExpiry)) {
          pairCode = dbSession.pairCode;
        } else {
          // Pair code expired, clear it from database
          await storage.updateInstance(dbSession._id, {
            pairCode: undefined,
            pairCodeExpiry: undefined
          });
        }
      }
    }

    return {
      isConnected,
      phoneNumber: memorySession?.phoneNumber || dbSession?.phoneNumber || null,
      qrCode,
      pairCode,
    };
  }

  async disconnectSession(userId: string): Promise<void> {
    const session = this.sessions.get(userId);
    if (session && session.socket) {
      session.socket.end();
    }
    
    this.sessions.delete(userId);
    
    const instance = await storage.getInstanceByUserId(userId);
    if (instance) {
      await storage.updateInstance(instance._id, {
        isConnected: false,
        phoneNumber: undefined,
        sessionData: undefined,
        qrCode: undefined,
        status: 'inactive',
      });
    }
  }
}

export const whatsappService = new WhatsAppService();
