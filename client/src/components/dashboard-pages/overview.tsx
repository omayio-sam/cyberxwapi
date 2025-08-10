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
        return <CheckCircle className="w-responsive-icon-sm text-green-500" />;
      case 'failed':
        return <XCircle className="w-responsive-icon-sm text-red-500" />;
      case 'pending':
        return <Clock className="w-responsive-icon-sm text-yellow-500" />;
      default:
        return <Clock className="w-responsive-icon-sm text-gray-500" />;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="space-responsive-md overflow-x-hidden max-w-full">
      {/* Header */}
      <div className="space-responsive-xs">
        <h1 className="text-responsive-3xl font-bold text-foreground">Dashboard Overview</h1>
        <p className="text-responsive-base text-muted-foreground">Monitor your WhatsApp API usage and activity</p>
      </div>

      {/* Stats Cards */}
      <div className="grid-responsive-auto gap-responsive-md overflow-x-hidden max-w-full">
        <Card>
          <CardContent className="p-responsive-md">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-responsive-sm font-medium text-muted-foreground">Connection Status</p>
                <p className="text-responsive-xl font-bold text-foreground truncate">
                  {whatsappStatus?.isConnected ? 'Connected' : 'Disconnected'}
                </p>
              </div>
              <div className={`p-3 rounded-full flex-shrink-0 ${
                whatsappStatus?.isConnected ? 'bg-green-100 dark:bg-green-900/20' : 'bg-red-100 dark:bg-red-900/20'
              }`}>
                <Phone className={`w-responsive-icon ${
                  whatsappStatus?.isConnected ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                }`} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-responsive-md">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-responsive-sm font-medium text-muted-foreground">Messages Sent</p>
                <p className="text-responsive-xl font-bold text-foreground">
                  {activeApiKey ? activeApiKey.creditsUsed.toLocaleString() : 0}
                </p>
              </div>
              <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/20 flex-shrink-0">
                <MessageCircle className="w-responsive-icon text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-responsive-md">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-responsive-sm font-medium text-muted-foreground">API Usage</p>
                <p className="text-responsive-xl font-bold text-foreground">
                  {usagePercentage.toFixed(1)}%
                </p>
              </div>
              <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/20 flex-shrink-0">
                <TrendingUp className="w-responsive-icon text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-responsive-md">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-responsive-sm font-medium text-muted-foreground">Credits Remaining</p>
                <p className="text-responsive-xl font-bold text-foreground">
                  {activeApiKey ? (activeApiKey.creditsLimit - activeApiKey.creditsUsed).toLocaleString() : 0}
                </p>
              </div>
              <div className="p-3 rounded-full bg-emerald-100 dark:bg-emerald-900/20 flex-shrink-0">
                <Key className="w-responsive-icon text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid-responsive gap-responsive-md overflow-x-hidden max-w-full">
        {/* WhatsApp Connection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="text-responsive-lg">WhatsApp Connection</span>
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${
                  whatsappStatus?.isConnected ? 'bg-emerald-400' : 'bg-red-400'
                }`} />
                <span className={`text-responsive-sm font-medium ${
                  whatsappStatus?.isConnected ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {whatsappStatus?.isConnected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-responsive-xs">
            <QRCodeDisplay
              qrCode={whatsappStatus?.qrCode || null}
              isConnected={whatsappStatus?.isConnected || false}
              onGenerateQR={generateQR}
              isGenerating={isGenerating}
            />
            {whatsappStatus?.isConnected && whatsappStatus?.phoneNumber && (
              <div className="bg-muted rounded-lg p-responsive-sm mt-4">
                <div className="flex items-center justify-between text-responsive-sm">
                  <span className="text-muted-foreground">Connected Account:</span>
                  <span className="font-medium text-foreground truncate ml-2">{whatsappStatus.phoneNumber}</span>
                </div>
                <div className="flex items-center justify-between text-responsive-sm mt-2">
                  <span className="text-muted-foreground">Instance:</span>
                  <span className="font-medium text-foreground">Instance 1</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Messages */}
        <Card>
          <CardHeader>
            <CardTitle className="text-responsive-lg">Recent Messages</CardTitle>
          </CardHeader>
          <CardContent className="space-responsive-xs">
            {historyLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : recentMessages.length === 0 ? (
              <div className="text-center py-responsive-lg text-muted-foreground">
                <MessageCircle className="w-responsive-icon mx-auto mb-4" />
                <p className="text-responsive-base">No messages sent yet</p>
                <p className="text-responsive-sm">Your API calls will appear here</p>
              </div>
            ) : (
              <div className="space-responsive-xs">
                {recentMessages.map((message, index) => (
                  <div key={message.id || index} className="flex items-center justify-between p-responsive-sm bg-muted rounded-lg">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="text-responsive-sm font-medium text-foreground truncate">{message.recipient}</span>
                        {getStatusIcon(message.status)}
                      </div>
                      <p className="text-responsive-sm text-muted-foreground truncate mt-1">{message.message}</p>
                    </div>
                    <div className="text-responsive-xs text-muted-foreground flex-shrink-0 ml-2">
                      {formatDate(message.createdAt)}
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