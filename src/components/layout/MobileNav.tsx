import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers/AuthProvider';
import {
  LayoutDashboard, Calendar, FileText, Building2, Ambulance,
  ClipboardList, Users, GitBranch, Package, BarChart3, Stethoscope, Truck, PhoneCall, MessageSquare,
} from 'lucide-react';

const mobileNavItems: Record<string, { label: string; path: string; icon: React.ElementType }[]> = {
  inpatient: [
    { label: 'Home', path: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Appts', path: '/patient/appointments', icon: Calendar },
    { label: 'Chat', path: '/patient/chat', icon: MessageSquare },
    { label: 'Hospitals', path: '/patient/hospitals', icon: Building2 },
    { label: 'SOS', path: '/patient/emergency', icon: Ambulance },
  ],
  outpatient: [
    { label: 'Home', path: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Appts', path: '/patient/appointments', icon: Calendar },
    { label: 'Chat', path: '/patient/chat', icon: MessageSquare },
    { label: 'Hospitals', path: '/patient/hospitals', icon: Building2 },
  ],
  doctor: [
    { label: 'Home', path: '/doctor/dashboard', icon: LayoutDashboard },
    { label: 'Schedule', path: '/doctor/schedule', icon: Calendar },
    { label: 'Appts', path: '/doctor/appointments', icon: ClipboardList },
    { label: 'Patients', path: '/doctor/patients', icon: Users },
  ],
  ambulance: [
    { label: 'Home', path: '/ambulance/dashboard', icon: LayoutDashboard },
  ],
  admin: [
    { label: 'Home', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Appts', path: '/admin/appointments', icon: Calendar },
    { label: 'Docs', path: '/admin/doctors', icon: Stethoscope },
    { label: 'Branches', path: '/admin/branches', icon: GitBranch },
    { label: 'Resources', path: '/admin/resources', icon: Package },
    { label: '911', path: '/admin/emergency-requests', icon: Ambulance },
    { label: 'Fleet', path: '/admin/ambulance-fleet', icon: Truck },
    { label: 'Users', path: '/admin/users', icon: Users },
    { label: 'Reports', path: '/admin/reports', icon: BarChart3 },
  ],
  branch_admin: [
    { label: 'Home', path: '/branch/dashboard', icon: LayoutDashboard },
    { label: 'Appts', path: '/branch/appointments', icon: Calendar },
    { label: 'Docs', path: '/branch/doctors', icon: Stethoscope },
    { label: 'Patients', path: '/branch/patients', icon: Users },
    { label: 'Resources', path: '/branch/resources', icon: Package },
  ],
};

export function MobileNav() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const items = mobileNavItems[user.role] || [];

  if (user.role === 'ambulance') {
    const activeHome = location.pathname === '/ambulance/dashboard' || location.pathname.startsWith('/ambulance/dashboard/');
    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t bg-card/95 backdrop-blur-lg [padding-bottom:env(safe-area-inset-bottom,0px)]">
        <div className="grid grid-cols-3 items-center gap-1 px-2 py-1">
          <Link
            to="/ambulance/dashboard"
            className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs transition-colors ${
              activeHome ? 'text-primary font-medium' : 'text-muted-foreground'
            }`}
          >
            <LayoutDashboard className={`h-5 w-5 ${activeHome ? 'text-primary' : ''}`} />
            <span>Home</span>
          </Link>
          <a href="tel:119" className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs text-destructive">
            <PhoneCall className="h-5 w-5" />
            <span>Hospital Call</span>
          </a>
          <a href="tel:1990" className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs text-destructive">
            <PhoneCall className="h-5 w-5" />
            <span>Call 1990</span>
          </a>
        </div>
      </nav>
    );
  }

  return (
    <nav className="md:hidden fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] left-0 right-0 z-50 border-t bg-card/95 backdrop-blur-lg">
      <div className="flex items-center justify-around px-1 py-1">
        {items.map(item => {
          const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-xs transition-colors
                ${active ? 'text-primary font-medium' : 'text-muted-foreground'}
              `}
            >
              <item.icon className={`h-5 w-5 ${active ? 'text-primary' : ''}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
