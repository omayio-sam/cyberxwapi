import crypto from 'crypto';

interface DarajaCredentials {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  environment: 'sandbox' | 'production';
}

interface STKPushRequest {
  phoneNumber: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
  callbackUrl: string;
}

interface STKPushResponse {
  ResponseCode: string;
  ResponseDescription: string;
  MerchantRequestID: string;
  CheckoutRequestID: string;
}

interface STKQueryRequest {
  checkoutRequestID: string;
}

interface STKQueryResponse {
  ResponseCode: string;
  ResponseDescription: string;
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResultCode?: string;
  ResultDesc?: string;
}

export class DarajaService {
  private credentials: DarajaCredentials;
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;

  constructor() {
    this.credentials = {
      consumerKey: process.env.DARAJA_CONSUMER_KEY || 'WDz1CyBo6sI78nbkhUHnEEPGbhDAg1iuBqvDNUs9lJyYbN2H',
      consumerSecret: process.env.DARAJA_CONSUMER_SECRET || 'XhsHQe7c3tuAvnWLduGgGq12G9PZI0SYDgAiTfWTx36I5zy04g8cQdwm',
      passkey: process.env.DARAJA_PASSKEY || 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919',
      shortcode: process.env.DARAJA_SHORTCODE || '174379',
      environment: (process.env.DARAJA_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox'
    };
  }

  private getBaseUrl(): string {
    return this.credentials.environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
  }

  private async getAccessToken(): Promise<string> {
    // Return cached token if still valid
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const auth = Buffer.from(`${this.credentials.consumerKey}:${this.credentials.consumerSecret}`).toString('base64');
    
    try {
      const response = await fetch(`${this.getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to get access token: ${response.statusText}`);
      }

      const data = await response.json() as { access_token: string; expires_in: string };
      
      this.accessToken = data.access_token;
      // Set expiry time (expires_in is in seconds, we want milliseconds)
      this.tokenExpiry = Date.now() + (parseInt(data.expires_in) - 60) * 1000; // Subtract 60 seconds for buffer
      
      return this.accessToken;
    } catch (error) {
      console.error('Error getting Daraja access token:', error);
      throw new Error('Failed to authenticate with M-Pesa API');
    }
  }

  private generatePassword(timestamp: string): string {
    const data = this.credentials.shortcode + this.credentials.passkey + timestamp;
    return Buffer.from(data).toString('base64');
  }

  private generateTimestamp(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    const second = String(now.getSeconds()).padStart(2, '0');
    
    return `${year}${month}${day}${hour}${minute}${second}`;
  }

  async initiateSTKPush(request: STKPushRequest): Promise<STKPushResponse> {
    const accessToken = await this.getAccessToken();
    const timestamp = this.generateTimestamp();
    const password = this.generatePassword(timestamp);

    // Format phone number to 254XXXXXXXXX
    let phoneNumber = request.phoneNumber;
    if (phoneNumber.startsWith('0')) {
      phoneNumber = '254' + phoneNumber.substring(1);
    } else if (phoneNumber.startsWith('+254')) {
      phoneNumber = phoneNumber.substring(1);
    } else if (phoneNumber.startsWith('254')) {
      phoneNumber = phoneNumber;
    } else {
      throw new Error('Invalid phone number format. Use 254XXXXXXXXX');
    }

    const stkPushData = {
      BusinessShortCode: this.credentials.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(request.amount),
      PartyA: phoneNumber,
      PartyB: this.credentials.shortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: request.callbackUrl,
      AccountReference: request.accountReference,
      TransactionDesc: request.transactionDesc
    };

    try {
      const response = await fetch(`${this.getBaseUrl()}/mpesa/stkpush/v1/processrequest`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(stkPushData)
      });

      if (!response.ok) {
        throw new Error(`STK Push failed: ${response.statusText}`);
      }

      const data = await response.json() as STKPushResponse;
      
      if (data.ResponseCode !== '0') {
        throw new Error(data.ResponseDescription || 'STK Push failed');
      }

      return data;
    } catch (error) {
      console.error('STK Push error:', error);
      throw new Error('Failed to initiate M-Pesa payment');
    }
  }

  async querySTKStatus(request: STKQueryRequest): Promise<STKQueryResponse> {
    const accessToken = await this.getAccessToken();
    const timestamp = this.generateTimestamp();
    const password = this.generatePassword(timestamp);

    const queryData = {
      BusinessShortCode: this.credentials.shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: request.checkoutRequestID
    };

    try {
      const response = await fetch(`${this.getBaseUrl()}/mpesa/stkpushstatus/v1/query`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(queryData)
      });

      if (!response.ok) {
        throw new Error(`STK Query failed: ${response.statusText}`);
      }

      const data = await response.json() as STKQueryResponse;
      return data;
    } catch (error) {
      console.error('STK Query error:', error);
      throw new Error('Failed to query M-Pesa payment status');
    }
  }
}

export const darajaService = new DarajaService();