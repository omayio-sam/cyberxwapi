// Debug script to test pair code functionality step by step
import { makeWASocket, useMultiFileAuthState } from '@whiskeysockets/baileys';
import fs from 'fs';
import path from 'path';

async function debugPairCodeProcess() {
    console.log('🔍 DEBUGGING PAIR CODE PROCESS');
    console.log('=====================================');
    
    const testPhone = '254734265579'; // Your test number
    const sessionPath = './debug-session';
    
    try {
        // Step 1: Create session directory
        if (!fs.existsSync(sessionPath)) {
            fs.mkdirSync(sessionPath, { recursive: true });
            console.log('✅ Step 1: Session directory created');
        } else {
            console.log('✅ Step 1: Session directory exists');
        }
        
        // Step 2: Initialize auth state
        console.log('🔄 Step 2: Initializing auth state...');
        const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
        console.log('✅ Step 2: Auth state initialized');
        
        // Step 3: Create socket
        console.log('🔄 Step 3: Creating WhatsApp socket...');
        const socket = makeWASocket({
            auth: state,
            printQRInTerminal: false,
            browser: ['CYBERX-DEBUG', 'CYBERX-DEBUG', 'Windows'],
            qrTimeout: 30000, // 30 seconds
        });
        console.log('✅ Step 3: Socket created');
        
        // Step 4: Set up event listeners
        console.log('🔄 Step 4: Setting up event listeners...');
        
        socket.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;
            console.log('📡 Connection update:', { connection, qr: !!qr });
            
            if (qr) {
                console.log('🔄 Step 5: QR received, requesting pair code...');
                console.log('📞 Phone number:', testPhone);
                
                try {
                    // Wait a moment for socket to be ready
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    
                    console.log('🔄 Requesting pairing code from Baileys...');
                    const pairCode = await socket.requestPairingCode(testPhone);
                    console.log('✅ Step 5: Pair code generated:', pairCode);
                    console.log('🔔 IMPORTANT: Check WhatsApp on phone', testPhone, 'for device linking notification');
                    
                    // Keep alive for 2 minutes to allow user to enter code
                    console.log('⏰ Keeping session alive for 2 minutes...');
                    setTimeout(() => {
                        console.log('⏰ Debug session timeout - closing');
                        socket.end();
                    }, 120000);
                    
                } catch (pairError) {
                    console.error('❌ Step 5 FAILED: Pair code request error:', pairError);
                }
            }
            
            if (connection === 'open') {
                console.log('🎉 CONNECTION SUCCESSFUL! Pair code worked!');
                socket.end();
            }
            
            if (connection === 'close') {
                console.log('🔴 Connection closed:', lastDisconnect?.error);
            }
        });
        
        socket.ev.on('creds.update', saveCreds);
        
        console.log('✅ Step 4: Event listeners set up');
        console.log('⏳ Waiting for QR generation...');
        
    } catch (error) {
        console.error('❌ CRITICAL ERROR:', error);
    }
}

// Run the debug
debugPairCodeProcess().catch(console.error);