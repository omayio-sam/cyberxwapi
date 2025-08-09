import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { Smartphone, Clock, CheckCircle, AlertCircle, Loader2 } from "lucide-react";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPlan?: string | null;
  onPaymentSuccess?: () => void;
}

interface Plan {
  name: string;
  price: number;
  instances: number;
  duration: number;
  features: string[];
}

interface Plans {
  basic: Plan;
  standard: Plan;
  quarterly: Plan;
  semiannual: Plan;
  annual: Plan;
}

interface PlansResponse {
  plans: Plans;
}

export function PaymentModal({ isOpen, onClose, selectedPlan: initialSelectedPlan, onPaymentSuccess }: PaymentModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(initialSelectedPlan || null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [paymentStep, setPaymentStep] = useState<'select' | 'payment' | 'processing' | 'success'>('select');
  const [checkoutRequestID, setCheckoutRequestID] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  // Fetch available plans
  const { data: plansData, isLoading: plansLoading } = useQuery<PlansResponse>({
    queryKey: ['/api/subscription/plans'],
    enabled: isOpen
  });

  const plans: Plans | null = plansData?.plans || null;

  // Update selected plan when prop changes and plans are loaded
  useEffect(() => {
    if (initialSelectedPlan && selectedPlan !== initialSelectedPlan && plans && typeof initialSelectedPlan === 'string') {
      // Convert plan name to lowercase key for matching
      const planKey = initialSelectedPlan.toLowerCase();
      if (plans[planKey as keyof Plans]) {
        setSelectedPlan(planKey);
        setPaymentStep('payment'); // Skip plan selection if plan is already chosen
      }
    }
  }, [initialSelectedPlan, selectedPlan, plans]);

  // Initiate payment mutation
  const initiatePayment = useMutation({
    mutationFn: async ({ phoneNumber, planName }: { phoneNumber: string; planName: string }) => {
      const response = await apiRequest('POST', '/api/payments/initiate-mpesa', {
        phoneNumber,
        planName
      });
      return response.json();
    },
    onSuccess: (data: any) => {
      setCheckoutRequestID(data.checkoutRequestID);
      setPaymentStep('processing');
      toast({
        title: "Payment Initiated",
        description: "Check your phone for the M-Pesa payment prompt",
      });
      
      // Start polling for payment status
      checkPaymentStatus(data.checkoutRequestID);
    },
    onError: (error: any) => {
      console.error('Payment error:', error);
      if (error.message?.includes('401') || error.message?.includes('Unauthorized')) {
        toast({
          title: "Authentication Required",
          description: "Please log in to complete your payment",
          variant: "destructive",
        });
        onClose();
      } else {
        toast({
          title: "Payment Failed",
          description: error.message || "Failed to initiate M-Pesa payment",
          variant: "destructive",
        });
      }
    }
  });

  // Check payment status
  const checkPaymentStatus = async (requestId: string) => {
    let attempts = 0;
    const maxAttempts = 30; // Check for 5 minutes (every 10 seconds)
    
    const checkStatus = async () => {
      try {
        const response = await apiRequest('GET', `/api/payments/status/${requestId}`);
        const data = await response.json();
        
        if (data.status === 'success') {
          setPaymentStep('success');
          toast({
            title: "Payment Successful!",
            description: "Your subscription has been activated successfully.",
          });
          // Call the payment success callback after a short delay
          setTimeout(() => {
            if (onPaymentSuccess) {
              onPaymentSuccess();
            }
          }, 2000);
          return;
        } else if (data.status === 'failed') {
          setPaymentStep('payment');
          toast({
            title: "Payment Failed",
            description: data.message || "Payment was not completed",
            variant: "destructive",
          });
          return;
        }
        
        // If still pending and we haven't reached max attempts, check again
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(checkStatus, 10000); // Check every 10 seconds
        } else {
          setPaymentStep('payment');
          toast({
            title: "Payment Timeout",
            description: "Payment verification timed out. Please try again or contact support.",
            variant: "destructive",
          });
        }
      } catch (error) {
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(checkStatus, 10000);
        } else {
          setPaymentStep('payment');
          toast({
            title: "Status Check Failed",
            description: "Could not verify payment status. Please contact support if you completed the payment.",
            variant: "destructive",
          });
        }
      }
    };
    
    // Start checking after a short delay
    setTimeout(checkStatus, 5000);
  };

  const handlePaymentSubmit = () => {
    if (!selectedPlan || !phoneNumber) {
      toast({
        title: "Missing Information",
        description: "Please select a plan and enter your phone number",
        variant: "destructive",
      });
      return;
    }

    // Validate phone number format
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (!cleanPhone.match(/^(254|0)[17]\d{8}$/)) {
      toast({
        title: "Invalid Phone Number",
        description: "Please enter a valid Kenyan phone number (e.g., 0712345678 or 254712345678)",
        variant: "destructive",
      });
      return;
    }

    // Format phone number to 254 format
    let formattedPhone = cleanPhone;
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '254' + formattedPhone.substring(1);
    }

    initiatePayment.mutate({
      phoneNumber: formattedPhone,
      planName: selectedPlan
    });
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const formatDuration = (days: number) => {
    if (days >= 365) return `${Math.floor(days / 365)} Year${Math.floor(days / 365) > 1 ? 's' : ''}`;
    if (days >= 30) return `${Math.floor(days / 30)} Month${Math.floor(days / 30) > 1 ? 's' : ''}`;
    return `${days} Day${days > 1 ? 's' : ''}`;
  };

  const handleClose = () => {
    // Don't reset selectedPlan if it was passed as prop
    if (!initialSelectedPlan) {
      setSelectedPlan(null);
      setPaymentStep('select');
    } else {
      setPaymentStep('payment');
    }
    setPhoneNumber("");
    setCheckoutRequestID(null);
    onClose();
  };

  const getBadgeColor = (planKey: string) => {
    switch (planKey) {
      case 'basic': return 'bg-blue-100 text-blue-800';
      case 'standard': return 'bg-green-100 text-green-800';
      case 'quarterly': return 'bg-purple-100 text-purple-800';
      case 'semiannual': return 'bg-orange-100 text-orange-800';
      case 'annual': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (plansLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin mr-2" />
            Loading subscription plans...
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-center">
            Choose Your WhatsApp API Plan
          </DialogTitle>
        </DialogHeader>

        {paymentStep === 'select' && plans && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(plans).map(([key, plan]) => (
                <Card
                  key={key}
                  className={`cursor-pointer transition-all duration-200 ${
                    selectedPlan === key
                      ? 'ring-2 ring-primary shadow-lg'
                      : 'hover:shadow-md'
                  }`}
                  onClick={() => setSelectedPlan(key)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{plan.name}</CardTitle>
                      <Badge className={getBadgeColor(key)}>
                        {key === 'annual' && 'Best Value'}
                        {key === 'semiannual' && 'Popular'}
                        {key === 'quarterly' && 'Savings'}
                        {key === 'standard' && 'Recommended'}
                        {key === 'basic' && 'Starter'}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <div className="text-3xl font-bold text-primary">
                        {formatPrice(plan.price)}
                      </div>
                      <CardDescription>
                        {plan.instances} WhatsApp Instance{plan.instances > 1 ? 's' : ''} • {formatDuration(plan.duration)}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {plan.features.map((feature: string, index: number) => (
                        <li key={index} className="flex items-center text-sm">
                          <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            {selectedPlan && (
              <div className="mt-6">
                <Button
                  onClick={() => setPaymentStep('payment')}
                  className="w-full"
                  size="lg"
                >
                  Continue with {plans[selectedPlan as keyof Plans]?.name || 'Selected'} Plan
                </Button>
              </div>
            )}
          </div>
        )}

        {paymentStep === 'payment' && selectedPlan && plans && plans[selectedPlan as keyof Plans] && (
          <div className="space-y-6">
            <div className="text-center">
              <h3 className="text-xl font-semibold mb-2">
                Complete Payment for {plans[selectedPlan as keyof Plans]?.name || 'Selected'} Plan
              </h3>
              <p className="text-gray-600">
                Amount: <span className="font-bold text-2xl text-primary">
                  {formatPrice(plans[selectedPlan as keyof Plans]?.price || 0)}
                </span>
              </p>
            </div>

            <Separator />

            <div className="space-y-4">
              <div>
                <Label htmlFor="phone">M-Pesa Phone Number</Label>
                <div className="relative">
                  <Smartphone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="0712345678 or 254712345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Enter your Safaricom number for M-Pesa payment
                </p>
              </div>

              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-blue-900 mb-1">Payment Instructions:</p>
                    <ol className="text-blue-800 space-y-1 list-decimal list-inside">
                      <li>Click "Pay with M-Pesa" below</li>
                      <li>Check your phone for the STK push notification</li>
                      <li>Enter your M-Pesa PIN when prompted</li>
                      <li>Wait for payment confirmation</li>
                    </ol>
                  </div>
                </div>
              </div>

              <Button
                onClick={handlePaymentSubmit}
                disabled={initiatePayment.isPending}
                className="w-full"
                size="lg"
              >
                {initiatePayment.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Initiating Payment...
                  </>
                ) : (
                  <>
                    <Smartphone className="mr-2 h-4 w-4" />
                    Pay with M-Pesa
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {paymentStep === 'processing' && (
          <div className="text-center space-y-6 py-8">
            <div className="flex justify-center">
              <div className="relative">
                <Clock className="h-16 w-16 text-blue-500 animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              </div>
            </div>
            
            <div>
              <h3 className="text-xl font-semibold mb-2">Processing Payment</h3>
              <p className="text-gray-600 mb-4">
                Please check your phone and complete the M-Pesa payment
              </p>
              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200 max-w-md mx-auto">
                <p className="text-sm text-yellow-800">
                  <strong>Waiting for payment confirmation...</strong><br />
                  This may take up to 2 minutes. Please don't close this window.
                </p>
              </div>
            </div>
          </div>
        )}

        {paymentStep === 'success' && (
          <div className="text-center space-y-6 py-8">
            <div className="flex justify-center">
              <CheckCircle className="h-16 w-16 text-green-500" />
            </div>
            
            <div>
              <h3 className="text-xl font-semibold mb-2 text-green-600">
                Payment Successful!
              </h3>
              <p className="text-gray-600 mb-6">
                Your subscription has been activated. You can now access all features.
              </p>
              
              <Button onClick={handleClose} className="w-full" size="lg">
                Continue to Dashboard
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}