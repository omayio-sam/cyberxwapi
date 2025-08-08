import axios from 'axios';
import crypto from 'crypto';

// Daraja API service for M-Pesa integration
export class DarajaService {
  private consumerKey: string;
  private consumerSecret: string;
  private passkey: string;
  private shortcode: string;
  private baseUrl: string;

  constructor() {
    this.consumerKey = process.env.DARAJA_CONSUMER_KEY!;
    this.consumerSecret = process.env.DARAJA_CONSUMER_SECRET!;
    this.passkey = process.env.DARAJA_PASSKEY!;
    this.shortcode = process.env.DARAJA_SHORTCODE!;
    
    // Use sandbox for testing, production for live
    this.baseUrl = process.env.NODE_ENV === 'production' 
      ? 'https://api.safaricom.co.ke' 
      : 'https://sandbox.safaricom.co.ke';
    
    if (!this.consumerKey || !this.consumerSecret || !this.passkey || !this.shortcode) {
      throw new Error('Missing required Daraja API credentials');
    }
  }

  // Get OAuth access token
  async getAccessToken(): Promise<string> {
    try {
      const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
      
      const response = await axios.get(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      });

      return response.data.access_token;
    } catch (error: any) {
      console.error('Failed to get Daraja access token:', error.response?.data || error.message);
      throw new Error('Failed to authenticate with M-Pesa API');
    }
  }

  // Generate password for STK push
  private generatePassword(): string {
    const timestamp = this.getTimestamp();
    const password = Buffer.from(`${this.shortcode}${this.passkey}${timestamp}`).toString('base64');
    return password;
  }

  // Get current timestamp in the required format
  private getTimestamp(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    const second = String(now.getSeconds()).padStart(2, '0');
    
    return `${year}${month}${day}${hour}${minute}${second}`;
  }

  // Initiate STK Push payment
  async initiateSTKPush(phoneNumber: string, amount: number, accountReference: string, transactionDesc: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();
      const timestamp = this.getTimestamp();
      const password = this.generatePassword();

      // Format phone number (remove + and ensure it starts with 254)
      let formattedPhone = phoneNumber.replace(/\D/g, '');
      if (formattedPhone.startsWith('0')) {
        formattedPhone = '254' + formattedPhone.substring(1);
      } else if (formattedPhone.startsWith('+254')) {
        formattedPhone = formattedPhone.substring(1);
      } else if (!formattedPhone.startsWith('254')) {
        formattedPhone = '254' + formattedPhone;
      }

      const requestBody = {
        BusinessShortCode: this.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(amount),
        PartyA: formattedPhone,
        PartyB: this.shortcode,
        PhoneNumber: formattedPhone,
        CallBackURL: `${process.env.REPLIT_DOMAINS?.split(',')[0] || 'localhost:5000'}/api/payments/mpesa/callback`,
        AccountReference: accountReference,
        TransactionDesc: transactionDesc
      };

      const response = await axios.post(
        `${this.baseUrl}/mpesa/stkpush/v1/processrequest`,
        requestBody,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data;
    } catch (error: any) {
      console.error('STK Push failed:', error.response?.data || error.message);
      throw new Error(error.response?.data?.errorMessage || 'Failed to initiate M-Pesa payment');
    }
  }

  // Query STK Push status
  async querySTKPushStatus(checkoutRequestId: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();
      const timestamp = this.getTimestamp();
      const password = this.generatePassword();

      const requestBody = {
        BusinessShortCode: this.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId
      };

      const response = await axios.post(
        `${this.baseUrl}/mpesa/stkpushquery/v1/query`,
        requestBody,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data;
    } catch (error: any) {
      console.error('STK Push query failed:', error.response?.data || error.message);
      throw new Error('Failed to query M-Pesa payment status');
    }
  }

  // Validate phone number format
  static validatePhoneNumber(phoneNumber: string): boolean {
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    
    // Check if it's a valid Kenyan number
    return (
      (cleanPhone.startsWith('254') && cleanPhone.length === 12) ||
      (cleanPhone.startsWith('0') && cleanPhone.length === 10) ||
      (cleanPhone.length === 9 && /^[17]/.test(cleanPhone))
    );
  }

  // Format phone number for display
  static formatPhoneNumber(phoneNumber: string): string {
    let cleanPhone = phoneNumber.replace(/\D/g, '');
    
    if (cleanPhone.startsWith('254')) {
      cleanPhone = '0' + cleanPhone.substring(3);
    }
    
    if (cleanPhone.length === 10) {
      return `${cleanPhone.substring(0, 4)} ${cleanPhone.substring(4, 7)} ${cleanPhone.substring(7)}`;
    }
    
    return phoneNumber;
  }
}

export const darajaService = new DarajaService();