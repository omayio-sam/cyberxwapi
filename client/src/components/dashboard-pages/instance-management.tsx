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
  Smartphone, 
  QrCode,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Trash2,
  Plus,
  Settings,
  Activity,
  AlertTriangle,
  Info
} from 'lucide-react';

interface WhatsAppInstance {
  id: string;
  instanceId: string;
  phoneNumber: string;
  status: 'connected' | 'disconnected' | 'pending';
  lastConnected?: string;
  qrCode?: string;
  sessionData?: any;
  canReconnect?: boolean;
}

export function InstanceManagementPage() {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [isGeneratingQR, setIsGeneratingQR] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: instanceData, isLoading } = useQuery<{instances: WhatsAppInstance[], maxInstances: number, canAddMore: boolean}>({
    queryKey: ['/api/whatsapp/instances'],
  });

  const instances = instanceData?.instances || [];
  const maxInstances = instanceData?.maxInstances || 1;
  const canAddMore = instanceData?.canAddMore || false;

  const generateQRMutation = useMutation({
    mutationFn: async (instanceId: string) => {
      setIsGeneratingQR(true);
      try {
        // Generate real QR code from Baileys via API
        const response = await apiRequest('POST', '/api/whatsapp/generate-qr');
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return await response.json();
        } else {
          const text = await response.text();
          throw new Error(`Server error: ${text}`);
        }
      } catch (error) {
        setIsGeneratingQR(false);
        throw error;
      }
    },
    onSuccess: (data, instanceId) => {
      setQrCode(data.qrCode);
      setSelectedInstanceId(instanceId);
      setIsGeneratingQR(false);
      toast({
        title: "QR Code Generated",
        description: "Scan the QR code with your WhatsApp to connect.",
      });
      // Refresh instances after generating QR
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/instances'] });
    },
    onError: (error: any) => {
      setIsGeneratingQR(false);
      toast({
        title: "Error",
        description: error.message || "Failed to generate QR code. Please try again.",
        variant: "destructive",
      });
    },
  });

  const disconnectInstanceMutation = useMutation({
    mutationFn: async (instanceId: string) => {
      // Real API call to disconnect WhatsApp session
      await apiRequest('POST', '/api/whatsapp/disconnect', { instanceId });
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/instances'] });
      setQrCode(null); // Clear QR code if showing
      toast({
        title: "Instance Disconnected",
        description: "WhatsApp instance has been disconnected and removed.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to disconnect instance. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteInstanceMutation = useMutation({
    mutationFn: async (instanceId: string) => {
      // Real API call to delete instance
      await apiRequest('DELETE', `/api/whatsapp/instance/${instanceId}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/instances'] });
      setQrCode(null); // Clear QR code if showing
      toast({
        title: "Instance Deleted",
        description: "WhatsApp instance has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete instance. Please try again.",
        variant: "destructive",
      });
    },
  });

  const addInstanceMutation = useMutation({
    mutationFn: async () => {
      try {
        // Real API call to add new instance
        const response = await apiRequest('POST', '/api/whatsapp/add-instance');
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return await response.json();
        } else {
          const text = await response.text();
          throw new Error(`Server error: ${text}`);
        }
      } catch (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/instances'] });
      toast({
        title: "Instance Added",
        description: "New WhatsApp instance has been created successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: error.requiresUpgrade ? "Upgrade Required" : "Error",
        description: error.message || "Failed to add instance. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getStatusIcon = (status: WhatsAppInstance['status']) => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'disconnected':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: WhatsAppInstance['status']) => {
    switch (status) {
      case 'connected':
        return <Badge className="bg-green-100 text-green-800">Connected</Badge>;
      case 'disconnected':
        return <Badge variant="destructive">Disconnected</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Instance Management</h1>
        <p className="text-slate-600 mt-2">Manage your WhatsApp instances and connections</p>
      </div>

      {/* QR Code Section */}
      {(qrCode && selectedInstanceId) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <QrCode className="w-5 h-5" />
              <span>QR Code - Scan with WhatsApp</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white p-4 rounded-lg border border-slate-200">
                <img src={qrCode} alt="WhatsApp QR Code" className="w-64 h-64" />
              </div>
              <div className="text-center">
                <p className="text-sm text-slate-600 mb-2">
                  Instance: <span className="font-mono bg-slate-100 px-2 py-1 rounded">{selectedInstanceId}</span>
                </p>
                <p className="text-xs text-slate-500">
                  Open WhatsApp on your phone, go to Settings → Linked Devices → Link a Device, and scan this QR code
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => generateQRMutation.mutate(selectedInstanceId)}
                disabled={isGeneratingQR}
              >
                {isGeneratingQR ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh QR Code
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instances List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Smartphone className="w-5 h-5" />
              <span>WhatsApp Instances</span>
            </div>
            <Button 
              size="sm" 
              onClick={() => addInstanceMutation.mutate()}
              disabled={!canAddMore || addInstanceMutation.isPending}
            >
              <Plus className="w-4 h-4 mr-2" />
              {addInstanceMutation.isPending ? 'Adding...' : 'Add Instance'}
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : instances.length === 0 ? (
            <div className="text-center py-12">
              <Smartphone className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">No Instances Found</h3>
              <p className="text-slate-600 mb-4">
                Create your first WhatsApp instance to start sending messages
              </p>
              <Button onClick={() => addInstanceMutation.mutate()}>
                <Plus className="w-4 h-4 mr-2" />
                Create Instance
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {instances.map((instance) => (
                <div key={instance.id} className="border border-slate-200 rounded-lg p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-4">
                      {getStatusIcon(instance.status)}
                      <div>
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-slate-900">
                            {instance.phoneNumber}
                          </h3>
                          {getStatusBadge(instance.status)}
                        </div>
                        <div className="space-y-1 text-sm text-slate-600">
                          <div className="flex items-center space-x-4">
                            <span>Instance ID: <span className="font-mono bg-slate-100 px-2 py-1 rounded text-xs">{instance.instanceId}</span></span>
                            {instance.lastConnected && (
                              <span>Last connected: {formatDate(instance.lastConnected)}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      {instance.status !== 'connected' && instance.canReconnect && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => generateQRMutation.mutate(instance.instanceId)}
                          disabled={isGeneratingQR}
                        >
                          <QrCode className="w-4 h-4 mr-2" />
                          Generate QR
                        </Button>
                      )}
                      
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => console.log('Manage instance settings:', instance.id)}
                      >
                        <Settings className="w-4 h-4 mr-2" />
                        Settings
                      </Button>

                      {instance.status === 'connected' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => disconnectInstanceMutation.mutate(instance.id)}
                          disabled={disconnectInstanceMutation.isPending}
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Disconnect
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => {
                          if (confirm('Are you sure you want to delete this instance?')) {
                            deleteInstanceMutation.mutate(instance.id);
                          }
                        }}
                        disabled={deleteInstanceMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </div>
                  </div>

                  {/* Additional Instance Info */}
                  {instance.status === 'connected' && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <div className="flex items-center space-x-6 text-sm">
                        <div className="flex items-center space-x-2 text-green-600">
                          <Activity className="w-4 h-4" />
                          <span>Active</span>
                        </div>
                        <div className="flex items-center space-x-2 text-slate-600">
                          <Info className="w-4 h-4" />
                          <span>Ready to send messages</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {instance.status === 'disconnected' && instance.canReconnect && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <div className="flex items-center space-x-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                        <AlertTriangle className="w-4 h-4 text-orange-600 flex-shrink-0" />
                        <div className="text-sm">
                          <p className="font-medium text-orange-800">Instance Disconnected</p>
                          <p className="text-orange-700">Generate a new QR code to reconnect this instance</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>How to Connect WhatsApp</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">For New Connections</h3>
              <ol className="space-y-2 text-sm text-slate-600">
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">1</span>
                  Click "Generate QR" on a disconnected instance
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">2</span>
                  Open WhatsApp on your phone
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">3</span>
                  Go to Settings → Linked Devices → Link a Device
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">4</span>
                  Scan the QR code displayed above
                </li>
              </ol>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">Important Notes</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                <li className="flex items-start">
                  <AlertTriangle className="w-4 h-4 text-yellow-500 mr-2 mt-0.5 flex-shrink-0" />
                  QR codes expire after 20 seconds for security
                </li>
                <li className="flex items-start">
                  <Info className="w-4 h-4 text-blue-500 mr-2 mt-0.5 flex-shrink-0" />
                  Free trial users can reconnect within 3 days
                </li>
                <li className="flex items-start">
                  <CheckCircle className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                  Multiple instances allow managing different numbers
                </li>
                <li className="flex items-start">
                  <Activity className="w-4 h-4 text-purple-500 mr-2 mt-0.5 flex-shrink-0" />
                  Connected instances can send messages via API
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}