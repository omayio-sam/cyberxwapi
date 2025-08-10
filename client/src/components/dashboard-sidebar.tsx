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
      <div className="flex items-center space-x-3 px-4 py-4 border-b border-sidebar-border">
        <div className="w-8 h-8 bg-sidebar-primary rounded-lg flex items-center justify-center flex-shrink-0">
          <Phone className="w-5 h-5 text-sidebar-primary-foreground" />
        </div>
        <span className="text-lg font-bold text-sidebar-foreground truncate">CYBERX API</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        {/* Main Navigation */}
        <div className="space-responsive-sm">
          <ul className="space-y-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              
              return (
                <li key={item.id}>
                  <Button
                    variant={isActive ? "default" : "ghost"}
                    className={cn(
                      "w-full justify-start text-left text-sm h-auto py-3 px-3",
                      isActive 
                        ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90" 
                        : "text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent"
                    )}
                    onClick={() => onPageChange(item.id)}
                  >
                    <Icon className="w-4 h-4 mr-3 flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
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
    <div className="w-full h-full bg-sidebar border-r border-sidebar-border shadow-sm flex flex-col">
      <SidebarContent />
    </div>
  );
}