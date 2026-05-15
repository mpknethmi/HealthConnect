import { Badge } from '@/components/ui/badge';
import type { AppointmentStatus, AmbulanceStatus } from '@/types';

const appointmentColors: Record<AppointmentStatus, string> = {
  pending: 'bg-warning/10 text-warning border-warning/20',
  upcoming: 'bg-info/10 text-info border-info/20',
  completed: 'bg-success/10 text-success border-success/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
  'in-progress': 'bg-warning/10 text-warning border-warning/20',
};

const ambulanceColors: Record<AmbulanceStatus, string> = {
  pending: 'bg-warning/10 text-warning border-warning/20',
  arriving: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  completed: 'bg-success/10 text-success border-success/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
  submitted: 'bg-muted text-muted-foreground border-border',
  approved: 'bg-info/10 text-info border-info/20',
  dispatched: 'bg-warning/10 text-warning border-warning/20',
  arrived: 'bg-success/10 text-success border-success/20',
  rejected: 'bg-destructive/10 text-destructive border-destructive/20',
};

export function StatusBadge({ status }: { status: AppointmentStatus | AmbulanceStatus }) {
  const colors = { ...appointmentColors, ...ambulanceColors };
  return (
    <Badge variant="outline" className={`rounded-full text-xs capitalize ${colors[status] || ''}`}>
      {status}
    </Badge>
  );
}
