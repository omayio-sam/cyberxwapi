#!/usr/bin/env node

// Simple test script to test API key generation and external message sending
import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:5000';

// Test credentials (these should match a real user)
const TEST_CREDENTIALS = {
  email: 'test@example.com',
  password: 'Test123!'
};

async function loginAndGetApiKey() {
  try {
    // 1. Login to get access token
    console.log('🔑 Logging in...');
    const loginResponse = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TEST_CREDENTIALS)
    });
    
    if (!loginResponse.ok) {
      throw new Error(`Login failed: ${loginResponse.status}`);
    }
    
    const loginData = await loginResponse.json();
    const accessToken = loginData.accessToken;
    console.log('✅ Login successful');
    
    // 2. Get/generate permanent API key
    console.log('🔄 Getting permanent API key...');
    const apiKeyResponse = await fetch(`${BASE_URL}/api/user/regenerate-api-key`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      }
    });
    
    if (!apiKeyResponse.ok) {
      throw new Error(`API key generation failed: ${apiKeyResponse.status}`);
    }
    
    const apiKeyData = await apiKeyResponse.json();
    console.log('✅ API Key retrieved:', apiKeyData.apiKey.substring(0, 20) + '...');
    console.log('📝 Message:', apiKeyData.message);
    
    return apiKeyData.apiKey;
    
  } catch (error) {
    console.error('❌ Error during login/API key generation:', error.message);
    return null;
  }
}

async function testExternalMessageSending(apiKey) {
  try {
    console.log('\n📤 Testing external message sending...');
    
    const messageResponse = await fetch(`${BASE_URL}/api/send-message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
      },
      body: JSON.stringify({
        to: '254716695593', // Test phone number
        message: 'API Test: Hello from external system! Timestamp: ' + new Date().toISOString()
      })
    });
    
    const result = await messageResponse.json();
    
    if (messageResponse.ok) {
      console.log('✅ Message sent successfully!');
      console.log('📊 Response:', result);
    } else {
      console.log('❌ Message sending failed:', result);
    }
    
    return result;
    
  } catch (error) {
    console.error('❌ Error during message sending:', error.message);
    return null;
  }
}

async function main() {
  console.log('🚀 Starting API Key and External Messaging Test\n');
  
  // Test 1: Get permanent API key
  const apiKey = await loginAndGetApiKey();
  if (!apiKey) {
    console.log('❌ Cannot proceed without API key');
    return;
  }
  
  // Test 2: Use API key for external message sending
  await testExternalMessageSending(apiKey);
  
  // Test 3: Test the same API key again (should be permanent)
  console.log('\n🔄 Testing API key permanence - calling again...');
  const apiKey2 = await loginAndGetApiKey();
  if (apiKey2 && apiKey2 === apiKey) {
    console.log('✅ API Key is permanent - same key returned!');
  } else {
    console.log('⚠️  API Key changed - may not be permanent');
  }
  
  console.log('\n🏁 Test completed');
}

// Run the test
main().catch(console.error);