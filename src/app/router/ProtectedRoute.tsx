import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers/AuthProvider';
import type { UserRole } from '@/types';

interface Props {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home = user.role === 'admin'
      ? '/admin/dashboard'
      : user.role === 'branch_admin'
        ? '/branch/dashboard'
      : user.role === 'doctor'
        ? '/doctor/dashboard'
        : user.role === 'ambulance'
          ? '/ambulance/dashboard'
          : '/patient/dashboard';
    return <Navigate to={home} replace />;
  }

  return <>{children}</>;
}
