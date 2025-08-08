import { useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { 
  PlayCircle, 
  Key, 
  MessageCircle, 
  Settings, 
  Webhook, 
  Phone,
  LogOut,
  Home,
  BarChart3,
  Menu,
  X,
  Smartphone,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Clock,
  RotateCcw,
  ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface WhatsAppInstance {
  id: string;
  instanceId: string;
  phoneNumber: string;
  status: 'connected' | 'disconnected' | 'pending';
  lastConnected?: string;
  canReconnect?: boolean;
}

interface DashboardSidebarProps {
  currentPage: string;
  onPageChange: (page: string) => void;
  user: { email: string; id: string };
  onLogout: () => void;
  onGoBack?: () => void;
}

const sidebarItems = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'playground', label: 'API Playground', icon: PlayCircle },
  { id: 'api-keys', label: 'API Keys', icon: Key },
  { id: 'messages', label: 'Recent Messages', icon: MessageCircle },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'webhooks', label: 'Webhooks', icon: Webhook },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function DashboardSidebar({ currentPage, onPageChange, user, onLogout, onGoBack }: DashboardSidebarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getInitials = (email: string) => {
    return email.split('@')[0].substring(0, 2).toUpperCase();
  };

  // Generate random instance ID
  const generateInstanceId = () => {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '#';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  // Mock WhatsApp instances data - in real app, this would come from API
  const mockInstances: WhatsAppInstance[] = [
    {
      id: '1',
      instanceId: '#A7B2C9',
      phoneNumber: '+254712345678',
      status: 'connected',
      lastConnected: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      canReconnect: true
    },
    {
      id: '2',
      instanceId: '#X9Y4Z1',
      phoneNumber: '+254798765432',
      status: 'disconnected',
      lastConnected: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      canReconnect: true
    }
  ];

  const { data: instances = mockInstances } = useQuery<WhatsAppInstance[]>({
    queryKey: ['/api/whatsapp/instances'],
    initialData: mockInstances,
  });

  const getStatusBadge = (status: WhatsAppInstance['status']) => {
    switch (status) {
      case 'connected':
        return (
          <Badge className="bg-green-100 text-green-800 text-xs">
            <CheckCircle className="w-3 h-3 mr-1" />
            Connected
          </Badge>
        );
      case 'disconnected':
        return (
          <Badge variant="destructive" className="text-xs">
            <XCircle className="w-3 h-3 mr-1" />
            Disconnected
          </Badge>
        );
      case 'pending':
        return (
          <Badge variant="secondary" className="text-xs">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-xs">
            {status}
          </Badge>
        );
    }
  };

  const handleManageInstance = (instanceId: string) => {
    // Navigate to instance management page
    onPageChange('instance-management');
  };

  const handleReconnectQR = (instanceId: string) => {
    // Handle QR code reconnection - especially for free trial users
    console.log('Reconnecting QR for instance:', instanceId);
    // This would trigger QR code generation for the instance
  };

  const SidebarContent = () => (
    <>
      {/* Logo and Brand */}
      <div className="flex items-center space-x-2 px-6 py-4 border-b border-slate-200">
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
          <Phone className="w-5 h-5 text-white" />
        </div>
        <span className="text-xl font-bold text-slate-900">CYBERX API</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-6">
        {/* Main Navigation */}
        <div>
          <ul className="space-y-2">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              
              return (
                <li key={item.id}>
                  <Button
                    variant={isActive ? "default" : "ghost"}
                    className={cn(
                      "w-full justify-start text-left",
                      isActive 
                        ? "bg-blue-600 text-white hover:bg-blue-700" 
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    )}
                    onClick={() => {
                      onPageChange(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    <Icon className="w-4 h-4 mr-3" />
                    {item.label}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Instances Section */}
        <div>
          <div className="flex items-center space-x-2 mb-3 px-2">
            <Smartphone className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-700">WhatsApp Instances</h3>
          </div>
          
          <Card className="bg-slate-50 border border-slate-200">
            <CardContent className="p-3">
              {instances.length === 0 ? (
                <div className="text-center py-4">
                  <Smartphone className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs text-slate-500">No instances connected</p>
                  <Button size="sm" className="mt-2 text-xs">
                    Connect WhatsApp
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {instances.map((instance) => (
                    <div key={instance.id} className="bg-white rounded-lg p-3 border border-slate-100">
                      {/* Instance Header */}
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2 py-1 rounded">
                            {instance.instanceId}
                          </span>
                          {getStatusBadge(instance.status)}
                        </div>
                      </div>
                      
                      {/* Instance Details Table */}
                      <div className="text-xs space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Phone:</span>
                          <span className="font-medium text-slate-700">{instance.phoneNumber}</span>
                        </div>
                        {instance.lastConnected && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Last:</span>
                            <span className="text-slate-600">
                              {new Date(instance.lastConnected).toLocaleTimeString()}
                            </span>
                          </div>
                        )}
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex space-x-2 mt-3">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="flex-1 text-xs h-7"
                          onClick={() => handleManageInstance(instance.id)}
                        >
                          <ExternalLink className="w-3 h-3 mr-1" />
                          Manage
                        </Button>
                        {instance.status !== 'connected' && instance.canReconnect && (
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="flex-1 text-xs h-7"
                            onClick={() => handleReconnectQR(instance.id)}
                          >
                            <RotateCcw className="w-3 h-3 mr-1" />
                            Reconnect
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </nav>

      {/* User Profile & Actions */}
      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
            <span className="text-sm font-medium text-slate-700">
              {getInitials(user.email)}
            </span>
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-900 truncate">{user.email}</p>
            <p className="text-xs text-slate-500">Active Subscription</p>
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="space-y-2">
          {onGoBack && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onGoBack}
              className="w-full justify-start text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onLogout}
            className="w-full justify-start text-slate-600 hover:text-slate-900"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign out
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Menu Button */}
      <div className="lg:hidden fixed top-4 left-4 z-50">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="bg-white shadow-md"
        >
          {isMobileMenuOpen ? (
            <X className="w-4 h-4" />
          ) : (
            <Menu className="w-4 h-4" />
          )}
        </Button>
      </div>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Desktop Sidebar - Sticky on large screens */}
      <div className="hidden lg:flex lg:w-80 lg:flex-col lg:fixed lg:inset-y-0 lg:z-30 bg-white border-r border-slate-200 shadow-lg">
        <SidebarContent />
      </div>

      {/* Mobile Sidebar */}
      <div className={cn(
        "lg:hidden fixed inset-y-0 left-0 z-40 w-80 bg-white border-r border-slate-200 shadow-xl transform transition-transform duration-300 ease-in-out",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <SidebarContent />
      </div>
    </>
  );
}