import { useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { DashboardSidebar } from '@/components/dashboard-sidebar';
import { DashboardTopNav } from '@/components/dashboard-topnav';
import { OverviewPage } from '@/components/dashboard-pages/overview';
import { PlaygroundPage } from '@/components/dashboard-pages/playground';
import { ApiKeysPage } from '@/components/dashboard-pages/api-keys';
import { MessagesPage } from '@/components/dashboard-pages/messages';
import { AnalyticsPage } from '@/components/dashboard-pages/analytics';
import { WebhooksPage } from '@/components/dashboard-pages/webhooks';
import { SettingsPage } from '@/components/dashboard-pages/settings';
import { ProfilePage } from '@/components/dashboard-pages/profile';
import { InstanceManagementPage } from '@/components/dashboard-pages/instance-management';
import { PaymentModal } from '@/components/payment-modal';

interface SubscriptionResponse {
  subscription: {
    plan: {
      name: string;
      duration: number;
    };
    status: 'active' | 'trial' | 'expired';
    endDate: string;
  } | null;
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [currentPage, setCurrentPage] = useState('overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const { user, logout } = useAuth();

  // Fetch user subscription data
  const { data: subscriptionResponse } = useQuery<SubscriptionResponse>({
    queryKey: ['/api/subscription/current'],
    enabled: !!user,
  });

  const subscription = subscriptionResponse?.subscription;

  if (!user) {
    setLocation('/');
    return null;
  }

  // Check if user needs to complete payment before accessing dashboard
  // Users who came through payment flow but haven't paid should be redirected back
  const paymentRequired = window.sessionStorage.getItem('payment_required') === 'true';
  const bypassPayment = window.sessionStorage.getItem('bypass_payment') === 'true';
  
  if (paymentRequired && !bypassPayment) {
    setLocation('/');
    return null;
  }

  const handleLogout = async () => {
    await logout();
    setLocation('/');
  };

  const handleGoBack = () => {
    // Navigate to previous page or landing page
    setLocation('/');
  };

  const handleProfileClick = () => {
    setCurrentPage('profile');
  };

  const handleSettingsClick = () => {
    setCurrentPage('settings');
  };

  const handleUpgradeClick = () => {
    setIsPaymentModalOpen(true);
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'overview':
        return <OverviewPage />;
      case 'playground':
        return <PlaygroundPage />;
      case 'api-keys':
        return <ApiKeysPage />;
      case 'messages':
        return <MessagesPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'webhooks':
        return <WebhooksPage />;
      case 'profile':
        return <ProfilePage />;
      case 'settings':
        return <SettingsPage />;
      case 'instances':
      case 'instance-management':
        return <InstanceManagementPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-30 transform transition-transform duration-300 ease-in-out lg:translate-x-0
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <DashboardSidebar
          currentPage={currentPage}
          onPageChange={(page) => {
            setCurrentPage(page);
            setIsMobileMenuOpen(false);
          }}
        />
      </div>

      {/* Main Content */}
      <div className="pl-16 sm:pl-56 lg:pl-64 min-h-screen bg-background">
        {/* Top Navigation */}
        <DashboardTopNav
          user={user}
          subscription={subscription}
          onLogout={handleLogout}
          onGoBack={handleGoBack}
          onMobileMenuToggle={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          onUpgrade={handleUpgradeClick}
          onProfile={handleProfileClick}
          onSettings={handleSettingsClick}
          isMobileMenuOpen={isMobileMenuOpen}
        />
        
        {/* Page Content */}
        <main className="px-4 py-6 lg:px-8">
          {renderCurrentPage()}
        </main>
      </div>

      {/* Payment Modal */}
      <PaymentModal 
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
      />
    </div>
  );
}
