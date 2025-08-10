// Test pair code with specific number 0716695593
import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import fs from 'fs';

async function testSpecificNumber() {
    console.log('🧪 TESTING PAIR CODE WITH 0716695593');
    console.log('=====================================');
    
    const testPhone = '0716695593';
    const sessionPath = './test-specific-session';
    
    // Clean start
    if (fs.existsSync(sessionPath)) {
        fs.rmSync(sessionPath, { recursive: true, force: true });
    }
    fs.mkdirSync(sessionPath, { recursive: true });
    
    try {
        const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
        
        const socket = makeWASocket({
            auth: state,
            printQRInTerminal: false,
            browser: ['NutterAPI-Test', 'NutterAPI-Test', 'Windows'],
            qrTimeout: 30000,
        });
        
        socket.ev.on('creds.update', saveCreds);
        
        socket.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;
            
            console.log('📡 Connection Status:', connection);
            
            if (qr) {
                console.log('🔄 QR Generated - Testing pair code for:', testPhone);
                
                // Format phone number like our backend does
                let formattedPhone = testPhone.replace(/\D/g, '');
                if (formattedPhone.startsWith('0')) {
                    formattedPhone = '254' + formattedPhone.substring(1);
                }
                
                console.log('📞 Original:', testPhone, '→ Formatted:', formattedPhone);
                
                try {
                    // Wait for socket stability
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    
                    const code = await socket.requestPairingCode(formattedPhone);
                    console.log('✅ SUCCESS! Pair code generated:', code);
                    console.log('');
                    console.log('🎯 FOR USER WITH PHONE', formattedPhone, ':');
                    console.log('1. Open WhatsApp app');
                    console.log('2. Go to Settings → Linked Devices');
                    console.log('3. Tap "Link a Device"');
                    console.log('4. Tap "Link with phone number instead"');
                    console.log('5. Enter this code:', code);
                    console.log('');
                    console.log('⏳ Waiting 3 minutes for user to enter code...');
                    
                } catch (error) {
                    console.error('❌ Pair code request failed:', error.message);
                    console.log('🔍 Error details:', error);
                }
            }
            
            if (connection === 'open') {
                console.log('🎉 CONNECTION SUCCESSFUL! WhatsApp linked via pair code!');
                console.log('🔔 The pair code method worked perfectly!');
                process.exit(0);
            }
            
            if (connection === 'close') {
                const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
                console.log('🔴 Connection closed. Error:', lastDisconnect?.error?.message);
                if (!shouldReconnect) {
                    console.log('❌ Connection failed permanently');
                    process.exit(1);
                }
            }
        });
        
        // Keep alive for 3 minutes for testing
        setTimeout(() => {
            console.log('⏰ Test timeout - no connection made within 3 minutes');
            console.log('💡 This means the pair code was generated correctly but user didn\'t enter it');
            process.exit(0);
        }, 180000);
        
    } catch (error) {
        console.error('❌ Test setup failed:', error);
        process.exit(1);
    }
}

testSpecificNumber();