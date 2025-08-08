import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, CreditCard, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface SubscriptionPlan {
  name: string;
  price: number;
  duration: number; // in days
  instances: number;
  features: string[];
  popular?: boolean;
}

const plans: SubscriptionPlan[] = [
  {
    name: 'Basic',
    price: 500,
    duration: 30,
    instances: 1,
    features: ['WhatsApp API Integration', 'QR Code Authentication', 'API Key Management', 'Basic Support']
  },
  {
    name: 'Standard',
    price: 1000,
    duration: 30,
    instances: 2,
    features: ['Everything in Basic', '2 WhatsApp Instances', 'Priority Support', 'Advanced Analytics'],
    popular: true
  },
  {
    name: 'Quarterly',
    price: 1500,
    duration: 90,
    instances: 2,
    features: ['2 WhatsApp Instances', '3 Months Coverage', 'Priority Support', 'Cost Savings']
  },
  {
    name: 'Semi-Annual',
    price: 3000,
    duration: 180,
    instances: 2,
    features: ['2 WhatsApp Instances', '6 Months Coverage', 'Priority Support', 'Best Value']
  },
  {
    name: 'Annual',
    price: 6000,
    duration: 365,
    instances: 2,
    features: ['2 WhatsApp Instances', '1 Year Coverage', 'Priority Support', 'Maximum Savings']
  }
];

interface SubscriptionPlansModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (plan: SubscriptionPlan) => void;
}

export function SubscriptionPlansModal({ isOpen, onClose, onSuccess }: SubscriptionPlansModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const { toast } = useToast();

  const initiatePymentMutation = useMutation({
    mutationFn: async (data: { planName: string; phoneNumber: string; amount: number }) => {
      const response = await apiRequest('POST', '/api/payments/initiate-mpesa', data);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Payment Initiated",
        description: "Please complete the M-Pesa payment on your phone.",
      });
      // Poll for payment status
      checkPaymentStatus(data.checkoutRequestID);
    },
    onError: (error) => {
      toast({
        title: "Payment Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const checkPaymentStatus = async (checkoutRequestID: string) => {
    // Poll payment status every 5 seconds for up to 2 minutes
    const maxAttempts = 24;
    let attempts = 0;
    
    const poll = async () => {
      try {
        const response = await apiRequest('GET', `/api/payments/status/${checkoutRequestID}`);
        const data = await response.json();
        
        if (data.status === 'success') {
          toast({
            title: "Payment Successful",
            description: "Your subscription has been activated!",
          });
          onSuccess?.(selectedPlan!);
          onClose();
          return;
        }
        
        if (data.status === 'failed') {
          toast({
            title: "Payment Failed",
            description: data.message || "Payment was not completed.",
            variant: "destructive",
          });
          return;
        }
        
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          toast({
            title: "Payment Timeout",
            description: "Please check your M-Pesa messages and contact support if payment was deducted.",
            variant: "destructive",
          });
        }
      } catch (error) {
        console.error('Payment status check error:', error);
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        }
      }
    };
    
    setTimeout(poll, 5000);
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setShowPayment(true);
  };

  const handlePayment = () => {
    if (!selectedPlan || !phoneNumber) {
      toast({
        title: "Missing Information",
        description: "Please select a plan and enter your phone number.",
        variant: "destructive",
      });
      return;
    }

    // Validate phone number format (254XXXXXXXXX)
    const phoneRegex = /^254\d{9}$/;
    if (!phoneRegex.test(phoneNumber)) {
      toast({
        title: "Invalid Phone Number",
        description: "Please enter a valid phone number in format 254XXXXXXXXX",
        variant: "destructive",
      });
      return;
    }

    initiatePymentMutation.mutate({
      planName: selectedPlan.name,
      phoneNumber,
      amount: selectedPlan.price
    });
  };

  const handleBack = () => {
    setShowPayment(false);
    setSelectedPlan(null);
    setPhoneNumber('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {showPayment ? 'Complete Payment' : 'Choose Your Subscription Plan'}
          </DialogTitle>
          <DialogDescription>
            {showPayment 
              ? 'Enter your M-Pesa phone number to complete the payment'
              : 'Select a plan that best fits your needs. All plans include a 3-day free trial.'
            }
          </DialogDescription>
        </DialogHeader>

        {!showPayment ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-4">
            {plans.map((plan) => (
              <Card 
                key={plan.name} 
                className={`cursor-pointer transition-all hover:shadow-lg ${
                  plan.popular ? 'border-blue-500 border-2' : 'border-gray-200'
                }`}
                onClick={() => handleSelectPlan(plan)}
              >
                <CardHeader className="text-center">
                  {plan.popular && (
                    <Badge className="self-center mb-2 bg-blue-600">Most Popular</Badge>
                  )}
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <CardDescription className="text-2xl font-bold text-gray-900">
                    KES {plan.price.toLocaleString()}
                    <span className="text-sm font-normal text-gray-600">
                      /{plan.duration === 30 ? 'month' : plan.duration === 90 ? '3 months' : plan.duration === 180 ? '6 months' : 'year'}
                    </span>
                  </CardDescription>
                  <div className="text-center">
                    <Badge variant="outline" className="text-blue-600 border-blue-600">
                      {plan.instances} Instance{plan.instances > 1 ? 's' : ''}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center text-sm">
                        <Check className="w-4 h-4 text-green-500 mr-2 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button className="w-full mt-4 bg-blue-600 hover:bg-blue-700">
                    Select {plan.name}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="py-4">
            <Card className="max-w-md mx-auto">
              <CardHeader className="text-center">
                <CardTitle className="flex items-center justify-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  {selectedPlan?.name} Plan
                </CardTitle>
                <CardDescription>
                  KES {selectedPlan?.price.toLocaleString()} for {selectedPlan?.duration === 30 ? '1 month' : selectedPlan?.duration === 90 ? '3 months' : selectedPlan?.duration === 180 ? '6 months' : '1 year'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="phoneNumber">M-Pesa Phone Number</Label>
                  <Input
                    id="phoneNumber"
                    placeholder="254712345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="mt-1"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Enter your phone number in format 254XXXXXXXXX
                  </p>
                </div>
                
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-blue-900 mb-2">What happens next?</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• You'll receive an M-Pesa payment prompt</li>
                    <li>• Enter your M-Pesa PIN to complete payment</li>
                    <li>• Your subscription will be activated immediately</li>
                    <li>• You'll get access to your WhatsApp API dashboard</li>
                  </ul>
                </div>

                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    onClick={handleBack}
                    className="flex-1"
                  >
                    Back to Plans
                  </Button>
                  <Button 
                    onClick={handlePayment}
                    disabled={initiatePymentMutation.isPending}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {initiatePymentMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      'Pay with M-Pesa'
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}