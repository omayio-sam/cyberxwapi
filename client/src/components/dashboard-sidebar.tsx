import { 
  PlayCircle, 
  Key, 
  MessageCircle, 
  Settings, 
  Webhook, 
  Phone,
  Home,
  BarChart3
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';


interface DashboardSidebarProps {
  currentPage: string;
  onPageChange: (page: string) => void;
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

export function DashboardSidebar({ currentPage, onPageChange }: DashboardSidebarProps) {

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
      <nav className="flex-1 px-4 py-6 space-y-6 overflow-y-auto">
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
                    onClick={() => onPageChange(item.id)}
                  >
                    <Icon className="w-4 h-4 mr-3" />
                    {item.label}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>

      </nav>

    </>
  );

  return (
    <>
      {/* Sidebar - Always visible and stuck, responsive width */}
      <div className="fixed inset-y-0 left-0 z-30 w-64 lg:w-80 bg-white border-r border-slate-200 shadow-lg flex flex-col max-h-screen overflow-hidden">
        <SidebarContent />
      </div>
    </>
  );
}