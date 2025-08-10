// Simplified pairing test to isolate issues
import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import fs from 'fs';

async function testSimplePairing() {
    console.log('🧪 TESTING SIMPLIFIED WHATSAPP PAIRING');
    console.log('=====================================');
    
    const sessionPath = './test-session';
    
    // Clean start
    if (fs.existsSync(sessionPath)) {
        fs.rmSync(sessionPath, { recursive: true, force: true });
    }
    fs.mkdirSync(sessionPath, { recursive: true });
    
    try {
        const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
        
        const socket = makeWASocket({
            auth: state,
            printQRInTerminal: true, // Show QR in terminal for comparison
            browser: ['TestApp', 'TestApp', 'Windows'],
            qrTimeout: 45000,
        });
        
        socket.ev.on('creds.update', saveCreds);
        
        socket.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;
            
            console.log('📡 Connection:', connection);
            
            if (qr) {
                console.log('🔄 QR Generated - Now testing pair code...');
                
                try {
                    // Test with your actual number
                    const testPhone = '254734265579';
                    console.log('📞 Testing with phone:', testPhone);
                    
                    const code = await socket.requestPairingCode(testPhone);
                    console.log('✅ PAIR CODE GENERATED:', code);
                    console.log('');
                    console.log('🎯 INSTRUCTIONS FOR USER:');
                    console.log('1. Open WhatsApp on phone', testPhone);
                    console.log('2. Go to Settings → Linked Devices');
                    console.log('3. Tap "Link a Device"');
                    console.log('4. Tap "Link with phone number instead"');
                    console.log('5. Enter this code:', code);
                    console.log('');
                    
                } catch (error) {
                    console.error('❌ Pair code failed:', error.message);
                }
            }
            
            if (connection === 'open') {
                console.log('🎉 SUCCESS! WhatsApp connected via pair code!');
                process.exit(0);
            }
            
            if (connection === 'close') {
                const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
                console.log('Connection closed. Reconnect?', shouldReconnect);
                if (!shouldReconnect) {
                    process.exit(1);
                }
            }
        });
        
        // Keep alive for testing
        setTimeout(() => {
            console.log('⏰ Test timeout - closing');
            process.exit(0);
        }, 180000); // 3 minutes
        
    } catch (error) {
        console.error('❌ Test failed:', error);
        process.exit(1);
    }
}

testSimplePairing();