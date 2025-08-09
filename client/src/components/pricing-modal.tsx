import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, X } from 'lucide-react';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChoosePlan?: (plan: string) => void;
}

export function PricingModal({ isOpen, onClose, onChoosePlan }: PricingModalProps) {
  const handleChoosePlan = (planName: string) => {
    onChoosePlan?.(planName);
    // Modal closes automatically when onChoosePlan is called
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center">
          <DialogTitle className="text-3xl font-bold">Choose Your Plan</DialogTitle>
          <p className="text-slate-600 mt-2">
            All plans include full API access, unlimited messages, and 24/7 support
          </p>
        </DialogHeader>

        <div className="mt-6">
          {/* Monthly Plans */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {/* Basic Plan */}
            <Card className="relative border-2 hover:border-blue-300 transition-colors">
              <CardHeader className="text-center pb-6">
                <CardTitle className="text-xl font-bold">Basic</CardTitle>
                <CardDescription>Perfect for small businesses</CardDescription>
                <div className="mt-3">
                  <span className="text-3xl font-bold">KSh 500</span>
                  <span className="text-slate-600">/month</span>
                </div>
                <Badge variant="secondary" className="mt-2">1 Instance • 30 Days</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    1 WhatsApp Instance
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Unlimited Messages
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    REST API Access
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Basic Support
                  </li>
                </ul>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={() => handleChoosePlan('Basic')}
                >
                  Choose Basic
                </Button>
              </CardContent>
            </Card>

            {/* Standard Plan */}
            <Card className="relative border-2 border-blue-500 hover:border-blue-600 transition-colors">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-blue-500">Most Popular</Badge>
              </div>
              <CardHeader className="text-center pb-6 pt-6">
                <CardTitle className="text-xl font-bold">Standard</CardTitle>
                <CardDescription>Best for growing businesses</CardDescription>
                <div className="mt-3">
                  <span className="text-3xl font-bold">KSh 1,000</span>
                  <span className="text-slate-600">/month</span>
                </div>
                <Badge variant="secondary" className="mt-2">2 Instances • 30 Days</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    2 WhatsApp Instances
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Everything in Basic
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Priority Support
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Advanced Analytics
                  </li>
                </ul>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={() => handleChoosePlan('Standard')}
                >
                  Choose Standard
                </Button>
              </CardContent>
            </Card>

            {/* Quarterly Plan */}
            <Card className="relative border-2 hover:border-blue-300 transition-colors">
              <CardHeader className="text-center pb-6">
                <CardTitle className="text-xl font-bold">Quarterly</CardTitle>
                <CardDescription>3 months coverage</CardDescription>
                <div className="mt-3">
                  <span className="text-3xl font-bold">KSh 1,500</span>
                  <span className="text-slate-600">/3 months</span>
                </div>
                <Badge variant="secondary" className="mt-2">2 Instances • 90 Days</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    2 WhatsApp Instances
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    3 Months Coverage
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Priority Support
                  </li>
                  <li className="flex items-center">
                    <Check className="w-4 h-4 text-emerald-500 mr-2" />
                    Cost Savings
                  </li>
                </ul>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={() => handleChoosePlan('Quarterly')}
                >
                  Choose Quarterly
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Long-term Plans */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Semi-Annual Plan */}
            <Card className="relative border-2 border-blue-400 hover:border-blue-500 transition-colors">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-blue-500">6 Months</Badge>
              </div>
              <CardHeader className="text-center pb-6 pt-6">
                <CardTitle className="text-lg font-bold">Semi-Annual</CardTitle>
                <div className="mt-3">
                  <span className="text-2xl font-bold">KSh 3,000</span>
                  <span className="text-emerald-600 text-sm"> (Save KSh 3,000)</span>
                </div>
                <Badge variant="outline" className="bg-blue-100 text-blue-800 mt-2">
                  2 Instances • 6 Months
                </Badge>
              </CardHeader>
              <CardContent>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700 mb-3"
                  onClick={() => handleChoosePlan('Semi-Annual')}
                >
                  Choose Semi-Annual
                </Button>
                <p className="text-xs text-slate-600 text-center">Best value for growing businesses</p>
              </CardContent>
            </Card>

            {/* Annual Plan */}
            <Card className="relative border-2 border-emerald-400 hover:border-emerald-500 transition-colors">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-emerald-500">Best Deal</Badge>
              </div>
              <CardHeader className="text-center pb-6 pt-6">
                <CardTitle className="text-lg font-bold">Annual</CardTitle>
                <div className="mt-3">
                  <span className="text-2xl font-bold">KSh 6,000</span>
                  <span className="text-emerald-600 text-sm"> (Save KSh 6,000)</span>
                </div>
                <Badge variant="outline" className="bg-emerald-100 text-emerald-800 mt-2">
                  2 Instances • 1 Year
                </Badge>
              </CardHeader>
              <CardContent>
                <Button 
                  className="w-full bg-emerald-600 hover:bg-emerald-700 mb-3"
                  onClick={() => handleChoosePlan('Annual')}
                >
                  Choose Annual
                </Button>
                <p className="text-xs text-slate-600 text-center">Maximum savings for long-term users</p>
              </CardContent>
            </Card>
          </div>

          {/* Footer */}
          <div className="text-center mt-8 p-4 bg-slate-50 rounded-lg">
            <p className="text-sm text-slate-600">
              All plans include instant setup, 99.9% uptime, and expert support
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}