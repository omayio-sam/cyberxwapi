import { 
  PlayCircle, 
  Key, 
  MessageCircle, 
  Settings, 
  Webhook, 
  Phone,
  Home,
  BarChart3,
  Smartphone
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
  { id: 'instances', label: 'Instances', icon: Smartphone },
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
      <div className="flex items-center space-x-2 px-4 py-3 border-b border-sidebar-border">
        <div className="w-7 h-7 bg-sidebar-primary rounded-lg flex items-center justify-center">
          <Phone className="w-4 h-4 text-sidebar-primary-foreground" />
        </div>
        <span className="text-lg font-bold text-sidebar-foreground hidden sm:block">CYBERX API</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-4">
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
                      "w-full justify-start text-left text-sm",
                      isActive 
                        ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90" 
                        : "text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent"
                    )}
                    onClick={() => onPageChange(item.id)}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    <span className="hidden sm:block">{item.label}</span>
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
      <div className="fixed inset-y-0 left-0 z-30 w-16 sm:w-56 lg:w-64 bg-sidebar border-r border-sidebar-border shadow-sm flex flex-col h-screen">
        <SidebarContent />
      </div>
    </>
  );
}