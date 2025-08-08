import { useState } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from '@/hooks/use-auth';
import { DashboardSidebar } from '@/components/dashboard-sidebar';
import { OverviewPage } from '@/components/dashboard-pages/overview';
import { PlaygroundPage } from '@/components/dashboard-pages/playground';
import { ApiKeysPage } from '@/components/dashboard-pages/api-keys';
import { MessagesPage } from '@/components/dashboard-pages/messages';
import { AnalyticsPage } from '@/components/dashboard-pages/analytics';
import { WebhooksPage } from '@/components/dashboard-pages/webhooks';
import { SettingsPage } from '@/components/dashboard-pages/settings';
import { InstanceManagementPage } from '@/components/dashboard-pages/instance-management';

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [currentPage, setCurrentPage] = useState('overview');
  const { user, logout } = useAuth();

  if (!user) {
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
      case 'settings':
        return <SettingsPage />;
      case 'instance-management':
        return <InstanceManagementPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar */}
      <DashboardSidebar
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        user={user}
        onLogout={handleLogout}
        onGoBack={handleGoBack}
      />

      {/* Main Content - Updated for always visible sidebar */}
      <div className="pl-80">
        <main className="px-4 py-8 lg:px-8">
          {renderCurrentPage()}
        </main>
      </div>
    </div>
  );
}
