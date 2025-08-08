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

  private getSessionPath(userId: string): string {
    const sessionsDir = path.join(process.cwd(), 'sessions');
    if (!fs.existsSync(sessionsDir)) {
      fs.mkdirSync(sessionsDir, { recursive: true });
    }
    return path.join(sessionsDir, `session_${userId}`);
  }

  async initializeSession(userId: string): Promise<string | null> {
    try {
      const sessionPath = this.getSessionPath(userId);
      const { state, saveCreds } = await useMultiFileAuthState(sessionPath);

      const socket = makeWASocket({
        auth: state,
        printQRInTerminal: false,
      });

      let qrCode: string | null = null;

      socket.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            qrCode = await QRCode.toDataURL(qr);
            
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

            // Update in-memory session
            const session = this.sessions.get(userId);
            if (session) {
              session.qr = qrCode;
            }
          } catch (error) {
            console.error('Error generating QR code:', error);
          }
        }

        if (connection === 'close') {
          const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
          
          if (shouldReconnect) {
            console.log('Connection closed, reconnecting...');
            setTimeout(() => this.initializeSession(userId), 3000);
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
          
          const instance = await storage.getInstanceByUserId(userId);
          if (instance) {
            await storage.updateInstance(instance._id, {
              isConnected: true,
              phoneNumber: phoneNumber || undefined,
              qrCode: undefined,
              qrExpiry: undefined,
              status: 'active',
            });
          }

          // Update in-memory session
          const session = this.sessions.get(userId);
          if (session) {
            session.isConnected = true;
            session.phoneNumber = phoneNumber || null;
            session.qr = null;
          }
        }
      });

      socket.ev.on('creds.update', saveCreds);

      // Store session in memory
      this.sessions.set(userId, {
        socket,
        qr: qrCode,
        isConnected: false,
        phoneNumber: null,
      });

      return qrCode;
    } catch (error) {
      console.error('Error initializing WhatsApp session:', error);
      throw new Error('Failed to initialize WhatsApp session');
    }
  }

  async sendMessage(userId: string, to: string, message: string): Promise<{ messageId: string; success: boolean }> {
    const session = this.sessions.get(userId);
    
    if (!session || !session.socket || !session.isConnected) {
      throw new Error('WhatsApp session not connected');
    }

    try {
      // Format phone number for WhatsApp
      let formattedNumber = to.replace(/\D/g, '');
      if (!formattedNumber.startsWith('1') && formattedNumber.length === 10) {
        formattedNumber = '1' + formattedNumber;
      }
      const jid = `${formattedNumber}@s.whatsapp.net`;

      const sentMessage = await session.socket.sendMessage(jid, { text: message });
      
      return {
        messageId: sentMessage?.key?.id || 'unknown',
        success: true,
      };
    } catch (error) {
      console.error('Error sending WhatsApp message:', error);
      throw new Error('Failed to send WhatsApp message');
    }
  }

  async getSessionStatus(userId: string): Promise<{
    isConnected: boolean;
    phoneNumber: string | null;
    qrCode: string | null;
  }> {
    const dbSession = await storage.getInstanceByUserId(userId);
    const memorySession = this.sessions.get(userId);

    return {
      isConnected: dbSession?.isConnected || false,
      phoneNumber: dbSession?.phoneNumber || null,
      qrCode: dbSession?.qrCode || null,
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
