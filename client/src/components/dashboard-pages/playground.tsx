import { useState } from 'react';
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
import { 
  Send, 
  Code, 
  Copy, 
  CheckCircle, 
  XCircle, 
  Clock,
  Terminal,
  Globe
} from 'lucide-react';

interface SendMessageResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export function PlaygroundPage() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('text');
  const [response, setResponse] = useState<SendMessageResponse | null>(null);
  const { toast } = useToast();

  // Get user's API keys
  const { data: apiKeys = [], isLoading: loadingKeys } = useQuery<any[]>({
    queryKey: ['/api/user/api-keys'],
  });
  
  const activeApiKey = apiKeys.find(key => key.isActive);

  const sendMessageMutation = useMutation({
    mutationFn: async (data: { to: string; message: string; messageType: string }) => {
      // Use the dashboard testing endpoint which uses JWT authentication
      const response = await apiRequest('POST', '/api/dashboard/send-message', {
        to: data.to,
        message: data.message
      });
      
      // Check if the response is JSON
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      } else {
        // If not JSON, get text and throw error
        const text = await response.text();
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}`);
      }
    },
    onSuccess: (data) => {
      setResponse(data);
      if (data.success) {
        // Invalidate all related caches to update the entire system
        queryClient.invalidateQueries({ queryKey: ['/api/user/messages'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/api-keys'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user/profile'] });
        queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/status'] });
        
        toast({
          title: "✅ Message Sent",
          description: `Message sent successfully! System updated across all areas.`,
        });
        
        // Clear form after successful send
        setPhoneNumber('');
        setMessage('');
        console.log('🔄 System caches invalidated - UI will refresh with latest data');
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

  const pythonExample = `import requests

url = "https://your-domain.replit.app/api/send-message"
headers = {
    "Content-Type": "application/json",
    "X-API-Key": "your-api-key-here"
}
payload = {
    "to": "${phoneNumber || '+254712345678'}",
    "message": "${message || 'Hello from CYBERX API!'}"
}

response = requests.post(url, json=payload, headers=headers)
data = response.json()
print(data)`;

  const phpExample = `<?php
$url = 'https://your-domain.replit.app/api/send-message';
$data = array(
    'to' => '${phoneNumber || '+254712345678'}',
    'message' => '${message || 'Hello from CYBERX API!'}'
);

$options = array(
    'http' => array(
        'header'  => "Content-type: application/json\\r\\nX-API-Key: your-api-key-here\\r\\n",
        'method'  => 'POST',
        'content' => json_encode($data)
    )
);

$context = stream_context_create($options);
$result = file_get_contents($url, false, $context);
$response = json_decode($result, true);

print_r($response);
?>`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">API Playground</h1>
        <p className="text-slate-600 mt-2">Test your WhatsApp API integration in real-time</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Testing Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Terminal className="w-5 h-5" />
              <span>Test Your API</span>
            </CardTitle>
            <p className="text-sm text-slate-600 mt-1">
              This form sends messages directly through your dashboard for testing. For production use, implement the API examples shown below.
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
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="curl">cURL</TabsTrigger>
                <TabsTrigger value="javascript">JavaScript</TabsTrigger>
                <TabsTrigger value="python">Python</TabsTrigger>
                <TabsTrigger value="php">PHP</TabsTrigger>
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

              <TabsContent value="python" className="mt-4">
                <div className="relative">
                  <pre className="text-sm bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto">
                    {pythonExample}
                  </pre>
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(pythonExample)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="php" className="mt-4">
                <div className="relative">
                  <pre className="text-sm bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto">
                    {phpExample}
                  </pre>
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(phpExample)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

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