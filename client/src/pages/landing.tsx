import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Phone, Smartphone, Shield, Zap, Check, Copy, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthModal } from '@/components/auth-modal';
import { FreeTrialModal } from '@/components/free-trial-modal';
import { PaymentModal } from '@/components/payment-modal';
import { PricingModal } from '@/components/pricing-modal';
import { useAuth } from '@/hooks/use-auth';

export default function Landing() {
  const [, setLocation] = useLocation();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isFreeTrialModalOpen, setIsFreeTrialModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [pendingPayment, setPendingPayment] = useState(false); // Track if user is in payment flow
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null); // Track selected plan
  const { user } = useAuth();

  // Handle redirect to dashboard, but not if in payment flow
  useEffect(() => {
    if (user && !pendingPayment && !isPaymentModalOpen) {
      // Check if user must complete payment before accessing dashboard
      const paymentRequired = window.sessionStorage.getItem('payment_required') === 'true';
      if (!paymentRequired) {
        const timer = setTimeout(() => setLocation('/dashboard'), 100);
        return () => clearTimeout(timer);
      }
    }
  }, [user, pendingPayment, isPaymentModalOpen, setLocation]);

  // If user is logged in and in payment flow, stay on landing page
  if (user && pendingPayment) {
    // Stay on landing page while processing payment flow
  }

  const openAuthModal = (mode: 'login' | 'register') => {
    // Clear payment requirement when user uses normal auth route - they can explore the app
    window.sessionStorage.removeItem('payment_required');
    window.sessionStorage.setItem('bypass_payment', 'true');
    setAuthMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleChoosePackage = (planName?: string) => {
    // Set the selected plan if provided
    if (planName) {
      setSelectedPlan(planName);
    }
    
    // Mark that user chose payment route - they MUST complete payment
    window.sessionStorage.setItem('payment_required', 'true');
    window.sessionStorage.removeItem('bypass_payment');
    
    // ALWAYS require authentication for package selection
    if (!user) {
      // User not logged in - MUST authenticate first
      setPendingPayment(true);
      setAuthMode('register'); // Default to register for new users choosing packages
      setIsAuthModalOpen(true);
      return;
    }
    
    // User is authenticated - proceed with payment
    setIsPaymentModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50 shadow-sm">
        <div className="container-responsive">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                  <Phone className="w-5 h-5 text-primary-foreground" />
                </div>
                <span className="text-responsive-lg font-bold text-foreground">CYBERX API</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <nav className="hidden md:flex space-x-8">
                <a href="#features" className="text-slate-700 hover:text-blue-600 transition-colors">Features</a>
                <a href="/pricing" className="text-slate-700 hover:text-blue-600 transition-colors">Pricing</a>
                <a href="#docs" className="text-slate-700 hover:text-blue-600 transition-colors">Docs</a>
              </nav>
              <div className="flex items-center space-x-3">
                <Button 
                  variant="ghost" 
                  onClick={() => openAuthModal('login')}
                  className="text-slate-700 hover:text-blue-600"
                >
                  Login
                </Button>
                <Button 
                  onClick={() => openAuthModal('register')}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Get Started
                </Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="bg-card py-12 sm:py-16 lg:py-20">
          <div className="container-responsive">
            <div className="text-center space-responsive-lg">
              <h1 className="text-responsive-3xl font-bold text-foreground">
                WhatsApp API<br />
                <span className="text-primary">Made Simple</span>
              </h1>
              <p className="text-responsive-lg text-muted-foreground max-w-3xl mx-auto">
                Connect your WhatsApp account and start sending messages programmatically with our easy-to-use REST API. No complex setup, just scan a QR code and you're ready to go.
              </p>
              <div className="flex-responsive justify-center">
                <Button 
                  onClick={() => openAuthModal('register')}
                  size="lg"
                  className="bg-emerald-600 hover:bg-emerald-700 text-lg px-12 py-4 font-semibold"
                >
                  🚀 Start Free Trial
                </Button>
                <Button 
                  onClick={() => setIsPricingModalOpen(true)}
                  variant="outline" 
                  size="lg"
                  className="text-lg px-12 py-4 font-semibold border-2 border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white"
                >
                  <CreditCard className="w-5 h-5 mr-2" />
                  View Pricing
                </Button>
              </div>
              <div className="flex justify-center mt-4">
                <Button 
                  onClick={() => openAuthModal('login')}
                  variant="ghost" 
                  className="text-blue-600 hover:text-blue-700 underline"
                >
                  Already have an account? Sign in
                </Button>
              </div>
              <div className="flex flex-col items-center mt-6 space-y-2">
                <div className="flex items-center space-x-2 text-emerald-600 font-medium">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                  <span>3-Day Free Trial • No Credit Card Required</span>
                </div>
                <p className="text-sm text-slate-500">Connect 1 WhatsApp instance instantly • Full API access</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Everything you need to get started</h2>
              <p className="text-xl text-slate-600">Simple integration, powerful features, enterprise-ready reliability</p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-6">
                  <Smartphone className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-4">QR Code Linking</h3>
                <p className="text-slate-600">Connect your WhatsApp account in seconds by scanning a QR code. No complex authentication flows or app installations required.</p>
              </div>

              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200">
                <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center mb-6">
                  <Shield className="w-6 h-6 text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-4">Secure API Keys</h3>
                <p className="text-slate-600">Enterprise-grade security with cryptographically secure API keys. Your credentials are hashed and stored safely in our encrypted database.</p>
              </div>

              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200">
                <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center mb-6">
                  <Zap className="w-6 h-6 text-amber-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-4">Lightning Fast</h3>
                <p className="text-slate-600">Send messages instantly with our optimized infrastructure. Built for scale with persistent sessions and intelligent rate limiting.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Simple, transparent pricing</h2>
              <p className="text-xl text-slate-600">Choose the plan that's right for your business</p>
              <div className="mt-4 inline-flex items-center bg-emerald-100 text-emerald-800 px-4 py-2 rounded-full text-sm font-medium">
                ✅ Free 3-Day Trial Available
              </div>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {/* Basic Plan */}
              <div className="bg-white p-8 rounded-2xl border-2 border-slate-200 hover:border-blue-300 transition-all duration-300 shadow-sm hover:shadow-lg">
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Basic</h3>
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">KES 500</span>
                    <span className="text-slate-600">/month</span>
                  </div>
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                      1 Instance
                    </div>
                  </div>
                  <ul className="space-y-3 mb-8 text-left">
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      WhatsApp API Integration
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      QR Code Authentication
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      API Key Management
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      Basic Support
                    </li>
                  </ul>
                  <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    onClick={() => handleChoosePackage('Basic')}
                  >
                    Choose Package
                  </Button>
                </div>
              </div>

              {/* Standard Plan */}
              <div className="bg-white p-8 rounded-2xl border-2 border-blue-500 hover:border-blue-600 transition-all duration-300 shadow-lg hover:shadow-xl relative">
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-blue-600 text-white px-4 py-1 rounded-full text-sm font-medium">Most Popular</span>
                </div>
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Standard</h3>
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">KES 1000</span>
                    <span className="text-slate-600">/month</span>
                  </div>
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                      2 Instances
                    </div>
                  </div>
                  <ul className="space-y-3 mb-8 text-left">
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      Everything in Basic
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      2 WhatsApp Instances
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      Priority Support
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      Advanced Analytics
                    </li>
                  </ul>
                  <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    onClick={() => handleChoosePackage('Standard')}
                  >
                    Choose Package
                  </Button>
                </div>
              </div>

              {/* Quarterly Plan */}
              <div className="bg-white p-8 rounded-2xl border-2 border-slate-200 hover:border-blue-300 transition-all duration-300 shadow-sm hover:shadow-lg">
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Quarterly</h3>
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">KES 1500</span>
                    <span className="text-slate-600">/3 months</span>
                  </div>
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm">
                      Save 50%
                    </div>
                  </div>
                  <ul className="space-y-3 mb-8 text-left">
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      2 WhatsApp Instances
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      3 Months Coverage
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      Priority Support
                    </li>
                    <li className="flex items-center text-slate-700">
                      <Check className="w-5 h-5 text-emerald-500 mr-3 flex-shrink-0" />
                      Cost Savings
                    </li>
                  </ul>
                  <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    onClick={() => handleChoosePackage('Quarterly')}
                  >
                    Choose Package
                  </Button>
                </div>
              </div>
            </div>

            {/* Extended Plans */}
            <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mt-12">
              {/* 6 Months Plan */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-8 rounded-2xl border border-blue-200 shadow-sm">
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Semi-Annual</h3>
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">KES 3000</span>
                    <span className="text-slate-600">/6 months</span>
                  </div>
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                      2 Instances • 6 Months
                    </div>
                  </div>
                  <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700 mb-4"
                    onClick={() => handleChoosePackage('Semi-Annual')}
                  >
                    Choose Package
                  </Button>
                  <p className="text-sm text-slate-600">Best value for growing businesses</p>
                </div>
              </div>

              {/* Annual Plan */}
              <div className="bg-gradient-to-br from-emerald-50 to-green-50 p-8 rounded-2xl border border-emerald-200 shadow-sm">
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Annual</h3>
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-slate-900">KES 6000</span>
                    <span className="text-slate-600">/year</span>
                  </div>
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm">
                      2 Instances • 1 Year • Best Deal
                    </div>
                  </div>
                  <Button 
                    className="w-full bg-emerald-600 hover:bg-emerald-700 mb-4"
                    onClick={() => handleChoosePackage('Annual')}
                  >
                    Choose Package
                  </Button>
                  <p className="text-sm text-slate-600">Maximum savings for long-term users</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* API Demo Section */}
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-6">Simple REST API</h2>
                <p className="text-xl text-slate-600 mb-8">
                  Send WhatsApp messages with a simple HTTP request. No complex SDKs or libraries required - just standard REST calls.
                </p>
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-slate-700">JSON request/response format</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-slate-700">Comprehensive error handling</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-slate-700">Rate limiting included</span>
                  </div>
                </div>
              </div>
              <div className="bg-slate-900 rounded-xl p-6 text-sm">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-slate-400">POST /send-message</span>
                  <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white p-2">
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <pre className="text-slate-300 overflow-x-auto"><code>{`{
  "apiKey": "your-api-key-here",
  "to": "+1234567890",
  "message": "Hello from CYBERX API!"
}`}</code></pre>
                <div className="mt-4 pt-4 border-t border-slate-700">
                  <span className="text-slate-400">Response:</span>
                  <pre className="text-emerald-400 mt-2"><code>{`{
  "success": true,
  "messageId": "msg_abc123xyz"
}`}</code></pre>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Phone className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold text-slate-900">CYBERX API</span>
              </div>
              <p className="text-slate-600 text-sm">The simplest way to integrate WhatsApp messaging into your applications.</p>
            </div>
            
            <div>
              <h3 className="font-semibold text-slate-900 mb-4">Product</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#" className="hover:text-blue-600">Features</a></li>
                <li><a href="#" className="hover:text-blue-600">Pricing</a></li>
                <li><a href="#" className="hover:text-blue-600">API Reference</a></li>
                <li><a href="#" className="hover:text-blue-600">Status</a></li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-semibold text-slate-900 mb-4">Support</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#" className="hover:text-blue-600">Documentation</a></li>
                <li><a href="#" className="hover:text-blue-600">Help Center</a></li>
                <li><a href="#" className="hover:text-blue-600">Contact</a></li>
                <li><a href="#" className="hover:text-blue-600">Discord</a></li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-semibold text-slate-900 mb-4">Legal</h3>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#" className="hover:text-blue-600">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-blue-600">Terms of Service</a></li>
                <li><a href="#" className="hover:text-blue-600">Cookie Policy</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-slate-200 pt-8 mt-8">
            <div className="flex flex-col md:flex-row justify-between items-center">
              <p className="text-sm text-slate-500">© 2024 CYBERX API. All rights reserved.</p>
              <div className="flex items-center space-x-6 mt-4 md:mt-0">
                <a href="#" className="text-slate-400 hover:text-slate-600">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M20 10c0-5.523-4.477-10-10-10S0 4.477 0 10c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V10h2.54V7.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V10h2.773l-.443 2.89h-2.33v6.988C16.343 19.128 20 14.991 20 10z" clipRule="evenodd"/>
                  </svg>
                </a>
                <a href="#" className="text-slate-400 hover:text-slate-600">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6.29 18.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0020 3.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.073 4.073 0 01.8 7.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 010 16.407a11.616 11.616 0 006.29 1.84"/>
                  </svg>
                </a>
                <a href="#" className="text-slate-400 hover:text-slate-600">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 0C4.477 0 0 4.484 0 10.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.942.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0020 10.017C20 4.484 15.522 0 10 0z" clipRule="evenodd"/>
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      <AuthModal 
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          // Don't reset pendingPayment here - let onAuthSuccess handle it
        }}
        initialMode={authMode}
        onAuthSuccess={() => {
          // If in payment flow, open payment modal after successful auth
          if (pendingPayment) {
            setIsPaymentModalOpen(true);
            // Don't reset pendingPayment yet - keep it until payment is completed
          }
        }}
      />
      
      <FreeTrialModal 
        isOpen={isFreeTrialModalOpen}
        onClose={() => setIsFreeTrialModalOpen(false)}
      />

      <PaymentModal 
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setSelectedPlan(null); // Clear selected plan when modal closes
          setPendingPayment(false); // Reset pending payment state
          // Don't remove payment_required flag on close - user must complete payment
        }}
        selectedPlan={selectedPlan}
        onPaymentSuccess={() => {
          // After successful payment, allow redirect to dashboard
          window.sessionStorage.removeItem('payment_required'); // Clear payment requirement
          setPendingPayment(false);
          setIsPaymentModalOpen(false);
          setSelectedPlan(null);
        }}
      />

      <PricingModal 
        isOpen={isPricingModalOpen}
        onClose={() => setIsPricingModalOpen(false)}
        onChoosePlan={(plan) => {
          // Close pricing modal first
          setIsPricingModalOpen(false);
          // Set the selected plan
          setSelectedPlan(plan);
          // Handle plan selection - open auth modal if not logged in
          if (user) {
            setIsPaymentModalOpen(true);
          } else {
            setPendingPayment(true);
            setAuthMode('register');
            setIsAuthModalOpen(true);
          }
        }}
      />
    </div>
  );
}
