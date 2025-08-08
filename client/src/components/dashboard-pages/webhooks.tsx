import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Webhook, 
  Plus,
  Edit,
  Trash2,
  TestTube,
  CheckCircle,
  XCircle,
  Clock,
  ExternalLink
} from 'lucide-react';

interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  isActive: boolean;
  events: string[];
  secret: string;
  lastTriggered?: string;
  responseTime?: number;
  status: 'healthy' | 'error' | 'pending';
}

export function WebhooksPage() {
  const [isCreating, setIsCreating] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookEndpoint | null>(null);
  const [newWebhook, setNewWebhook] = useState({
    name: '',
    url: '',
    events: [] as string[],
  });
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Mock data for now - in real implementation, this would come from the API
  const mockWebhooks: WebhookEndpoint[] = [
    {
      id: '1',
      name: 'Message Delivery Webhook',
      url: 'https://your-app.com/webhook/delivery',
      isActive: true,
      events: ['message.delivered', 'message.failed'],
      secret: 'whsec_1234567890',
      lastTriggered: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      responseTime: 245,
      status: 'healthy'
    },
    {
      id: '2',
      name: 'Status Updates',
      url: 'https://your-app.com/webhook/status',
      isActive: false,
      events: ['connection.lost', 'connection.restored'],
      secret: 'whsec_0987654321',
      status: 'pending'
    }
  ];

  const { data: webhooks = mockWebhooks, isLoading } = useQuery<WebhookEndpoint[]>({
    queryKey: ['/api/user/webhooks'],
    initialData: mockWebhooks,
  });

  const availableEvents = [
    'message.sent',
    'message.delivered', 
    'message.failed',
    'connection.lost',
    'connection.restored',
    'qr.generated',
    'session.authenticated'
  ];

  const createWebhookMutation = useMutation({
    mutationFn: async (webhookData: typeof newWebhook) => {
      // Mock implementation
      return new Promise(resolve => setTimeout(resolve, 1000));
    },
    onSuccess: () => {
      toast({
        title: "Webhook Created",
        description: "Your webhook endpoint has been created successfully.",
      });
      setIsCreating(false);
      setNewWebhook({ name: '', url: '', events: [] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/webhooks'] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create webhook endpoint.",
        variant: "destructive",
      });
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: async (webhookId: string) => {
      // Mock implementation
      return new Promise(resolve => setTimeout(resolve, 1500));
    },
    onSuccess: () => {
      toast({
        title: "Test Successful",
        description: "Webhook test payload sent successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Test Failed",
        description: "Failed to send test payload to webhook.",
        variant: "destructive",
      });
    },
  });

  const toggleWebhook = async (webhookId: string, isActive: boolean) => {
    // Mock implementation
    toast({
      title: isActive ? "Webhook Enabled" : "Webhook Disabled",
      description: `Webhook has been ${isActive ? 'enabled' : 'disabled'}.`,
    });
  };

  const getStatusIcon = (status: WebhookEndpoint['status']) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Webhooks</h1>
          <p className="text-slate-600 mt-2">Configure webhook endpoints to receive real-time notifications</p>
        </div>
        <Button onClick={() => setIsCreating(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Webhook
        </Button>
      </div>

      {/* Create Webhook Form */}
      {isCreating && (
        <Card>
          <CardHeader>
            <CardTitle>Create New Webhook</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name">Webhook Name</Label>
              <Input
                id="name"
                placeholder="e.g., Message Delivery Notifications"
                value={newWebhook.name}
                onChange={(e) => setNewWebhook({ ...newWebhook, name: e.target.value })}
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="url">Endpoint URL</Label>
              <Input
                id="url"
                type="url"
                placeholder="https://your-app.com/webhook"
                value={newWebhook.url}
                onChange={(e) => setNewWebhook({ ...newWebhook, url: e.target.value })}
                className="mt-1"
              />
              <p className="text-xs text-slate-500 mt-1">
                Must be a valid HTTPS URL that can receive POST requests
              </p>
            </div>

            <div>
              <Label>Events to Subscribe</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {availableEvents.map((event) => (
                  <div key={event} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={event}
                      checked={newWebhook.events.includes(event)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setNewWebhook({ ...newWebhook, events: [...newWebhook.events, event] });
                        } else {
                          setNewWebhook({ ...newWebhook, events: newWebhook.events.filter(e => e !== event) });
                        }
                      }}
                      className="rounded border-slate-300"
                    />
                    <Label htmlFor={event} className="text-sm font-normal">{event}</Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex space-x-2 pt-4">
              <Button
                onClick={() => createWebhookMutation.mutate(newWebhook)}
                disabled={!newWebhook.name || !newWebhook.url || newWebhook.events.length === 0 || createWebhookMutation.isPending}
              >
                {createWebhookMutation.isPending ? 'Creating...' : 'Create Webhook'}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsCreating(false);
                  setNewWebhook({ name: '', url: '', events: [] });
                }}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Webhooks List */}
      <div className="space-y-4">
        {webhooks.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Webhook className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">No Webhooks Configured</h3>
              <p className="text-slate-600 mb-4">
                Set up webhook endpoints to receive real-time notifications about message delivery, connection status, and more.
              </p>
              <Button onClick={() => setIsCreating(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Webhook
              </Button>
            </CardContent>
          </Card>
        ) : (
          webhooks.map((webhook) => (
            <Card key={webhook.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-semibold text-slate-900">{webhook.name}</h3>
                      {getStatusIcon(webhook.status)}
                      <Badge variant={webhook.isActive ? "default" : "secondary"}>
                        {webhook.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center space-x-2 mb-3">
                      <ExternalLink className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-600 font-mono">{webhook.url}</span>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <span className="text-sm font-medium text-slate-700">Events: </span>
                        <div className="inline-flex flex-wrap gap-1">
                          {webhook.events.map((event) => (
                            <Badge key={event} variant="outline" className="text-xs">
                              {event}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      
                      {webhook.lastTriggered && (
                        <div className="flex items-center space-x-4 text-sm text-slate-600">
                          <span>Last triggered: {formatDate(webhook.lastTriggered)}</span>
                          {webhook.responseTime && (
                            <span>Response time: {webhook.responseTime}ms</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={webhook.isActive}
                      onCheckedChange={(checked) => toggleWebhook(webhook.id, checked)}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => testWebhookMutation.mutate(webhook.id)}
                      disabled={testWebhookMutation.isPending}
                    >
                      {testWebhookMutation.isPending ? (
                        <Clock className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <TestTube className="w-4 h-4 mr-1" />
                      )}
                      Test
                    </Button>
                    <Button variant="outline" size="sm">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Documentation */}
      <Card>
        <CardHeader>
          <CardTitle>Webhook Documentation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">Available Events</h3>
              <div className="space-y-2 text-sm">
                <div><code className="text-xs bg-slate-100 px-2 py-1 rounded">message.sent</code> - Message was sent successfully</div>
                <div><code className="text-xs bg-slate-100 px-2 py-1 rounded">message.delivered</code> - Message was delivered to recipient</div>
                <div><code className="text-xs bg-slate-100 px-2 py-1 rounded">message.failed</code> - Message delivery failed</div>
                <div><code className="text-xs bg-slate-100 px-2 py-1 rounded">connection.lost</code> - WhatsApp connection lost</div>
                <div><code className="text-xs bg-slate-100 px-2 py-1 rounded">connection.restored</code> - WhatsApp connection restored</div>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">Webhook Security</h3>
              <div className="space-y-2 text-sm text-slate-600">
                <div>• All webhook payloads are signed with HMAC-SHA256</div>
                <div>• Verify the signature using your webhook secret</div>
                <div>• Webhook endpoints must respond with 2xx status code</div>
                <div>• Failed webhooks will be retried up to 3 times</div>
                <div>• Timeout after 30 seconds</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
