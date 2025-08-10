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
  Timer,
  Key,
  Phone,
  Copy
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
  pairCode?: string;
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
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [isGeneratingQR, setIsGeneratingQR] = useState(false);
  const [isGeneratingPairCode, setIsGeneratingPairCode] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const [connectionMethod, setConnectionMethod] = useState<'qr' | 'pair'>('qr');
  const [phoneNumberForPairing, setPhoneNumberForPairing] = useState('');
  const [isWaitingConnection, setIsWaitingConnection] = useState(false);
  const [qrScanned, setQrScanned] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: instanceData, isLoading } = useQuery<{instances: WhatsAppInstance[], maxInstances: number, canAddMore: boolean}>({
    queryKey: ['/api/whatsapp/instances'],
    refetchInterval: 500, // Poll every 500ms for faster connection detection
  });

  // Fetch subscription data for countdown timer
  const { data: subscriptionData } = useQuery<{ subscription: { endDate: string; status: string } }>({
    queryKey: ['/api/subscription/current'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const instances = instanceData?.instances || [];
  const maxInstances = instanceData?.maxInstances || 1;
  const canAddMore = instanceData?.canAddMore || false;

  // Monitor connection status and handle successful connections
  useEffect(() => {
    if (instances.length > 0) {
      const connectedInstance = instances.find(instance => instance.status === 'connected');
      
      if (connectedInstance && (isWaitingConnection || qrScanned)) {
        // Connection successful - show success and redirect
        setIsWaitingConnection(false);
        setQrScanned(false);
        setQrCode(null);
        setPairCode(null);
        
        toast({
          title: "WhatsApp Connected!",
          description: `Successfully connected ${connectedInstance.phoneNumber}. Redirecting to instances...`,
        });
        
        // Clear QR/pair code states after successful connection
        setTimeout(() => {
          setSelectedInstanceId(null);
        }, 1000);
      }
    }
  }, [instances, isWaitingConnection, qrScanned, toast]);

  const generateQRMutation = useMutation({
    mutationFn: async (instanceId: string) => {
      setIsGeneratingQR(true);
      setPairCode(null); // Clear any existing pair code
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
      setConnectionMethod('qr');
      setQrScanned(false);
      setIsWaitingConnection(false);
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

  const generatePairCodeMutation = useMutation({
    mutationFn: async (instanceId: string) => {
      setIsGeneratingPairCode(true);
      setQrCode(null); // Clear any existing QR code
      try {
        if (!phoneNumberForPairing) {
          throw new Error('Please enter your phone number');
        }
        
        // Generate pair code from Baileys via API using instance-specific endpoint
        const response = await apiRequest('POST', `/api/whatsapp/${instanceId}/pair-code`, {
          phoneNumber: phoneNumberForPairing
        });
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return await response.json();
        } else {
          const text = await response.text();
          throw new Error(`Server error: ${text}`);
        }
      } catch (error) {
        setIsGeneratingPairCode(false);
        throw error;
      }
    },
    onSuccess: (data, instanceId) => {
      setPairCode(data.pairCode);
      setSelectedInstanceId(instanceId);
      setIsGeneratingPairCode(false);
      setConnectionMethod('pair');
      toast({
        title: "Pair Code Generated",
        description: "Enter this code in your WhatsApp app to connect.",
      });
      // Refresh instances after generating pair code
      queryClient.invalidateQueries({ queryKey: ['/api/whatsapp/instances'] });
    },
    onError: (error: any) => {
      setIsGeneratingPairCode(false);
      toast({
        title: "Error",
        description: error.message || "Failed to generate pair code. Please try again.",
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

      {/* WhatsApp Connection Section */}
      {(qrCode || pairCode || selectedInstanceId) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              {connectionMethod === 'qr' ? (
                <>
                  <QrCode className="w-5 h-5" />
                  <span>QR Code Connection</span>
                </>
              ) : (
                <>
                  <Key className="w-5 h-5" />
                  <span>Pair Code Connection</span>
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Connection Method Tabs */}
              <div className="flex rounded-lg bg-muted p-1 max-w-md mx-auto">
                <button
                  onClick={() => {
                    setConnectionMethod('qr');
                    setQrCode(null);
                    setPairCode(null);
                  }}
                  className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    connectionMethod === 'qr' 
                      ? 'bg-background text-foreground shadow-sm' 
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span className="hidden sm:inline">QR Code</span>
                </button>
                <button
                  onClick={() => {
                    setConnectionMethod('pair');
                    setQrCode(null);
                    setPairCode(null);
                  }}
                  className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    connectionMethod === 'pair' 
                      ? 'bg-background text-foreground shadow-sm' 
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Key className="w-4 h-4" />
                  <span className="hidden sm:inline">Pair Code</span>
                </button>
              </div>

              {/* QR Code Method */}
              {connectionMethod === 'qr' && (
                <div className="space-y-4">
                  {isWaitingConnection ? (
                    <div className="flex flex-col items-center space-y-6 py-8">
                      <div className="flex flex-col items-center space-y-4">
                        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                        <div className="text-center">
                          <h3 className="text-lg font-semibold text-foreground mb-2">Connecting to WhatsApp...</h3>
                          <p className="text-sm text-muted-foreground max-w-md">
                            Please wait while we establish the connection. This may take a few moments.
                          </p>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  ) : qrCode ? (
                    <div className="flex flex-col items-center space-y-4">
                      <div className="bg-white p-4 rounded-lg border border-slate-200 mx-auto">
                        <img 
                          src={qrCode} 
                          alt="WhatsApp QR Code" 
                          className="w-48 h-48 sm:w-64 sm:h-64"
                          onClick={() => {
                            setQrScanned(true);
                            setIsWaitingConnection(true);
                            toast({
                              title: "QR Code Scanned",
                              description: "Waiting for WhatsApp connection...",
                            });
                          }}
                        />
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-slate-600 mb-2">
                          Instance: <span className="font-mono bg-slate-100 px-2 py-1 rounded">{instances.find(i => i.instanceId === selectedInstanceId)?.displayName || '1'}</span>
                        </p>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          Open WhatsApp → Settings → Linked Devices → Link a Device, then scan this QR code
                        </p>
                        <p className="text-xs text-blue-600 font-medium mt-2">
                          Click the QR code after scanning to detect connection faster
                        </p>
                      </div>
                      <div className="flex space-x-3">
                        <Button
                          variant="outline"
                          onClick={() => generateQRMutation.mutate(selectedInstanceId!)}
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
                        <Button
                          onClick={() => {
                            setQrScanned(true);
                            setIsWaitingConnection(true);
                            toast({
                              title: "Checking Connection",
                              description: "Verifying WhatsApp connection status...",
                            });
                          }}
                          disabled={isWaitingConnection}
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          I've Scanned It
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center space-y-4">
                      <p className="text-muted-foreground">Click the button below to generate a QR code for scanning with your phone</p>
                      <Button
                        onClick={() => generateQRMutation.mutate(selectedInstanceId!)}
                        disabled={isGeneratingQR}
                        size="lg"
                      >
                        {isGeneratingQR ? (
                          <>
                            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                            Generating QR Code...
                          </>
                        ) : (
                          <>
                            <QrCode className="w-4 h-4 mr-2" />
                            Generate QR Code
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Pair Code Method */}
              {connectionMethod === 'pair' && (
                <div className="space-y-4">
                  {!pairCode ? (
                    <div className="max-w-md mx-auto space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-foreground mb-2">
                          Your WhatsApp Phone Number
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="tel"
                            value={phoneNumberForPairing}
                            onChange={(e) => setPhoneNumberForPairing(e.target.value)}
                            placeholder="254712345678"
                            className="flex-1 px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                          />
                          <Button
                            onClick={() => generatePairCodeMutation.mutate(selectedInstanceId!)}
                            disabled={isGeneratingPairCode || !phoneNumberForPairing}
                            className="w-full sm:w-auto"
                          >
                            {isGeneratingPairCode ? (
                              <>
                                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                Generating...
                              </>
                            ) : (
                              <>
                                <Key className="w-4 h-4 mr-2" />
                                Generate Code
                              </>
                            )}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          Enter your phone number with country code (e.g., 254712345678 for Kenya)
                        </p>
                      </div>
                    </div>
                  ) : isWaitingConnection ? (
                    <div className="flex flex-col items-center space-y-6 py-8">
                      <div className="flex flex-col items-center space-y-4">
                        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                        <div className="text-center">
                          <h3 className="text-lg font-semibold text-foreground mb-2">Connecting to WhatsApp...</h3>
                          <p className="text-sm text-muted-foreground max-w-md">
                            Please wait while we establish the connection. This may take a few moments.
                          </p>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center space-y-4 max-w-md mx-auto">
                      <div className="bg-muted p-6 rounded-lg">
                        <div className="text-3xl sm:text-4xl font-mono font-bold text-primary mb-2">
                          {pairCode}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Instance: <span className="font-mono bg-background px-2 py-1 rounded">{instances.find(i => i.instanceId === selectedInstanceId)?.displayName || '1'}</span>
                        </p>
                      </div>
                      <div className="text-left bg-background/50 rounded-lg p-4 border">
                        <h4 className="font-semibold text-foreground mb-3 text-center">
                          Follow these steps to link your WhatsApp:
                        </h4>
                        <ol className="text-sm text-muted-foreground space-y-2">
                          <li className="flex items-start">
                            <span className="inline-flex items-center justify-center w-6 h-6 bg-primary/10 rounded-full text-primary text-xs font-bold mr-3 mt-0.5">1</span>
                            Open WhatsApp on your phone ({phoneNumberForPairing})
                          </li>
                          <li className="flex items-start">
                            <span className="inline-flex items-center justify-center w-6 h-6 bg-primary/10 rounded-full text-primary text-xs font-bold mr-3 mt-0.5">2</span>
                            Go to <strong>Settings → Linked Devices</strong>
                          </li>
                          <li className="flex items-start">
                            <span className="inline-flex items-center justify-center w-6 h-6 bg-primary/10 rounded-full text-primary text-xs font-bold mr-3 mt-0.5">3</span>
                            Tap <strong>"Link a Device"</strong>
                          </li>
                          <li className="flex items-start">
                            <span className="inline-flex items-center justify-center w-6 h-6 bg-primary/10 rounded-full text-primary text-xs font-bold mr-3 mt-0.5">4</span>
                            Tap <strong>"Link with phone number instead"</strong>
                          </li>
                          <li className="flex items-start">
                            <span className="inline-flex items-center justify-center w-6 h-6 bg-primary/10 rounded-full text-primary text-xs font-bold mr-3 mt-0.5">5</span>
                            Enter the code: <span className="font-mono font-bold bg-primary/10 px-2 py-1 rounded">{pairCode}</span>
                          </li>
                        </ol>
                        <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                          <p className="text-xs text-blue-700 dark:text-blue-300">
                            <strong>Important:</strong> WhatsApp may not show an automatic notification. You need to manually navigate to Settings → Linked Devices → Link a Device to see the option to enter the pair code.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 justify-center mt-4">
                        <Button
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(pairCode);
                            toast({ title: "Copied!", description: "Pair code copied to clipboard" });
                          }}
                          className="w-full sm:w-auto"
                        >
                          <Copy className="w-4 h-4 mr-2" />
                          Copy Code
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => generatePairCodeMutation.mutate(selectedInstanceId!)}
                          disabled={isGeneratingPairCode}
                          className="w-full sm:w-auto"
                        >
                          {isGeneratingPairCode ? (
                            <>
                              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                              Generating...
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-4 h-4 mr-2" />
                              Refresh Code
                            </>
                          )}
                        </Button>
                        <Button
                          onClick={() => {
                            setIsWaitingConnection(true);
                            toast({
                              title: "Checking Connection",
                              description: "Verifying WhatsApp connection status...",
                            });
                          }}
                          disabled={isWaitingConnection}
                          className="w-full sm:w-auto"
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          I've Entered It
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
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
                          <div className="flex items-center justify-end space-x-1 lg:space-x-2">
                            {instance.status !== 'connected' && instance.canReconnect && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedInstanceId(instance.instanceId);
                                    setConnectionMethod('qr');
                                    setQrCode(null);
                                    setPairCode(null);
                                  }}
                                  disabled={isGeneratingQR}
                                  className="min-w-[80px]"
                                >
                                  <QrCode className="w-4 h-4 lg:mr-2" />
                                  <span className="hidden lg:inline">QR Code</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedInstanceId(instance.instanceId);
                                    setConnectionMethod('pair');
                                    setQrCode(null);
                                    setPairCode(null);
                                  }}
                                  disabled={isGeneratingPairCode}
                                  className="min-w-[80px]"
                                >
                                  <Key className="w-4 h-4 lg:mr-2" />
                                  <span className="hidden lg:inline">Pair Code</span>
                                </Button>
                              </>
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
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedInstanceId(instance.instanceId);
                                setConnectionMethod('qr');
                                setQrCode(null);
                                setPairCode(null);
                              }}
                              disabled={isGeneratingQR}
                              className="flex-1 min-w-[100px]"
                            >
                              <QrCode className="w-4 h-4 mr-2" />
                              QR Code
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedInstanceId(instance.instanceId);
                                setConnectionMethod('pair');
                                setQrCode(null);
                                setPairCode(null);
                              }}
                              disabled={isGeneratingPairCode}
                              className="flex-1 min-w-[100px]"
                            >
                              <Key className="w-4 h-4 mr-2" />
                              Pair Code
                            </Button>
                          </>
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
              <h3 className="font-semibold text-slate-900 mb-3 flex items-center">
                <QrCode className="w-4 h-4 mr-2" />
                QR Code Method
              </h3>
              <ol className="space-y-2 text-sm text-slate-600">
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">1</span>
                  Click "QR Code" on a disconnected instance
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
                  Scan the QR code displayed on this page
                </li>
              </ol>
            </div>
            
            <div>
              <h3 className="font-semibold text-slate-900 mb-3 flex items-center">
                <Key className="w-4 h-4 mr-2" />
                Pair Code Method
              </h3>
              <ol className="space-y-2 text-sm text-slate-600">
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">1</span>
                  Click "Pair Code" on a disconnected instance
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">2</span>
                  Enter your WhatsApp phone number with country code
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">3</span>
                  Open WhatsApp → Settings → Linked Devices → Link a Device
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">4</span>
                  Tap "Link with phone number instead"
                </li>
                <li className="flex items-start">
                  <span className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">5</span>
                  Enter the 8-digit pair code displayed here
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
          </div>
          
          <div className="mt-6 pt-6 border-t border-border">
            <h3 className="font-semibold text-slate-900 mb-3">Important Notes</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li className="flex items-start">
                <AlertTriangle className="w-4 h-4 text-yellow-500 mr-2 mt-0.5 flex-shrink-0" />
                Both QR codes and pair codes expire after 5 minutes for security
              </li>
              <li className="flex items-start">
                <Key className="w-4 h-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                Pair codes provide an alternative when QR scanning isn't available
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
        </CardContent>
      </Card>
    </div>
  );
}