import { useState, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { 
  Send, 
  Code, 
  Copy, 
  CheckCircle, 
  XCircle, 
  Clock,
  Terminal,
  Globe,
  Upload,
  Users,
  FileText,
  Database,
  AlertCircle,
  RefreshCw
} from 'lucide-react';

interface SendMessageResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

interface BulkMessageResponse {
  success: boolean;
  totalRecipients: number;
  successCount: number;
  failureCount: number;
  errors?: string[];
}

interface Contact {
  name?: string;
  phone: string;
}

interface SystemRecipient {
  phoneNumber: string;
  name?: string;
  lastMessageDate: string;
  messageCount: number;
}

export function PlaygroundPage() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('text');
  const [response, setResponse] = useState<SendMessageResponse | null>(null);
  const [bulkResponse, setBulkResponse] = useState<BulkMessageResponse | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [bulkMessage, setBulkMessage] = useState('');
  const [activeTab, setActiveTab] = useState('single');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Get user's API keys
  const { data: apiKeys = [], isLoading: loadingKeys } = useQuery<any[]>({
    queryKey: ['/api/user/api-keys'],
  });
  
  // Get system recipients (users who have received messages before)
  const { data: systemRecipients = [], refetch: refetchRecipients } = useQuery<SystemRecipient[]>({
    queryKey: ['/api/dashboard/system-recipients'],
    enabled: activeTab === 'system',
  });
  
  const activeApiKey = apiKeys.find(key => key.isActive);

  // File parsing functions
  const parseCSV = (file: File): Promise<Contact[]> => {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        complete: (results) => {
          console.log('📄 CSV Parse Results:', results.data.length, 'rows');
          const contacts: Contact[] = [];
          results.data.forEach((row: any, index: number) => {
            // Look for phone number in common column names
            const phone = row.phone || row.Phone || row.phoneNumber || row.PhoneNumber || row.number || row.Number || row.mobile || row.Mobile;
            const name = row.name || row.Name || row.displayName || row.DisplayName || row.firstName || row.FirstName || '';
            
            if (index < 3) {
              console.log(`📄 CSV Row ${index}:`, { phone, name, row });
            }
            
            if (phone && phone.toString().trim()) {
              contacts.push({
                phone: phone.toString().trim(),
                name: name ? name.toString().trim() : undefined
              });
            }
          });
          console.log('📄 CSV Parsed:', contacts.length, 'contacts');
          resolve(contacts);
        },
        error: (error) => {
          console.error('📄 CSV Parse Error:', error);
          reject(error);
        }
      });
    });
  };

  const parseVCF = (file: File): Promise<Contact[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const vcfContent = e.target?.result as string;
          console.log('📱 VCF Content Length:', vcfContent.length);
          
          const contacts: Contact[] = [];
          // Split by BEGIN:VCARD and process each vCard
          const vcardBlocks = vcfContent.split(/BEGIN:VCARD/gi);
          console.log('📱 VCF Blocks Found:', vcardBlocks.length - 1); // First element is empty
          
          vcardBlocks.forEach((block, index) => {
            if (!block.trim() || index === 0) return; // Skip empty and first block
            
            // Add BEGIN:VCARD back and ensure it ends with END:VCARD
            const fullBlock = 'BEGIN:VCARD' + block;
            
            if (index < 3) {
              console.log(`📱 VCF Block ${index}:`, fullBlock.substring(0, 200) + '...');
            }
            
            const nameMatch = fullBlock.match(/FN:(.*?)(?:\r?\n|$)/i);
            const phoneMatches = fullBlock.match(/TEL[^:]*:(.*?)(?:\r?\n|$)/gi);
            
            if (phoneMatches) {
              phoneMatches.forEach(phoneMatch => {
                const phoneValue = phoneMatch.split(':')[1];
                if (phoneValue) {
                  // Clean phone number but preserve + if present
                  const cleanedPhone = phoneValue.trim().replace(/[^\d+]/g, '');
                  if (cleanedPhone.length >= 10) { // Valid phone number
                    contacts.push({
                      phone: cleanedPhone.startsWith('+') ? cleanedPhone : '+' + cleanedPhone,
                      name: nameMatch ? nameMatch[1].trim() : undefined
                    });
                  }
                }
              });
            }
          });
          
          console.log('📱 VCF Parsed:', contacts.length, 'contacts');
          resolve(contacts);
        } catch (error) {
          console.error('📱 VCF Parse Error:', error);
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read VCF file'));
      reader.readAsText(file);
    });
  };

  const parseExcel = (file: File): Promise<Contact[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet);
          
          console.log('📊 Excel Parse Results:', jsonData.length, 'rows');
          const contacts: Contact[] = [];
          
          jsonData.forEach((row: any, index: number) => {
            // Look for phone number in common column names
            const phone = row.phone || row.Phone || row.phoneNumber || row.PhoneNumber || row.number || row.Number || row.mobile || row.Mobile;
            const name = row.name || row.Name || row.displayName || row.DisplayName || row.firstName || row.FirstName || '';
            
            if (index < 3) {
              console.log(`📊 Excel Row ${index}:`, { phone, name, row });
            }
            
            if (phone && phone.toString().trim()) {
              contacts.push({
                phone: phone.toString().trim(),
                name: name ? name.toString().trim() : undefined
              });
            }
          });
          
          console.log('📊 Excel Parsed:', contacts.length, 'contacts');
          resolve(contacts);
        } catch (error) {
          console.error('📊 Excel Parse Error:', error);
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read Excel file'));
      reader.readAsArrayBuffer(file);
    });
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      let parsedContacts: Contact[] = [];
      
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        parsedContacts = await parseCSV(file);
      } else if (file.name.endsWith('.vcf')) {
        parsedContacts = await parseVCF(file);
      } else if (file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || 
                 file.type === 'application/vnd.ms-excel' ||
                 file.name.endsWith('.xlsx') || 
                 file.name.endsWith('.xls')) {
        parsedContacts = await parseExcel(file);
      } else {
        toast({
          title: "Unsupported File Type",
          description: "Please upload a CSV, VCF, or Excel file.",
          variant: "destructive",
        });
        return;
      }

      setContacts(parsedContacts);
      toast({
        title: "File Parsed Successfully",
        description: `Found ${parsedContacts.length} contacts in your file.`,
      });
    } catch (error) {
      console.error('Error parsing file:', error);
      toast({
        title: "Parse Error",
        description: "Failed to parse the uploaded file. Please check the format.",
        variant: "destructive",
      });
    }
    
    // Clear the input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const sendMessageMutation = useMutation({
    mutationFn: async (data: { to: string; message: string; messageType: string }) => {
      const response = await apiRequest('POST', '/api/dashboard/send-message', {
        to: data.to,
        message: data.message
      });
      
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      } else {
        const text = await response.text();
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
      }
    },
    onSuccess: (data) => {
      setResponse(data);
      if (data.success) {
        queryClient.invalidateQueries({ queryKey: ['/api/user/messages'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/api-keys'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/profile'] });
        queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/status'] });
        
        toast({
          title: "✅ Message Sent",
          description: `Message sent successfully! System updated across all areas.`,
        });
        
        setPhoneNumber('');
        setMessage('');
      } else {
        toast({
          title: "Message Failed",
          description: data.error || "Failed to send message",
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      setResponse({ success: false, error: error.message });
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const bulkMessageMutation = useMutation({
    mutationFn: async (data: { recipients: Contact[]; message: string }) => {
      const response = await apiRequest('POST', '/api/dashboard/send-bulk-message', data);
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      } else {
        const text = await response.text();
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
      }
    },
    onSuccess: (data) => {
      setBulkResponse(data);
      if (data.success || data.successCount > 0) {
        queryClient.invalidateQueries({ queryKey: ['/api/user/messages'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/api-keys'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/profile'] });
        queryClient.invalidateQueries({ queryKey: ['/api/dashboard/system-recipients'] });
        
        toast({
          title: "✅ Bulk Message Sent",
          description: `Successfully sent to ${data.successCount} out of ${data.totalRecipients} recipients.`,
        });
        
        setBulkMessage('');
        setContacts([]);
      } else {
        toast({
          title: "Bulk Message Failed",
          description: `All ${data.failureCount} messages failed to send.`,
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      setBulkResponse({ success: false, totalRecipients: 0, successCount: 0, failureCount: 0, errors: [error.message] });
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const sendToSystemRecipientsMutation = useMutation({
    mutationFn: async (data: { message: string }) => {
      const response = await apiRequest('POST', '/api/dashboard/send-to-system-recipients', data);
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      } else {
        const text = await response.text();
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
      }
    },
    onSuccess: (data) => {
      setBulkResponse(data);
      if (data.success || data.successCount > 0) {
        queryClient.invalidateQueries({ queryKey: ['/api/user/messages'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/api-keys'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/profile'] });
        queryClient.invalidateQueries({ queryKey: ['/api/dashboard/system-recipients'] });
        
        toast({
          title: "✅ System Broadcast Sent",
          description: `Successfully sent to ${data.successCount} out of ${data.totalRecipients} system recipients.`,
        });
        
        setBulkMessage('');
      } else {
        toast({
          title: "System Broadcast Failed",
          description: `All ${data.failureCount} messages failed to send.`,
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      setBulkResponse({ success: false, totalRecipients: 0, successCount: 0, failureCount: 0, errors: [error.message] });
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleSendMessage = () => {
    if (!phoneNumber || !message) {
      toast({
        title: "Missing Information",
        description: "Please enter both phone number and message.",
        variant: "destructive",
      });
      return;
    }

    sendMessageMutation.mutate({
      to: phoneNumber,
      message,
      messageType
    });
  };

  const handleSendBulkMessage = () => {
    if (!bulkMessage.trim()) {
      toast({
        title: "Missing Message",
        description: "Please enter a message to send.",
        variant: "destructive",
      });
      return;
    }

    if (contacts.length === 0) {
      toast({
        title: "No Recipients",
        description: "Please upload a file with contacts or add recipients manually.",
        variant: "destructive",
      });
      return;
    }

    bulkMessageMutation.mutate({
      recipients: contacts,
      message: bulkMessage
    });
  };

  const handleSendToSystemRecipients = () => {
    if (!bulkMessage.trim()) {
      toast({
        title: "Missing Message",
        description: "Please enter a message to send.",
        variant: "destructive",
      });
      return;
    }

    sendToSystemRecipientsMutation.mutate({
      message: bulkMessage
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Code copied to clipboard",
    });
  };

  const curlExample = `curl -X POST "https://your-domain.replit.app/api/send-message" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: your-api-key-here" \\
  -d '{
    "to": "${phoneNumber || '+254712345678'}",
    "message": "${message || 'Hello from CYBERX API!'}"
  }'`;

  const jsExample = `const response = await fetch('https://your-domain.replit.app/api/send-message', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': 'your-api-key-here'
  },
  body: JSON.stringify({
    to: '${phoneNumber || '+254712345678'}',
    message: '${message || 'Hello from CYBERX API!'}'
  })
});

const data = await response.json();
console.log(data);`;

  return (
    <div className="space-responsive-md">
      {/* Header */}
      <div>
        <h1 className="text-responsive-2xl font-bold text-foreground">API Playground</h1>
        <p className="text-responsive-base text-muted-foreground mt-2">Test your WhatsApp API with single messages, bulk uploads, or system broadcasts</p>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3 h-auto">
          <TabsTrigger value="single" className="text-responsive-sm py-3">Single Message</TabsTrigger>
          <TabsTrigger value="bulk" className="text-responsive-sm py-3">Bulk Messages</TabsTrigger>
          <TabsTrigger value="system" className="text-responsive-sm py-3">System Recipients</TabsTrigger>
        </TabsList>

        {/* Single Message Tab */}
        <TabsContent value="single" className="space-responsive-md">
          <div className="grid-responsive">
            {/* Testing Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Terminal className="w-5 h-5" />
                  <span>Test Your API</span>
                </CardTitle>
                <p className="text-sm text-slate-600 mt-1">
                  Send a single message to test your WhatsApp integration.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="phoneNumber">Phone Number</Label>
                  <Input
                    id="phoneNumber"
                    placeholder="+254712345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="mt-1"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Include country code (e.g., +254 for Kenya)
                  </p>
                </div>

                <div>
                  <Label htmlFor="messageType">Message Type</Label>
                  <Select value={messageType} onValueChange={setMessageType}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text Message</SelectItem>
                      <SelectItem value="image">Image (Coming Soon)</SelectItem>
                      <SelectItem value="document">Document (Coming Soon)</SelectItem>
                      <SelectItem value="audio">Audio (Coming Soon)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="message">Message</Label>
                  <Textarea
                    id="message"
                    placeholder="Type your message here..."
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Maximum 4096 characters
                  </p>
                </div>

                <Button 
                  onClick={handleSendMessage}
                  disabled={sendMessageMutation.isPending}
                  className="w-full"
                >
                  {sendMessageMutation.isPending ? (
                    <>
                      <Clock className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Send Message
                    </>
                  )}
                </Button>

                {/* Response */}
                {response && (
                  <div className="mt-4 p-4 rounded-lg border">
                    <div className="flex items-center space-x-2 mb-2">
                      {response.success ? (
                        <>
                          <CheckCircle className="w-5 h-5 text-green-500" />
                          <span className="font-semibold text-green-700">Success</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-5 h-5 text-red-500" />
                          <span className="font-semibold text-red-700">Error</span>
                        </>
                      )}
                    </div>
                    <pre className="text-sm bg-slate-50 p-3 rounded overflow-x-auto">
                      {JSON.stringify(response, null, 2)}
                    </pre>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Code Examples */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Code className="w-5 h-5" />
                  <span>Code Examples</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="curl" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="curl">cURL</TabsTrigger>
                    <TabsTrigger value="javascript">JavaScript</TabsTrigger>
                  </TabsList>

                  <TabsContent value="curl" className="mt-4">
                    <div className="relative">
                      <pre className="text-sm bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto">
                        {curlExample}
                      </pre>
                      <Button
                        size="sm"
                        variant="outline"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(curlExample)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="javascript" className="mt-4">
                    <div className="relative">
                      <pre className="text-sm bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto">
                        {jsExample}
                      </pre>
                      <Button
                        size="sm"
                        variant="outline"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(jsExample)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Bulk Messages Tab */}
        <TabsContent value="bulk" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="w-5 h-5" />
                <span>Bulk Messaging</span>
              </CardTitle>
              <p className="text-sm text-slate-600 mt-1">
                Upload CSV, VCF, or Excel files to send messages to multiple recipients.
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* File Upload Section */}
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-6">
                <div className="text-center">
                  <Upload className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">Upload Contact File</h3>
                  <p className="text-sm text-slate-600 mb-4">
                    Supported formats: CSV, VCF (vCard), Excel (.xlsx, .xls)
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.vcf,.xlsx,.xls"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    className="mb-4"
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Choose File
                  </Button>
                  <div className="text-xs text-slate-500">
                    <p>Expected columns: phone, name (optional)</p>
                    <p>CSV headers: phone, name | VCF: FN, TEL | Excel: any sheet with phone/name columns</p>
                  </div>
                </div>
              </div>

              {/* Contacts Preview */}
              {contacts.length > 0 && (
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-semibold text-slate-900">
                      Loaded Contacts ({contacts.length})
                    </h4>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setContacts([])}
                    >
                      Clear All
                    </Button>
                  </div>
                  <div className="max-h-40 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="text-left p-2 border-b">Name</th>
                          <th className="text-left p-2 border-b">Phone</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contacts.slice(0, 10).map((contact, index) => (
                          <tr key={index} className="border-b">
                            <td className="p-2">{contact.name || 'No name'}</td>
                            <td className="p-2 font-mono">{contact.phone}</td>
                          </tr>
                        ))}
                        {contacts.length > 10 && (
                          <tr>
                            <td colSpan={2} className="p-2 text-center text-slate-500">
                              ... and {contacts.length - 10} more contacts
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Message Input */}
              <div>
                <Label htmlFor="bulkMessage">Message</Label>
                <Textarea
                  id="bulkMessage"
                  placeholder="Type your message here..."
                  rows={4}
                  value={bulkMessage}
                  onChange={(e) => setBulkMessage(e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-slate-500 mt-1">
                  This message will be sent to all loaded contacts. 
                  {contacts.length > 10 && (
                    <span className="text-orange-600 font-medium">
                      Large lists will be sent in batches to comply with WhatsApp rate limits.
                    </span>
                  )}
                </p>
              </div>

              {/* Send Button */}
              <Button 
                onClick={handleSendBulkMessage}
                disabled={bulkMessageMutation.isPending || contacts.length === 0}
                className="w-full"
              >
                {bulkMessageMutation.isPending ? (
                  <>
                    <Clock className="w-4 h-4 mr-2 animate-spin" />
                    {contacts.length > 10 ? (
                      `Sending in batches... (${contacts.length} total recipients)`
                    ) : (
                      `Sending to ${contacts.length} recipients...`
                    )}
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Send to {contacts.length} Recipients
                  </>
                )}
              </Button>

              {/* Bulk Response */}
              {bulkResponse && (
                <div className="mt-4 p-4 rounded-lg border">
                  <div className="flex items-center space-x-2 mb-2">
                    {bulkResponse.successCount > 0 ? (
                      <>
                        <CheckCircle className="w-5 h-5 text-green-500" />
                        <span className="font-semibold text-green-700">Bulk Send Complete</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-5 h-5 text-red-500" />
                        <span className="font-semibold text-red-700">Bulk Send Failed</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm space-y-1">
                    <p>Total Recipients: {bulkResponse.totalRecipients}</p>
                    <p className="text-green-600">Successful: {bulkResponse.successCount}</p>
                    <p className="text-red-600">Failed: {bulkResponse.failureCount}</p>
                  </div>
                  {bulkResponse.errors && bulkResponse.errors.length > 0 && (
                    <div className="mt-3">
                      <h5 className="font-semibold text-red-700 mb-1">Errors:</h5>
                      <ul className="text-sm text-red-600 space-y-1">
                        {bulkResponse.errors.slice(0, 5).map((error, index) => (
                          <li key={index}>• {error}</li>
                        ))}
                        {bulkResponse.errors.length > 5 && (
                          <li>... and {bulkResponse.errors.length - 5} more errors</li>
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* System Recipients Tab */}
        <TabsContent value="system" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Database className="w-5 h-5" />
                <span>System Recipients</span>
              </CardTitle>
              <p className="text-sm text-slate-600 mt-1">
                Send messages to all users who have previously received messages from your system.
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Recipients List */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-semibold text-slate-900">
                    System Recipients ({systemRecipients.length})
                  </h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => refetchRecipients()}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh
                  </Button>
                </div>
                
                {systemRecipients.length > 0 ? (
                  <div className="table-responsive border rounded-lg max-h-60 overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 sticky top-0">
                        <tr>
                          <th className="text-left py-3 px-4 font-medium text-muted-foreground whitespace-nowrap">Phone Number</th>
                          <th className="text-left py-3 px-4 font-medium text-muted-foreground whitespace-nowrap text-center">Messages</th>
                          <th className="text-left py-3 px-4 font-medium text-muted-foreground whitespace-nowrap">Last Message</th>
                        </tr>
                      </thead>
                      <tbody>
                        {systemRecipients.map((recipient, index) => (
                          <tr key={recipient.phoneNumber || `recipient-${index}`} className="border-b border-border hover:bg-muted/50 transition-colors">
                            <td className="py-3 px-4 text-foreground font-medium font-mono whitespace-nowrap">{recipient.phoneNumber}</td>
                            <td className="py-3 px-4 text-muted-foreground text-center whitespace-nowrap">{recipient.messageCount}</td>
                            <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">{new Date(recipient.lastMessageDate).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-8 border rounded-lg">
                    <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                    <p className="text-slate-600">No system recipients found</p>
                    <p className="text-sm text-slate-500">Recipients will appear here after you send your first messages</p>
                  </div>
                )}
              </div>

              {/* Message Input */}
              <div>
                <Label htmlFor="systemMessage">Broadcast Message</Label>
                <Textarea
                  id="systemMessage"
                  placeholder="Type your broadcast message here..."
                  rows={4}
                  value={bulkMessage}
                  onChange={(e) => setBulkMessage(e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-slate-500 mt-1">
                  This message will be sent to all system recipients
                </p>
              </div>

              {/* Send Button */}
              <Button 
                onClick={handleSendToSystemRecipients}
                disabled={sendToSystemRecipientsMutation.isPending || systemRecipients.length === 0}
                className="w-full"
              >
                {sendToSystemRecipientsMutation.isPending ? (
                  <>
                    <Clock className="w-4 h-4 mr-2 animate-spin" />
                    Broadcasting to {systemRecipients.length} recipients...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Broadcast to {systemRecipients.length} Recipients
                  </>
                )}
              </Button>

              {/* Bulk Response */}
              {bulkResponse && activeTab === 'system' && (
                <div className="mt-4 p-4 rounded-lg border">
                  <div className="flex items-center space-x-2 mb-2">
                    {bulkResponse.successCount > 0 ? (
                      <>
                        <CheckCircle className="w-5 h-5 text-green-500" />
                        <span className="font-semibold text-green-700">Broadcast Complete</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-5 h-5 text-red-500" />
                        <span className="font-semibold text-red-700">Broadcast Failed</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm space-y-1">
                    <p>Total Recipients: {bulkResponse.totalRecipients}</p>
                    <p className="text-green-600">Successful: {bulkResponse.successCount}</p>
                    <p className="text-red-600">Failed: {bulkResponse.failureCount}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* API Documentation Quick Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Globe className="w-5 h-5" />
            <span>API Reference</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">Request Format</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Method:</span>
                  <Badge variant="outline">POST</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Content-Type:</span>
                  <span className="font-mono text-slate-900">application/json</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Endpoint:</span>
                  <span className="font-mono text-slate-900">/api/send-message</span>
                </div>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">Response Codes</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Success:</span>
                  <Badge className="bg-green-100 text-green-800">200 OK</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Bad Request:</span>
                  <Badge variant="destructive">400</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Unauthorized:</span>
                  <Badge variant="destructive">401</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Rate Limited:</span>
                  <Badge variant="destructive">429</Badge>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}