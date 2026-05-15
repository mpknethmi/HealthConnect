import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/AuthProvider';
import {
  LayoutDashboard, Calendar, FileText, Building2, Ambulance, Users,
  Stethoscope, ClipboardList, UserCircle, Settings, ChevronLeft, ChevronRight,
  GitBranch, Package, BarChart3, Heart, Truck, MessageSquare,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserRole } from '@/types';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
}

const navItems: Record<string, NavItem[]> = {
  inpatient: [
    { label: 'Dashboard', path: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Appointments', path: '/patient/appointments', icon: Calendar },
    { label: 'Book Appointment', path: '/patient/appointments/book', icon: ClipboardList },
    { label: 'Chat', path: '/patient/chat', icon: MessageSquare },
    { label: 'Health Records', path: '/patient/ehr', icon: FileText },
    { label: 'Hospitals', path: '/patient/hospitals', icon: Building2 },
    { label: 'Emergency', path: '/patient/emergency', icon: Ambulance },
  ],
  outpatient: [
    { label: 'Dashboard', path: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Appointments', path: '/patient/appointments', icon: Calendar },
    { label: 'Book Appointment', path: '/patient/appointments/book', icon: ClipboardList },
    { label: 'Chat', path: '/patient/chat', icon: MessageSquare },
    { label: 'Health Records', path: '/patient/ehr', icon: FileText },
    { label: 'Hospitals', path: '/patient/hospitals', icon: Building2 },
  ],
  doctor: [
    { label: 'Dashboard', path: '/doctor/dashboard', icon: LayoutDashboard },
    { label: 'Schedule', path: '/doctor/schedule', icon: Calendar },
    { label: 'Appointments', path: '/doctor/appointments', icon: ClipboardList },
    { label: 'Patients', path: '/doctor/patients', icon: Users },
  ],
  ambulance: [
    { label: 'Dashboard', path: '/ambulance/dashboard', icon: LayoutDashboard },
  ],
  admin: [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Appointments', path: '/admin/appointments', icon: Calendar },
    { label: 'Doctors', path: '/admin/doctors', icon: Stethoscope },
    { label: 'Branches', path: '/admin/branches', icon: GitBranch },
    { label: 'Resources', path: '/admin/resources', icon: Package },
    { label: 'Emergencies', path: '/admin/emergency-requests', icon: Ambulance },
    { label: 'Ambulance fleet', path: '/admin/ambulance-fleet', icon: Truck },
    { label: 'Users', path: '/admin/users', icon: Users },
    { label: 'Reports', path: '/admin/reports', icon: BarChart3 },
  ],
  branch_admin: [
    { label: 'Branch Dashboard', path: '/branch/dashboard', icon: LayoutDashboard },
    { label: 'Emergencies', path: '/branch/emergencies', icon: Ambulance },
    { label: 'Fleet', path: '/branch/fleet', icon: Truck },
    { label: 'Appointments', path: '/branch/appointments', icon: Calendar },
    { label: 'Doctors', path: '/branch/doctors', icon: Stethoscope },
    { label: 'Patients', path: '/branch/patients', icon: Users },
    { label: 'Resources', path: '/branch/resources', icon: Package },
  ],
};

export function AppSidebar() {
  const { user } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  if (!user) return null;

  const items = navItems[user.role] || [];

  useEffect(() => {
    if (!user || (user.role !== 'inpatient' && user.role !== 'outpatient')) {
      setUnreadChatCount(0);
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.id),
      where('read', '==', false),
    );
    const unsub = onSnapshot(q, (snapshot) => {
      setUnreadChatCount(snapshot.size);
    }, () => setUnreadChatCount(0));
    return () => unsub();
  }, [user]);

  return (
    <aside
      className={`hidden md:flex flex-col border-r bg-card transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}
    >
      <div className={`flex items-center gap-2 border-b px-4 h-14 ${collapsed ? 'justify-center' : ''}`}>
        <Heart className="h-6 w-6 text-primary shrink-0" />
        {!collapsed && <span className="font-bold text-lg">HealthConnect</span>}
      </div>

      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {items.map(item => {
          const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200
                ${active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}
                ${collapsed ? 'justify-center px-2' : ''}
              `}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className="h-4.5 w-4.5 shrink-0" />
              {!collapsed && (
                <div className="flex items-center justify-between w-full gap-2">
                  <span>{item.label}</span>
                  {(item.path === '/patient/chat' && unreadChatCount > 0) ? (
                    <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground">
                      {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                  ) : null}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-2 border-t">
        <Link
          to="/settings/profile"
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${collapsed ? 'justify-center px-2' : ''}`}
        >
          <Settings className="h-4.5 w-4.5 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors justify-center"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}
