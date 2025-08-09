import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  LogOut,
  ArrowLeft,
  ChevronDown,
  User,
  Settings,
  Menu,
  X,
  CreditCard,
  Clock
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Subscription {
  plan: {
    name: string;
    duration: number;
  };
  status: 'active' | 'trial' | 'expired';
  endDate: string;
}

interface DashboardTopNavProps {
  user: { email: string; id: string };
  subscription?: Subscription;
  onLogout: () => void;
  onGoBack?: () => void;
  onMobileMenuToggle?: () => void;
  onUpgrade?: () => void;
  isMobileMenuOpen?: boolean;
}

export function DashboardTopNav({ 
  user, 
  subscription,
  onLogout, 
  onGoBack, 
  onMobileMenuToggle, 
  onUpgrade,
  isMobileMenuOpen 
}: DashboardTopNavProps) {
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update time every second for live countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);
  
  const getInitials = (email: string) => {
    return email.split('@')[0].substring(0, 2).toUpperCase();
  };

  const getTimeRemaining = (endDate: string) => {
    const now = currentTime.getTime();
    const end = new Date(endDate).getTime();
    const diff = end - now;
    
    if (diff <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
    }
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    return { days, hours, minutes, seconds, expired: false };
  };

  const getDaysRemaining = (endDate: string) => {
    const { days } = getTimeRemaining(endDate);
    return days;
  };

  const getSubscriptionText = () => {
    if (!subscription) return 'Loading...';
    
    if (subscription.status === 'trial') {
      const remainingDays = getDaysRemaining(subscription.endDate);
      return `${remainingDays} day${remainingDays !== 1 ? 's' : ''} remaining`;
    }
    
    if (subscription.status === 'active') {
      const remainingDays = getDaysRemaining(subscription.endDate);
      return `${remainingDays} day${remainingDays !== 1 ? 's' : ''} remaining`;
    }
    
    return 'Plan expired';
  };

  const getCountdownDisplay = () => {
    if (!subscription || subscription.status === 'expired') return null;
    
    const timeLeft = getTimeRemaining(subscription.endDate);
    
    if (timeLeft.expired) {
      return (
        <div className="flex items-center space-x-1 px-3 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
          <Clock className="w-3 h-3" />
          <span>Expired</span>
        </div>
      );
    }
    
    const isTrialEnding = subscription.status === 'trial' && timeLeft.days <= 1;
    const isPlanEnding = subscription.status === 'active' && timeLeft.days <= 3;
    
    const bgColor = isTrialEnding ? 'bg-red-100 text-red-800' : 
                   isPlanEnding ? 'bg-orange-100 text-orange-800' : 
                   subscription.status === 'trial' ? 'bg-orange-100 text-orange-800' : 
                   'bg-green-100 text-green-800';
    
    return (
      <div className={`flex items-center space-x-1 px-3 py-1 ${bgColor} rounded-full text-xs font-medium`}>
        <Clock className="w-3 h-3" />
        <span>
          {timeLeft.days > 0 ? `${timeLeft.days}d ` : ''}
          {timeLeft.hours.toString().padStart(2, '0')}:
          {timeLeft.minutes.toString().padStart(2, '0')}:
          {timeLeft.seconds.toString().padStart(2, '0')}
          {subscription.status === 'trial' ? ' trial' : ' left'}
        </span>
      </div>
    );
  };

  return (
    <header className="bg-card border-b border-border shadow-sm z-20 relative">
      <div className="flex items-center justify-between px-4 py-3 lg:px-6">

        {/* Center - Countdown Timer */}
        <div className="flex-1 flex justify-center">
          {getCountdownDisplay()}
        </div>

        {/* Right side - User profile and actions */}
        <div className="flex items-center space-x-3">

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-3 px-3 py-2 h-auto">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-muted-foreground">
                      {getInitials(user.email)}
                    </span>
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-sm font-medium text-foreground truncate max-w-32">
                      {user.email}
                    </p>
                    <p className="text-xs text-muted-foreground">{getSubscriptionText()}</p>
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-muted-foreground hidden sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{user.email}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {getSubscriptionText()}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              
              
              <DropdownMenuItem>
                <User className="w-4 h-4 mr-2" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </DropdownMenuItem>
              {onUpgrade && (
                <DropdownMenuItem onClick={onUpgrade}>
                  <CreditCard className="w-4 h-4 mr-2" />
                  Upgrade Plan
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLogout} className="text-red-600">
                <LogOut className="w-4 h-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}