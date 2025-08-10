import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Smartphone, 
  QrCode,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Plus,
  Activity,
  AlertTriangle,
  Info,
  Timer
} from 'lucide-react';

interface WhatsAppInstance {
  id: string;
  instanceId: string;
  sequentialNumber: number;
  displayName?: string;
  phoneNumber: string;
  status: 'connected' | 'disconnected' | 'pending';
  lastConnected?: string;
  qrCode?: string;
  sessionData?: any;
  canReconnect?: boolean;
}

// Subscription countdown component
function SubscriptionCountdown({ endDate, status }: { endDate: string, status: string }) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = +new Date(endDate) - +new Date();
      
      if (difference > 0) {
        setTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60)
        });
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [endDate]);

  const isExpired = timeLeft.days === 0 && timeLeft.hours === 0 && timeLeft.minutes === 0 && timeLeft.seconds === 0;

  return (
    <Card className="border-l-4 border-l-blue-500">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-600 mb-1">
              {status === 'trial' ? 'Free Trial Expires' : 'Subscription Expires'}
            </p>
            {isExpired ? (
              <p className="text-lg font-bold text-red-600">Expired</p>
            ) : (
              <div className="flex items-center space-x-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-slate-900">{timeLeft.days}</p>
                  <p className="text-xs text-slate-500">Days</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-slate-900">{timeLeft.hours}</p>
                  <p className="text-xs text-slate-500">Hours</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-slate-900">{timeLeft.minutes}</p>
                  <p className="text-xs text-slate-500">Min</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-slate-900">{timeLeft.seconds}</p>
                  <p className="text-xs text-slate-500">Sec</p>
                </div>
              </div>
            )}
          </div>
          <Timer className="w-8 h-8 text-blue-500" />
        </div>
      </CardContent>
    </Card>
  );
}

export function InstanceManagementPage() {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [isGeneratingQR, setIsGeneratingQR] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: instanceData, isLoading } = useQuery<{instances: WhatsAppInstance[], maxInstances: number, canAddMore: boolean}>({
    queryKey: ['/api/whatsapp/instances'],
    refetchInterval: 1000, // Poll every 1 second for instant connection feedback
  });

  // Fetch subscription data for countdown timer
  const { data: subscriptionData } = useQuery<{ subscription: { endDate: string; status: string } }>({
    queryKey: ['/api/subscription/current'],
    refetchInterval: 30000, // Refresh every 30 seconds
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
    <div className="space-y-6 overflow-x-hidden max-w-full">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Instance Management</h1>
        <p className="text-slate-600 mt-2">Manage your WhatsApp instances and connections</p>
      </div>

      {/* Subscription Countdown */}
      {subscriptionData?.subscription && (
        <SubscriptionCountdown 
          endDate={subscriptionData.subscription.endDate}
          status={subscriptionData.subscription.status}
        />
      )}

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
                  Instance: <span className="font-mono bg-slate-100 px-2 py-1 rounded">{instances.find(i => i.instanceId === selectedInstanceId)?.displayName || '1'}</span>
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
        <CardHeader className="pb-4">
          <CardTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-2">
              <Smartphone className="w-5 h-5" />
              <span className="text-xl">WhatsApp Instances</span>
            </div>
            <Button 
              size="sm" 
              onClick={() => addInstanceMutation.mutate()}
              disabled={!canAddMore || addInstanceMutation.isPending}
              className="w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 mr-2" />
              {addInstanceMutation.isPending ? 'Adding...' : 'Add Instance'}
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-hidden max-w-full">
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
            <div className="w-full overflow-x-hidden max-w-full">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table className="table-borderless min-w-full">
                  <TableHeader>
                    <TableRow className="border-none hover:bg-transparent">
                      <TableHead className="text-foreground font-semibold min-w-[100px]">Instance</TableHead>
                      <TableHead className="text-foreground font-semibold min-w-[140px]">Phone Number</TableHead>
                      <TableHead className="text-foreground font-semibold min-w-[100px]">Status</TableHead>
                      <TableHead className="text-foreground font-semibold min-w-[140px]">When Linked</TableHead>
                      <TableHead className="text-foreground font-semibold text-right min-w-[120px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {instances.map((instance) => (
                      <TableRow key={instance.id} className="border-none hover:bg-muted/50">
                        <TableCell className="font-mono text-sm bg-muted px-2 py-1 rounded text-foreground">
                          {instance.displayName}
                        </TableCell>
                        <TableCell className="text-foreground">
                          <div className="flex items-center space-x-2">
                            {getStatusIcon(instance.status)}
                            <span className="font-medium truncate">{instance.phoneNumber}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(instance.status)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {instance.lastConnected ? formatDate(instance.lastConnected) : 'Not connected'}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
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
                            
                            {instance.status === 'connected' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => disconnectInstanceMutation.mutate(instance.instanceId)}
                                disabled={disconnectInstanceMutation.isPending}
                              >
                                <XCircle className="w-4 h-4 mr-2" />
                                Disconnect
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden space-y-4">
                {instances.map((instance) => (
                  <Card key={instance.id} className="p-4 border border-border">
                    <div className="space-y-3">
                      {/* Header Row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-sm bg-muted px-2 py-1 rounded text-foreground">
                            {instance.displayName}
                          </span>
                          {getStatusBadge(instance.status)}
                        </div>
                      </div>
                      
                      {/* Phone Number Row */}
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(instance.status)}
                        <span className="font-medium text-foreground break-all">{instance.phoneNumber}</span>
                      </div>
                      
                      {/* Date Row */}
                      <div className="text-sm text-muted-foreground">
                        <span className="font-medium">When Linked: </span>
                        {instance.lastConnected ? formatDate(instance.lastConnected) : 'Not connected'}
                      </div>
                      
                      {/* Actions Row */}
                      <div className="flex flex-wrap gap-2">
                        {instance.status !== 'connected' && instance.canReconnect && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => generateQRMutation.mutate(instance.instanceId)}
                            disabled={isGeneratingQR}
                            className="flex-1 min-w-[120px]"
                          >
                            <QrCode className="w-4 h-4 mr-2" />
                            Generate QR
                          </Button>
                        )}
                        
                        {instance.status === 'connected' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => disconnectInstanceMutation.mutate(instance.instanceId)}
                            disabled={disconnectInstanceMutation.isPending}
                            className="flex-1 min-w-[120px]"
                          >
                            <XCircle className="w-4 h-4 mr-2" />
                            Disconnect
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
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