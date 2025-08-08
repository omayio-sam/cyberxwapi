import { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, ArrowLeft } from 'lucide-react';
import { PaymentModal } from '@/components/payment-modal';
import { AuthModal } from '@/components/auth-modal';
import { useAuth } from '@/hooks/use-auth';

export default function Pricing() {
  const [, setLocation] = useLocation();
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const { user } = useAuth();

  const handleChoosePackage = () => {
    if (user) {
      // User is logged in, open payment modal
      setIsPaymentModalOpen(true);
    } else {
      // User not logged in, show auth modal
      setIsAuthModalOpen(true);
    }
  };

  const handleGoBack = () => {
    if (user) {
      setLocation('/dashboard');
    } else {
      setLocation('/');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGoBack}
                className="mr-4"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <div>
                <h1 className="text-xl font-semibold text-slate-900">Choose Your Plan</h1>
                <p className="text-sm text-slate-600">
                  {user ? 'Upgrade your subscription' : 'Select a plan to get started'}
                </p>
              </div>
            </div>
            {user && (
              <div className="flex items-center space-x-3">
                <Badge variant="outline">{user.email}</Badge>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Pricing Section */}
      <div className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-900 mb-4">
              Simple, Transparent Pricing
            </h2>
            <p className="text-xl text-slate-600 max-w-3xl mx-auto">
              Choose the perfect plan for your WhatsApp API needs. All plans include full API access, 
              unlimited messages, and 24/7 support.
            </p>
          </div>

          {/* Monthly Plans Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
            {/* Basic Plan */}
            <Card className="relative border-2 hover:border-blue-300 transition-colors">
              <CardHeader className="text-center pb-8">
                <CardTitle className="text-2xl font-bold text-slate-900">Basic</CardTitle>
                <CardDescription className="text-slate-600">Perfect for small businesses</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-slate-900">KSh 500</span>
                  <span className="text-slate-600">/month</span>
                </div>
                <div className="mt-2">
                  <Badge variant="secondary">1 Instance • 30 Days</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    1 WhatsApp Instance
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Unlimited Messages
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    REST API Access
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Webhook Support
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Basic Support
                  </li>
                </ul>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={handleChoosePackage}
                >
                  Choose Plan
                </Button>
              </CardContent>
            </Card>

            {/* Standard Plan */}
            <Card className="relative border-2 border-blue-500 hover:border-blue-600 transition-colors">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-blue-500 hover:bg-blue-600">Most Popular</Badge>
              </div>
              <CardHeader className="text-center pb-8 pt-8">
                <CardTitle className="text-2xl font-bold text-slate-900">Standard</CardTitle>
                <CardDescription className="text-slate-600">Best for growing businesses</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-slate-900">KSh 800</span>
                  <span className="text-slate-600">/month</span>
                </div>
                <div className="mt-2">
                  <Badge variant="secondary">2 Instances • 30 Days</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    2 WhatsApp Instances
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Unlimited Messages
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    REST API Access
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Webhook Support
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Priority Support
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Advanced Analytics
                  </li>
                </ul>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={handleChoosePackage}
                >
                  Choose Plan
                </Button>
              </CardContent>
            </Card>

            {/* Enterprise Plan */}
            <Card className="relative border-2 hover:border-blue-300 transition-colors">
              <CardHeader className="text-center pb-8">
                <CardTitle className="text-2xl font-bold text-slate-900">Enterprise</CardTitle>
                <CardDescription className="text-slate-600">For large scale operations</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-slate-900">KSh 1,500</span>
                  <span className="text-slate-600">/month</span>
                </div>
                <div className="mt-2">
                  <Badge variant="secondary">5 Instances • 30 Days</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    5 WhatsApp Instances
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Unlimited Messages
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    REST API Access
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Webhook Support
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    24/7 Priority Support
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Advanced Analytics
                  </li>
                  <li className="flex items-start">
                    <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0 mt-0.5" />
                    Custom Integrations
                  </li>
                </ul>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={handleChoosePackage}
                >
                  Choose Plan
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Special Offers */}
          <div className="text-center mb-8">
            <h3 className="text-2xl font-bold text-slate-900 mb-8">Special Offers</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* 6-Month Plan */}
            <Card className="relative border-2 border-blue-400 hover:border-blue-500 transition-colors">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-blue-500 hover:bg-blue-600">6 Months</Badge>
              </div>
              <CardHeader className="text-center pb-6 pt-8">
                <CardTitle className="text-xl font-bold text-slate-900">Standard - 6 Months</CardTitle>
                <div className="mt-4">
                  <span className="text-3xl font-bold text-slate-900">KSh 4,000</span>
                  <span className="text-slate-600"> (Save KSh 800)</span>
                </div>
                <div className="mt-2">
                  <Badge variant="outline" className="bg-blue-100 text-blue-800">
                    2 Instances • 6 Months
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700 mb-4"
                  onClick={handleChoosePackage}
                >
                  Choose Plan
                </Button>
                <p className="text-sm text-slate-600 text-center">Best value for growing businesses</p>
              </CardContent>
            </Card>

            {/* 12-Month Plan */}
            <Card className="relative border-2 border-emerald-400 hover:border-emerald-500 transition-colors">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-emerald-500 hover:bg-emerald-600">12 Months • Best Deal</Badge>
              </div>
              <CardHeader className="text-center pb-6 pt-8">
                <CardTitle className="text-xl font-bold text-slate-900">Standard - 12 Months</CardTitle>
                <div className="mt-4">
                  <span className="text-3xl font-bold text-slate-900">KSh 7,000</span>
                  <span className="text-slate-600"> (Save KSh 2,600)</span>
                </div>
                <div className="mt-2">
                  <Badge variant="outline" className="bg-emerald-100 text-emerald-800">
                    2 Instances • 1 Year • Best Deal
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Button 
                  className="w-full bg-emerald-600 hover:bg-emerald-700 mb-4"
                  onClick={handleChoosePackage}
                >
                  Choose Plan
                </Button>
                <p className="text-sm text-slate-600 text-center">Maximum savings for long-term users</p>
              </CardContent>
            </Card>
          </div>

          {/* Features Section */}
          <div className="mt-20 text-center">
            <h3 className="text-2xl font-bold text-slate-900 mb-8">All Plans Include</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="bg-blue-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-blue-600" />
                </div>
                <h4 className="font-semibold text-slate-900 mb-2">Instant Setup</h4>
                <p className="text-slate-600">Get your WhatsApp API running in minutes</p>
              </div>
              <div className="text-center">
                <div className="bg-blue-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-blue-600" />
                </div>
                <h4 className="font-semibold text-slate-900 mb-2">Secure & Reliable</h4>
                <p className="text-slate-600">99.9% uptime with enterprise-grade security</p>
              </div>
              <div className="text-center">
                <div className="bg-blue-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-blue-600" />
                </div>
                <h4 className="font-semibold text-slate-900 mb-2">24/7 Support</h4>
                <p className="text-slate-600">Expert help whenever you need it</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <PaymentModal 
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
      />

      <AuthModal 
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authMode}
      />
    </div>
  );
}