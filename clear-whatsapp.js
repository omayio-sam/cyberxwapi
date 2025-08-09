// Clear all WhatsApp sessions and data
import { storage } from './server/storage.js';
import { connectDB } from './server/db.js';
import fs from 'fs';
import path from 'path';

async function clearWhatsAppSessions() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
    
    // 1. Clear all WhatsApp sessions from database
    console.log('Clearing WhatsApp sessions from database...');
    const sessions = await storage.getAllWhatsAppSessions();
    console.log(`Found ${sessions.length} sessions to clear`);
    
    for (const session of sessions) {
      await storage.deleteWhatsAppSession(session._id);
      console.log(`Deleted session: ${session._id}`);
    }
    
    // 2. Clear WhatsApp session files
    console.log('Clearing WhatsApp session files...');
    const sessionsDir = './sessions';
    if (fs.existsSync(sessionsDir)) {
      const files = fs.readdirSync(sessionsDir);
      for (const file of files) {
        const filePath = path.join(sessionsDir, file);
        if (fs.statSync(filePath).isFile()) {
          fs.unlinkSync(filePath);
          console.log(`Deleted file: ${file}`);
        }
      }
    } else {
      console.log('Sessions directory does not exist');
    }
    
    // 3. Update any instances to disconnected status
    console.log('Updating instance statuses...');
    const instances = await storage.getAllInstances();
    for (const instance of instances) {
      await storage.updateInstance(instance._id, {
        status: 'disconnected',
        phoneNumber: null,
        lastConnectedAt: null
      });
      console.log(`Updated instance: ${instance._id} to disconnected`);
    }
    
    console.log('✅ All WhatsApp sessions and data cleared successfully!');
    console.log('You can now link a fresh WhatsApp connection.');
    
    process.exit(0);
  } catch (error) {
    console.error('Error clearing WhatsApp sessions:', error);
    process.exit(1);
  }
}

clearWhatsAppSessions();