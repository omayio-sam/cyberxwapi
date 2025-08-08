import { useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Phone, 
  LogOut, 
  Eye, 
  EyeOff, 
  Copy, 
  RefreshCw,
  ExternalLink 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { QRCodeDisplay } from '@/components/qr-code-display';
import { useAuth } from '@/hooks/use-auth';
import { useWhatsApp } from '@/hooks/use-whatsapp';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface ApiKey {
  id: string;
  keyPrefix: string;
  isActive: boolean;
  creditsUsed: number;
  creditsLimit: number;
  createdAt: string;
  lastUsedAt: string | null;
}

interface MessageHistory {
  id: string;
  recipient: string;
  message: string;
  status: string;
  messageId: string | null;
  createdAt: string;
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [showApiKey, setShowApiKey] = useState(false);
  const { user, logout } = useAuth();
  const { status: whatsappStatus, generateQR, isGenerating } = useWhatsApp();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  if (!user) {
    setLocation('/');
    return null;
  }

  const { data: apiKeys, isLoading: apiKeysLoading } = useQuery<ApiKey[]>({
    queryKey: ['/api/user/api-keys'],
  });

  const { data: messageHistory, isLoading: historyLoading } = useQuery<MessageHistory[]>({
    queryKey: ['/api/user/messages'],
  });

  const regenerateApiKeyMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/user/regenerate-api-key');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/api-keys'] });
      toast({
        title: "API Key Regenerated",
        description: "Your new API key has been generated successfully.",
      });
      
      // Show the new API key temporarily
      navigator.clipboard.writeText(data.apiKey);
      toast({
        title: "API Key Copied",
        description: "Your new API key has been copied to clipboard.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to regenerate API key",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const activeApiKey = apiKeys?.find(key => key.isActive);
  const usagePercentage = activeApiKey ? (activeApiKey.creditsUsed / activeApiKey.creditsLimit) * 100 : 0;

  const handleLogout = async () => {
    await logout();
    setLocation('/');
  };

  const copyApiKey = () => {
    if (activeApiKey) {
      navigator.clipboard.writeText(`${activeApiKey.keyPrefix}...`);
      toast({
        title: "API Key Copied",
        description: "API key prefix copied to clipboard.",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'sent':
      case 'delivered':
        return <Badge className="bg-emerald-100 text-emerald-800">Delivered</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getInitials = (email: string) => {
    return email.split('@')[0].substring(0, 2).toUpperCase();
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Phone className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold text-slate-900">CYBERX Dashboard</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center">
                  <span className="text-sm font-medium text-slate-700">
                    {getInitials(user.email)}
                  </span>
                </div>
                <span className="text-sm font-medium text-slate-700">{user.email}</span>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleLogout}
                className="text-slate-500 hover:text-slate-700"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Welcome back!</h1>
          <p className="text-slate-600">Manage your WhatsApp integration and API keys</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* WhatsApp Connection */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>WhatsApp Connection</CardTitle>
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${
                  whatsappStatus?.isConnected ? 'bg-emerald-400' : 'bg-red-400'
                }`} />
                <span className={`text-sm font-medium ${
                  whatsappStatus?.isConnected ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {whatsappStatus?.isConnected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <QRCodeDisplay
                qrCode={whatsappStatus?.qrCode || null}
                isConnected={whatsappStatus?.isConnected || false}
                onGenerateQR={generateQR}
                isGenerating={isGenerating}
              />
              {whatsappStatus?.isConnected && whatsappStatus?.phoneNumber && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Connected Account:</span>
                    <span className="font-medium text-slate-900">{whatsappStatus.phoneNumber}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* API Configuration */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>API Configuration</CardTitle>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-emerald-400 rounded-full" />
                <span className="text-sm font-medium text-emerald-600">Active</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Your API Key</Label>
                <div className="flex items-center space-x-2 mt-2">
                  {apiKeysLoading ? (
                    <Skeleton className="h-10 flex-1" />
                  ) : (
                    <Input
                      type={showApiKey ? 'text' : 'password'}
                      value={activeApiKey ? `${activeApiKey.keyPrefix}${'*'.repeat(56)}` : 'No API key found'}
                      readOnly
                      className="flex-1 font-mono text-sm bg-slate-50"
                    />
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowApiKey(!showApiKey)}
                    disabled={!activeApiKey}
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={copyApiKey}
                    disabled={!activeApiKey}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-slate-500 mt-2">Keep your API key secure. Do not share it publicly.</p>
              </div>

              {/* Usage Statistics */}
              {activeApiKey && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-slate-900 mb-3">Usage This Month</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-2xl font-bold text-slate-900">{activeApiKey.creditsUsed}</div>
                      <div className="text-xs text-slate-600">Messages Sent</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-emerald-600">{activeApiKey.creditsLimit - activeApiKey.creditsUsed}</div>
                      <div className="text-xs text-slate-600">Credits Remaining</div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-slate-600 mb-1">
                      <span>Usage</span>
                      <span>{usagePercentage.toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                        style={{ width: `${usagePercentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Actions */}
              {/* System Credentials */}
              <div className="bg-slate-50 rounded-lg p-4 mb-4">
                <h3 className="text-sm font-medium text-slate-900 mb-3">System Credentials</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Consumer Key:</span>
                    <span className="font-mono text-slate-900">WDz1CyBo6sI78nbkhUHnEEPGbhDAg1iuBqvDNUs9lJyYbN2H</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Consumer Secret:</span>
                    <span className="font-mono text-slate-900">XhsHQe7c3tuAvnWLduGgGq12G9PZI0SYDgAiTfWTx36I5zy04g...</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Shortcode:</span>
                    <span className="font-mono text-slate-900">N/A</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => regenerateApiKeyMutation.mutate()}
                  disabled={regenerateApiKeyMutation.isPending}
                >
                  {regenerateApiKeyMutation.isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Regenerating...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Regenerate API Key
                    </>
                  )}
                </Button>
                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View Documentation
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Recent API Calls</CardTitle>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Timestamp</th>
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Recipient</th>
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Status</th>
                      <th className="text-left py-3 px-4 font-medium text-slate-700">Message ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {messageHistory?.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-8 text-slate-500">
                          No API calls yet. Send your first message to see activity here.
                        </td>
                      </tr>
                    ) : (
                      messageHistory?.map((message) => (
                        <tr key={message.id} className="border-b border-slate-100">
                          <td className="py-3 px-4 text-sm text-slate-600">
                            {formatDate(message.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-sm text-slate-900">{message.recipient}</td>
                          <td className="py-3 px-4">
                            {getStatusBadge(message.status)}
                          </td>
                          <td className="py-3 px-4 text-sm font-mono text-slate-600">
                            {message.messageId || 'N/A'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
            
            {messageHistory && messageHistory.length > 0 && (
              <div className="mt-4 text-center">
                <Button variant="ghost" className="text-blue-600 hover:text-blue-700">
                  View All Activity
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
