import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  LogOut,
  ArrowLeft,
  ChevronDown,
  User,
  Settings,
  Menu,
  X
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
  isMobileMenuOpen?: boolean;
}

export function DashboardTopNav({ 
  user, 
  subscription,
  onLogout, 
  onGoBack, 
  onMobileMenuToggle, 
  isMobileMenuOpen 
}: DashboardTopNavProps) {
  
  const getInitials = (email: string) => {
    return email.split('@')[0].substring(0, 2).toUpperCase();
  };

  const getDaysRemaining = (endDate: string) => {
    const days = Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, days);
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

  return (
    <header className="bg-white border-b border-slate-200 shadow-sm z-20 relative">
      <div className="flex items-center justify-between px-4 py-3 lg:px-6">
        {/* Mobile Menu Toggle */}
        {onMobileMenuToggle && (
          <div className="lg:hidden">
            <Button
              variant="ghost"
              size="sm"
              onClick={onMobileMenuToggle}
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </Button>
          </div>
        )}

        {/* Right side - User profile and actions */}
        <div className="flex items-center space-x-3 ml-auto">

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-3 px-3 py-2 h-auto">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-slate-700">
                      {getInitials(user.email)}
                    </span>
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-sm font-medium text-slate-900 truncate max-w-32">
                      {user.email}
                    </p>
                    <p className="text-xs text-slate-500">{getSubscriptionText()}</p>
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 hidden sm:block" />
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