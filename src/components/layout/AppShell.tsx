import { useAuth } from '@/app/providers/AuthProvider';
import { Outlet } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { Topbar } from './Topbar';
import { MobileNav } from './MobileNav';
import { AdminEmergencyNotifier } from './AdminEmergencyNotifier';

export function AppShell() {
  const { user } = useAuth();

  return (
    <div className="flex h-screen bg-background">
      {user?.role === 'admin' ? <AdminEmergencyNotifier /> : null}
      <AppSidebar />
      <div className="flex flex-1 flex-col min-w-0">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-40 md:pb-6">
          <Outlet />
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
