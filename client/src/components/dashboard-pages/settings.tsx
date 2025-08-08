import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/contexts/theme-context';
import { apiRequest } from '@/lib/queryClient';
import { 
  Settings as SettingsIcon,
  User,
  Bell,
  Shield,
  Smartphone,
  Key,
  AlertTriangle,
  CheckCircle,
  CreditCard
} from 'lucide-react';

interface UserSettings {
  notifications: {
    email: boolean;
    webhook: boolean;
    sms: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
    sessionTimeout: number;
  };
  preferences: {
    timezone: string;
    language: string;
    theme: string;
  };
}

interface Subscription {
  plan: {
    name: string;
    price: number;
    instances: number;
    duration: number;
    features: string[];
  };
  status: 'active' | 'trial' | 'expired';
  endDate: string;
}

export function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  
  const [settings, setSettings] = useState<UserSettings>({
    notifications: {
      email: true,
      webhook: false,
      sms: false,
    },
    security: {
      twoFactorEnabled: false,
      sessionTimeout: 24,
    },
    preferences: {
      timezone: 'UTC',
      language: 'en',
      theme: 'light',
    },
  });

  // Fetch user settings
  const { data: userSettings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
    enabled: !!user,
  });

  // Update local state when user settings are fetched
  useEffect(() => {
    if (userSettings) {
      setSettings(userSettings);
    }
  }, [userSettings]);

  // Mock subscription data
  const mockSubscription: Subscription = {
    plan: {
      name: 'Basic',
      price: 0,
      instances: 1,
      duration: 3,
      features: ['1 WhatsApp Instance', '100 messages/day']
    },
    status: 'trial',
    endDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
  };

  const { data: subscription = mockSubscription } = useQuery<Subscription>({
    queryKey: ['/api/user/subscription'],
    initialData: mockSubscription,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (newSettings: UserSettings) => {
      const response = await apiRequest('PUT', '/api/user/settings', newSettings);
      return response.json();
    },
    onSuccess: (data) => {
      // Update theme immediately when changed
      if (data.preferences?.theme) {
        setTheme(data.preferences.theme);
      }
      
      toast({
        title: "Settings Updated",
        description: "Your settings have been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user/settings'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSettingsChange = (section: keyof UserSettings, key: string, value: any) => {
    setSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
    
    // If theme is changed, update it immediately
    if (section === 'preferences' && key === 'theme') {
      setTheme(value);
    }
  };

  const saveSettings = () => {
    updateSettingsMutation.mutate(settings);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-100 text-green-800">Active</Badge>;
      case 'trial':
        return <Badge className="bg-blue-100 text-blue-800">Trial</Badge>;
      case 'expired':
        return <Badge variant="destructive">Expired</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getDaysRemaining = (endDate: string) => {
    const days = Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, days);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-600 mt-2">Manage your account preferences and security settings</p>
      </div>

      {/* Account Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <User className="w-5 h-5" />
            <span>Account Information</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={user?.email || ''}
                disabled
                className="bg-slate-50 mt-1"
              />
              <p className="text-xs text-slate-500 mt-1">Email address cannot be changed</p>
            </div>
            
            <div>
              <Label>Account Status</Label>
              <div className="flex items-center space-x-2 mt-1">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span className="text-sm font-medium text-green-600">Verified</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subscription Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <CreditCard className="w-5 h-5" />
            <span>Subscription</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <Label className="text-sm text-slate-600">Current Plan</Label>
              <div className="flex items-center space-x-2 mt-1">
                <span className="text-lg font-semibold">{subscription.plan.name}</span>
                {getStatusBadge(subscription.status)}
              </div>
            </div>
            
            <div>
              <Label className="text-sm text-slate-600">Expires On</Label>
              <div className="mt-1">
                <span className="text-lg font-semibold">{formatDate(subscription.endDate)}</span>
                {subscription.status === 'trial' && (
                  <p className="text-sm text-orange-600">
                    {getDaysRemaining(subscription.endDate)} days remaining
                  </p>
                )}
              </div>
            </div>
            
            <div>
              <Label className="text-sm text-slate-600">Instances</Label>
              <div className="mt-1">
                <span className="text-lg font-semibold">{subscription.plan.instances}</span>
                <p className="text-sm text-slate-500">WhatsApp instances</p>
              </div>
            </div>
          </div>
          
          {subscription.status === 'trial' && (
            <div className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-orange-600" />
                <span className="text-sm font-medium text-orange-800">
                  Trial expires in {getDaysRemaining(subscription.endDate)} days
                </span>
              </div>
              <p className="text-sm text-orange-700 mt-1">
                Upgrade to a paid plan to continue using the service after your trial ends.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Bell className="w-5 h-5" />
            <span>Notifications</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {settingsLoading ? (
            <div className="space-y-4">
              <div className="h-16 bg-slate-100 rounded animate-pulse" />
              <div className="h-16 bg-slate-100 rounded animate-pulse" />
              <div className="h-16 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="email-notifications">Email Notifications</Label>
                  <p className="text-sm text-slate-500">Receive email notifications for important events</p>
                </div>
                <Switch
                  id="email-notifications"
                  checked={settings.notifications.email}
                  onCheckedChange={(checked) => handleSettingsChange('notifications', 'email', checked)}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="webhook-notifications">Webhook Notifications</Label>
                  <p className="text-sm text-slate-500">Send webhooks for real-time event notifications</p>
                </div>
                <Switch
                  id="webhook-notifications"
                  checked={settings.notifications.webhook}
                  onCheckedChange={(checked) => handleSettingsChange('notifications', 'webhook', checked)}
                />
              </div>
              
              <Separator />
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="sms-notifications">SMS Notifications</Label>
                  <p className="text-sm text-slate-500">Receive SMS alerts for critical issues</p>
                </div>
                <Switch
                  id="sms-notifications"
                  checked={settings.notifications.sms}
                  onCheckedChange={(checked) => handleSettingsChange('notifications', 'sms', checked)}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Shield className="w-5 h-5" />
            <span>Security</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="two-factor">Two-Factor Authentication</Label>
              <p className="text-sm text-slate-500">Add an extra layer of security to your account</p>
            </div>
            <Switch
              id="two-factor"
              checked={settings.security.twoFactorEnabled}
              onCheckedChange={(checked) => handleSettingsChange('security', 'twoFactorEnabled', checked)}
            />
          </div>
          
          <Separator />
          
          <div>
            <Label htmlFor="session-timeout">Session Timeout</Label>
            <Select 
              value={settings.security.sessionTimeout.toString()} 
              onValueChange={(value) => handleSettingsChange('security', 'sessionTimeout', parseInt(value))}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 hour</SelectItem>
                <SelectItem value="8">8 hours</SelectItem>
                <SelectItem value="24">24 hours</SelectItem>
                <SelectItem value="168">1 week</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-slate-500 mt-1">How long to keep you logged in</p>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <SettingsIcon className="w-5 h-5" />
            <span>Preferences</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="timezone">Timezone</Label>
              <Select 
                value={settings.preferences.timezone} 
                onValueChange={(value) => handleSettingsChange('preferences', 'timezone', value)}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC">UTC</SelectItem>
                  <SelectItem value="America/New_York">Eastern Time</SelectItem>
                  <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                  <SelectItem value="Europe/London">London</SelectItem>
                  <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                  <SelectItem value="Africa/Nairobi">Nairobi</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="language">Language</Label>
              <Select 
                value={settings.preferences.language} 
                onValueChange={(value) => handleSettingsChange('preferences', 'language', value)}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="es">Spanish</SelectItem>
                  <SelectItem value="fr">French</SelectItem>
                  <SelectItem value="de">German</SelectItem>
                  <SelectItem value="sw">Swahili</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div>
            <Label htmlFor="theme">Theme</Label>
            <Select 
              value={settings.preferences.theme} 
              onValueChange={(value) => handleSettingsChange('preferences', 'theme', value)}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="auto">Auto</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button 
          onClick={saveSettings} 
          disabled={updateSettingsMutation.isPending}
          size="lg"
        >
          {updateSettingsMutation.isPending ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </div>
  );
}
