import { useState } from 'react';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription 
} from '@/components/ui/dialog';
import { Smartphone, Zap, Check, X } from 'lucide-react';

interface FreeTrialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FreeTrialModal({ isOpen, onClose }: FreeTrialModalProps) {
  const [step, setStep] = useState<'email' | 'phone' | 'success'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [apiKey, setApiKey] = useState('');
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const registerMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Registration failed');
      }
      
      return response.json();
    },
    onSuccess: () => {
      setStep('phone');
    },
    onError: (error: any) => {
      toast({
        title: "Registration Error",
        description: error.message || 'Failed to create account',
        variant: "destructive",
      });
    }
  });

  const startTrialMutation = useMutation({
    mutationFn: async (phoneNumber: string) => {
      const response = await fetch('/api/whatsapp/start-free-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phoneNumber }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to start trial');
      }
      
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Free Trial Started! 🎉",
        description: "Your 3-day trial is now active. Redirecting to dashboard...",
      });
      
      // Close modal and redirect to dashboard immediately
      onClose();
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1500);
    },
    onError: (error: any) => {
      toast({
        title: "Trial Setup Error",
        description: error.message || 'Failed to start free trial',
        variant: "destructive",
      });
    }
  });

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Missing Information",
        description: "Please enter both email and password",
        variant: "destructive",
      });
      return;
    }
    registerMutation.mutate({ email, password });
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber) {
      toast({
        title: "Missing Phone Number",
        description: "Please enter your phone number to start the free trial",
        variant: "destructive",
      });
      return;
    }
    startTrialMutation.mutate(phoneNumber);
  };

  const goToDashboard = () => {
    onClose();
    // Redirect to dashboard immediately
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 100);
  };

  const copyApiKey = () => {
    navigator.clipboard.writeText(apiKey);
    toast({
      title: "API Key Copied!",
      description: "Your API key has been copied to clipboard",
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        {step === 'email' && (
          <>
            <DialogHeader>
              <div className="flex items-center space-x-2 mb-2">
                <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Zap className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <DialogTitle className="text-left">Start Your Free Trial</DialogTitle>
                  <DialogDescription className="text-left">
                    Get 3 days of full WhatsApp API access
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>
              
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Create a secure password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>

              <div className="flex items-start space-x-2 p-3 bg-emerald-50 rounded-lg text-sm">
                <Check className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                <div className="text-emerald-800">
                  <div className="font-medium">What you get:</div>
                  <ul className="mt-1 space-y-1 text-emerald-700">
                    <li>• 3-day full API access</li>
                    <li>• Connect 1 WhatsApp number</li>
                    <li>• Send unlimited messages</li>
                    <li>• No credit card required</li>
                  </ul>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                disabled={registerMutation.isPending}
              >
                {registerMutation.isPending ? 'Creating Account...' : 'Continue'}
              </Button>
            </form>
          </>
        )}

        {step === 'phone' && (
          <>
            <DialogHeader>
              <div className="flex items-center space-x-2 mb-2">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Smartphone className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <DialogTitle className="text-left">Register Your Phone</DialogTitle>
                  <DialogDescription className="text-left">
                    We'll use this to track your free trial
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            
            <form onSubmit={handlePhoneSubmit} className="space-y-4">
              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+254712345678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="mt-1"
                  required
                />
                <p className="text-xs text-slate-500 mt-1">
                  Include country code (e.g., +254 for Kenya)
                </p>
              </div>

              <div className="flex items-start space-x-2 p-3 bg-amber-50 rounded-lg text-sm">
                <div className="w-4 h-4 bg-amber-500 rounded-full mt-0.5 flex-shrink-0"></div>
                <div className="text-amber-800">
                  <div className="font-medium">Important:</div>
                  <p className="mt-1 text-amber-700">
                    Each phone number can only be used once for the free trial. Choose carefully!
                  </p>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-blue-600 hover:bg-blue-700"
                disabled={startTrialMutation.isPending}
              >
                {startTrialMutation.isPending ? 'Starting Trial...' : 'Start Free Trial'}
              </Button>
            </form>
          </>
        )}

        {step === 'success' && (
          <>
            <DialogHeader>
              <div className="flex items-center space-x-2 mb-2">
                <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Check className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <DialogTitle className="text-left">Trial Started! 🎉</DialogTitle>
                  <DialogDescription className="text-left">
                    Your 3-day WhatsApp API trial is now active
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-lg">
                <Label className="text-sm font-medium text-slate-700">Your API Key</Label>
                <div className="flex items-center space-x-2 mt-2">
                  <Input
                    value={apiKey}
                    readOnly
                    className="font-mono text-sm bg-white"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={copyApiKey}
                  >
                    Copy
                  </Button>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Keep this safe - you'll need it to make API calls
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-medium text-slate-900">Next Steps:</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">1</div>
                    <span>Go to your dashboard and generate QR code</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">2</div>
                    <span>Scan QR with your WhatsApp</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">3</div>
                    <span>Start sending messages via API</span>
                  </div>
                </div>
              </div>

              <Button 
                onClick={goToDashboard}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
              >
                Go to Dashboard
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}