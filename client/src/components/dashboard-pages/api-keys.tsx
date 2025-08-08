import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Key, 
  Eye, 
  EyeOff, 
  Copy, 
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  TrendingUp
} from 'lucide-react';

interface ApiKey {
  id: string;
  keyPrefix: string;
  isActive: boolean;
  creditsUsed: number;
  creditsLimit: number;
  createdAt: string;
  lastUsedAt: string | null;
}

export function ApiKeysPage() {
  const [showApiKey, setShowApiKey] = useState(false);
  const [fullApiKey, setFullApiKey] = useState<string>('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: apiKeys, isLoading: apiKeysLoading, error } = useQuery<ApiKey[]>({
    queryKey: ['/api/user/api-keys'],
    retry: false,
  });

  const regenerateApiKeyMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/user/regenerate-api-key');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/api-keys'] });
      
      if (data.apiKey && data.isNew) {
        // New key was created - show it to user
        setFullApiKey(data.apiKey);
        setShowApiKey(true);
        
        toast({
          title: "Permanent API Key Created",
          description: "Your permanent API key has been created and copied to clipboard. Save it securely!",
        });
        
        // Copy full key to clipboard
        navigator.clipboard.writeText(data.apiKey);
      } else {
        // Key already exists
        toast({
          title: "API Key Already Exists",
          description: data.message || "You already have a permanent API key. Use the one you saved when you first generated it.",
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      const errorData = error.data || {};
      
      if (errorData.hasExistingKey) {
        toast({
          title: "Permanent API Key Exists",
          description: "You already have a permanent API key. For security, we cannot display it again. Please use your saved key.",
          variant: "destructive",
        });
      } else if (error.message.includes('403') && error.message.includes('subscription')) {
        toast({
          title: "Subscription Required",
          description: "You need an active subscription to generate API keys. Please choose a subscription plan.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Failed to get API key",
          description: error.message,
          variant: "destructive",
        });
      }
    },
  });

  const activeApiKey = apiKeys?.find(key => key.isActive);
  const usagePercentage = activeApiKey ? (activeApiKey.creditsUsed / activeApiKey.creditsLimit) * 100 : 0;

  const copyApiKey = () => {
    if (fullApiKey) {
      // Copy the full API key if available
      navigator.clipboard.writeText(fullApiKey);
      toast({
        title: "Copied to clipboard",
        description: "Your API key has been copied to clipboard.",
      });
    } else {
      toast({
        title: "Get your API key first",
        description: "Please click 'Get Full API Key' to generate your API key.",
        variant: "destructive",
      });
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getUsageBadgeColor = (percentage: number) => {
    if (percentage > 80) return "bg-red-100 text-red-800";
    if (percentage > 50) return "bg-yellow-100 text-yellow-800";
    return "bg-green-100 text-green-800";
  };

  // Check if error is subscription-related
  const isSubscriptionError = error?.message?.includes('403') && error?.message?.includes('subscription');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">API Keys</h1>
        <p className="text-slate-600 mt-2">Manage your API keys and monitor usage</p>
      </div>

      {isSubscriptionError ? (
        /* Subscription Required Message */
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-8 h-8 text-red-600" />
              <div>
                <h3 className="text-lg font-semibold text-red-900">Subscription Required</h3>
                <p className="text-red-700 mt-1">
                  You need an active subscription to access API keys. Please choose a subscription plan to get started.
                </p>
                <Button className="mt-4 bg-red-600 hover:bg-red-700" size="sm">
                  Choose Subscription Plan
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* API Key Management */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Key className="w-5 h-5" />
                <span>Your API Key</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {apiKeysLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : activeApiKey ? (
                <div>
                  <div className="flex items-center space-x-2">
                    <Input
                      type={showApiKey ? 'text' : 'password'}
                      value={showApiKey && fullApiKey ? fullApiKey : 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6'}
                      readOnly
                      className="flex-1 font-mono text-sm bg-slate-50"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setShowApiKey(!showApiKey)}
                      title={showApiKey ? "Hide API Key" : "Show API Key"}
                    >
                      {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={copyApiKey}
                      title="Copy API Key"
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-slate-500">
                      Keep your API key secure. Do not share it publicly.
                    </p>
                    <p className="text-xs text-blue-600">
                      🔒 This is your permanent API key. It never changes to ensure consistency across your integrations.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-500">
                  <Key className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p>No API key found</p>
                  <p className="text-sm">Generate your permanent API key to start using external integrations</p>
                </div>
              )}

              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => regenerateApiKeyMutation.mutate()}
                  disabled={regenerateApiKeyMutation.isPending}
                >
                  {regenerateApiKeyMutation.isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Getting API Key...
                    </>
                  ) : (
                    <>
                      <Key className="w-4 h-4 mr-2" />
                      {activeApiKey ? 'Access My Permanent Key' : 'Generate Permanent API Key'}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Usage Statistics */}
          {activeApiKey && (
            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-600">Messages Sent</p>
                      <p className="text-3xl font-bold text-slate-900">{activeApiKey.creditsUsed}</p>
                    </div>
                    <div className="p-3 rounded-full bg-blue-100">
                      <TrendingUp className="w-6 h-6 text-blue-600" />
                    </div>
                  </div>
                  <div className="flex items-center mt-2 text-xs text-slate-600">
                    <CheckCircle className="w-3 h-3 mr-1 text-green-500" />
                    Active since {formatDate(activeApiKey.createdAt).split(',')[0]}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-600">Credits Remaining</p>
                      <p className="text-3xl font-bold text-emerald-600">
                        {activeApiKey.creditsLimit - activeApiKey.creditsUsed}
                      </p>
                    </div>
                    <div className="p-3 rounded-full bg-emerald-100">
                      <Key className="w-6 h-6 text-emerald-600" />
                    </div>
                  </div>
                  <div className="flex items-center mt-2 text-xs">
                    <Badge className={getUsageBadgeColor(usagePercentage)}>
                      {usagePercentage.toFixed(1)}% used
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-600">Usage Percentage</p>
                      <p className="text-3xl font-bold text-slate-900">{usagePercentage.toFixed(1)}%</p>
                    </div>
                    <div className="p-3 rounded-full bg-purple-100">
                      <TrendingUp className="w-6 h-6 text-purple-600" />
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-slate-600">
                    {activeApiKey.lastUsedAt 
                      ? `Last used: ${formatDate(activeApiKey.lastUsedAt)}`
                      : 'Never used'
                    }
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Detailed Usage */}
          {activeApiKey && (
            <Card>
              <CardHeader>
                <CardTitle>Usage Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-3">Current Period</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Total Limit:</span>
                          <span className="font-medium">{activeApiKey.creditsLimit} messages</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Messages Sent:</span>
                          <span className="font-medium">{activeApiKey.creditsUsed} messages</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Remaining:</span>
                          <span className="font-medium text-emerald-600">
                            {activeApiKey.creditsLimit - activeApiKey.creditsUsed} messages
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-3">Key Information</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Created:</span>
                          <span className="font-medium">{formatDate(activeApiKey.createdAt)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Status:</span>
                          <Badge className={activeApiKey.isActive ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                            {activeApiKey.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Last Used:</span>
                          <span className="font-medium">
                            {activeApiKey.lastUsedAt ? formatDate(activeApiKey.lastUsedAt) : 'Never'}
                          </span>
                        </div>
                      </div>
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
                          usagePercentage > 80 ? 'bg-red-500' : 
                          usagePercentage > 50 ? 'bg-yellow-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                      />
                    </div>
                    {usagePercentage > 80 && (
                      <p className="text-sm text-red-600 mt-2 flex items-center">
                        <AlertTriangle className="w-4 h-4 mr-1" />
                        You're approaching your usage limit. Consider upgrading your plan.
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* How to Use */}
          <Card>
            <CardHeader>
              <CardTitle>How to Use Your Permanent API Key</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-2">🔒 Permanent API Key Benefits</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Your API key never changes - set it once in your systems</li>
                    <li>• No need to update external integrations when regenerating</li>
                    <li>• Consistent access across all your applications</li>
                    <li>• Secure for long-term automated systems</li>
                  </ul>
                </div>
                <div className="text-sm text-slate-600">
                  <p className="mb-3">Use your API key to send WhatsApp messages from external applications:</p>
                  <ul className="space-y-2">
                    <li className="flex items-center">
                      <CheckCircle className="w-4 h-4 text-emerald-600 mr-2" />
                      Include your API key in the <code className="bg-slate-100 px-1 rounded text-xs">X-API-Key</code> header
                    </li>
                    <li className="flex items-center">
                      <CheckCircle className="w-4 h-4 text-emerald-600 mr-2" />
                      Send POST requests to <code className="bg-slate-100 px-1 rounded text-xs">/api/send-message</code>
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Security Best Practices */}
          <Card>
            <CardHeader>
              <CardTitle>Security Best Practices</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold text-slate-900 mb-3">Do's</h3>
                  <ul className="space-y-2 text-sm text-slate-600">
                    <li className="flex items-start">
                      <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                      Store API keys in environment variables
                    </li>
                    <li className="flex items-start">
                      <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                      Use HTTPS for all API requests
                    </li>
                    <li className="flex items-start">
                      <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                      Rotate keys regularly
                    </li>
                    <li className="flex items-start">
                      <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                      Monitor API usage for anomalies
                    </li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 mb-3">Don'ts</h3>
                  <ul className="space-y-2 text-sm text-slate-600">
                    <li className="flex items-start">
                      <AlertTriangle className="w-4 h-4 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
                      Never commit keys to version control
                    </li>
                    <li className="flex items-start">
                      <AlertTriangle className="w-4 h-4 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
                      Don't share keys in emails or messages
                    </li>
                    <li className="flex items-start">
                      <AlertTriangle className="w-4 h-4 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
                      Avoid hardcoding keys in frontend code
                    </li>
                    <li className="flex items-start">
                      <AlertTriangle className="w-4 h-4 text-red-500 mr-2 mt-0.5 flex-shrink-0" />
                      Don't use keys in URLs or logs
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}