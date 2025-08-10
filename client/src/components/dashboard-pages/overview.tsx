import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Phone, 
  MessageCircle, 
  Key, 
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { QRCodeDisplay } from '@/components/qr-code-display';
import { useWhatsApp } from '@/hooks/use-whatsapp';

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

export function OverviewPage() {
  const { status: whatsappStatus, generateQR, isGenerating } = useWhatsApp();
  
  const { data: apiKeys, isLoading: apiKeysLoading } = useQuery<ApiKey[]>({
    queryKey: ['/api/user/api-keys'],
  });

  const { data: messageHistory, isLoading: historyLoading } = useQuery<MessageHistory[]>({
    queryKey: ['/api/user/messages'],
  });

  const activeApiKey = apiKeys?.find(key => key.isActive);
  const usagePercentage = activeApiKey ? (activeApiKey.creditsUsed / activeApiKey.creditsLimit) * 100 : 0;
  const recentMessages = messageHistory?.slice(0, 5) || [];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
      case 'delivered':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="space-y-8 overflow-x-hidden max-w-full">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Dashboard Overview</h1>
        <p className="text-lg text-muted-foreground">Monitor your WhatsApp API usage and activity</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 overflow-x-hidden max-w-full">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-muted-foreground mb-2">Connection Status</p>
                <p className="text-2xl font-bold text-foreground truncate">
                  {whatsappStatus?.isConnected ? 'Connected' : 'Disconnected'}
                </p>
              </div>
              <div className={`p-3 rounded-full flex-shrink-0 ${
                whatsappStatus?.isConnected ? 'bg-green-100 dark:bg-green-900/20' : 'bg-red-100 dark:bg-red-900/20'
              }`}>
                <Phone className={`h-6 w-6 ${
                  whatsappStatus?.isConnected ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                }`} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-muted-foreground mb-2">Messages Sent</p>
                <p className="text-2xl font-bold text-foreground">
                  {activeApiKey ? activeApiKey.creditsUsed.toLocaleString() : 0}
                </p>
              </div>
              <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/20 flex-shrink-0">
                <MessageCircle className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-muted-foreground mb-2">API Usage</p>
                <p className="text-2xl font-bold text-foreground">
                  {usagePercentage.toFixed(1)}%
                </p>
              </div>
              <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/20 flex-shrink-0">
                <TrendingUp className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-muted-foreground mb-2">Credits Remaining</p>
                <p className="text-2xl font-bold text-foreground">
                  {activeApiKey ? (activeApiKey.creditsLimit - activeApiKey.creditsUsed).toLocaleString() : 0}
                </p>
              </div>
              <div className="p-3 rounded-full bg-emerald-100 dark:bg-emerald-900/20 flex-shrink-0">
                <Key className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 overflow-x-hidden max-w-full">
        {/* WhatsApp Connection */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center justify-between text-xl">
              <span>WhatsApp Connection</span>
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
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <QRCodeDisplay
              qrCode={whatsappStatus?.qrCode || null}
              isConnected={whatsappStatus?.isConnected || false}
              onGenerateQR={generateQR}
              isGenerating={isGenerating}
            />
            {whatsappStatus?.isConnected && whatsappStatus?.phoneNumber && (
              <div className="bg-muted rounded-lg p-4 mt-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Connected Account:</span>
                    <span className="font-medium text-foreground truncate ml-2">{whatsappStatus.phoneNumber}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Instance:</span>
                    <span className="font-medium text-foreground">Instance 1</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Messages */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Recent Messages</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {historyLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : recentMessages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <MessageCircle className="w-12 h-12 mx-auto mb-4" />
                <p className="text-base font-medium">No messages sent yet</p>
                <p className="text-sm">Your API calls will appear here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentMessages.map((message, index) => (
                  <div key={message.id || index} className="p-4 bg-muted rounded-lg border-l-4 border-l-blue-500">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium text-foreground">{message.recipient}</span>
                          {getStatusIcon(message.status)}
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed break-words">{message.message}</p>
                      </div>
                      <div className="text-xs text-muted-foreground flex-shrink-0 ml-4 mt-1">
                        {formatDate(message.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* API Key Usage */}
      {activeApiKey && (
        <Card>
          <CardHeader>
            <CardTitle>API Key Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-slate-900">{activeApiKey.creditsUsed}</div>
                <div className="text-sm text-slate-600">Messages Sent</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-emerald-600">
                  {activeApiKey.creditsLimit - activeApiKey.creditsUsed}
                </div>
                <div className="text-sm text-slate-600">Credits Remaining</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600">
                  {usagePercentage.toFixed(1)}%
                </div>
                <div className="text-sm text-slate-600">Usage</div>
              </div>
            </div>
            <div className="mt-6">
              <div className="flex justify-between text-sm text-slate-600 mb-2">
                <span>Usage Progress</span>
                <span>{usagePercentage.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3">
                <div 
                  className={`h-3 rounded-full transition-all duration-300 ${
                    usagePercentage > 80 ? 'bg-red-500' : usagePercentage > 50 ? 'bg-yellow-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${usagePercentage}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}