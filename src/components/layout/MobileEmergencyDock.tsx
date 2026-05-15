import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/app/providers/AuthProvider';

const EMERGENCY_PATH = '/patient/emergency';

/** Full-width mobile strip: links to public emergency request on every route (hidden on md+). */
export function MobileEmergencyDock() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user?.role === 'ambulance') return null;
  if (pathname === EMERGENCY_PATH) return null;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[60] bg-destructive md:hidden [padding-bottom:env(safe-area-inset-bottom,0px)]"
      role="navigation"
      aria-label="Emergency services"
    >
      <Button asChild variant="destructive" className="h-14 min-h-[3.5rem] w-full rounded-none text-base font-semibold">
        <Link to={EMERGENCY_PATH}>Emergency</Link>
      </Button>
    </div>
  );
}
