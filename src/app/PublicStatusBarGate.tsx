import { useLocation } from 'react-router-dom';
import { PublicStatusBar } from '@/components/layout/PublicStatusBar';

const PUBLIC_STATUS_PATHS = new Set([
  '/',
  '/hospitals',
  '/doctors',
  '/about',
  '/contact',
  '/faq',
  '/emergency-info',
  '/patient/emergency',
  '/login',
  '/register',
  '/forgot-password',
]);

function showPublicStatusBar(pathname: string) {
  return PUBLIC_STATUS_PATHS.has(pathname);
}

export function PublicStatusBarGate() {
  const { pathname } = useLocation();
  if (!showPublicStatusBar(pathname)) return null;
  /** Mobile emergency dock is hidden here — sit flush so there is no empty strip below. */
  const flushMobileBottom = pathname === '/patient/emergency';
  return <PublicStatusBar flushMobileBottom={flushMobileBottom} />;
}
