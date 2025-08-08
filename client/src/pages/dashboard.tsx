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
      />

      {/* Main Content */}
      <div className="lg:pl-64">
        <main className="px-4 py-8 lg:px-8">
          {renderCurrentPage()}
        </main>
      </div>
    </div>
  );
}
