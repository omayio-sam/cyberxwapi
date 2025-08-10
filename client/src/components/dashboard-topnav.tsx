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
  onProfile?: () => void;
  onSettings?: () => void;
  isMobileMenuOpen?: boolean;
}

export function DashboardTopNav({ 
  user, 
  subscription,
  onLogout, 
  onGoBack, 
  onMobileMenuToggle, 
  onUpgrade,
  onProfile,
  onSettings,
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
    
    // Handle the subscription data structure properly
    const subscriptionData = subscription;
    
    if (!subscriptionData) return 'No subscription';
    
    const timeLeft = getTimeRemaining(subscriptionData.endDate);
    
    if (timeLeft.expired) {
      return 'Trial Expired';
    }
    
    if (subscriptionData.status === 'trial') {
      return `${timeLeft.days} day${timeLeft.days !== 1 ? 's' : ''} trial remaining`;
    }
    
    if (subscriptionData.status === 'active') {
      const planName = subscriptionData.plan?.name || 'Plan';
      return `${planName}: ${timeLeft.days} day${timeLeft.days !== 1 ? 's' : ''} remaining`;
    }
    
    return 'Trial Expired';
  };



  return (
    <header className="bg-card border-b border-border shadow-sm z-20 relative">
      <div className="container-responsive py-3 flex items-center justify-between">
        
        {/* Mobile Menu Button */}
        <Button
          variant="ghost"
          size="sm"
          className="lg:hidden p-2"
          onClick={onMobileMenuToggle}
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </Button>

        {/* Right side - User profile and actions */}
        <div className="flex items-center space-x-2 sm:space-x-3 ml-auto">
          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-2 sm:space-x-3 px-2 sm:px-3 py-2 h-auto">
                <div className="flex items-center space-x-2 sm:space-x-3">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 bg-muted rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-xs sm:text-sm font-medium text-muted-foreground">
                      {getInitials(user.email)}
                    </span>
                  </div>
                  <div className="hidden sm:block text-left min-w-0">
                    <p className="text-xs text-muted-foreground truncate max-w-32">
                      upgrade plan :{user.email}
                    </p>
                    <p className="text-responsive-sm font-medium text-foreground truncate">{getSubscriptionText()}</p>
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-muted-foreground hidden sm:block flex-shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-xs leading-none text-muted-foreground">upgrade plan :{user.email}</p>
                  <p className="text-sm font-medium leading-none">
                    {getSubscriptionText()}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              
              
              <DropdownMenuItem onClick={onProfile}>
                <User className="w-4 h-4 mr-2" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onSettings}>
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