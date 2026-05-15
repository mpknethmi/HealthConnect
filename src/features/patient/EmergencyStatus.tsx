import { useState, useEffect } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { Timeline } from '@/components/common/Timeline';
import { getAmbulanceRequests } from '@/data/mock-data';
import { Ambulance, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';

const statusSteps = [
  { label: 'Pending', description: 'Your emergency request has been received' },
  { label: 'Dispatched', description: 'Ambulance is on its way to you' },
  { label: 'Arriving', description: 'Ambulance is about to arrive at your location' },
  { label: 'Completed', description: 'Emergency transport has been completed' },
];

const statusToStep: Record<string, number> = {
  pending: 0,
  submitted: 0,
  approved: 0,
  dispatched: 1,
  arriving: 2,
  arrived: 3,
  completed: 3,
  cancelled: 0,
  rejected: 0,
};

export default function EmergencyStatus() {
  const { user } = useAuth();
  const request = getAmbulanceRequests().find(
    r => r.patientId === user?.id && !['rejected', 'cancelled', 'completed', 'arrived'].includes(r.status)
  );
  const [currentStep, setCurrentStep] = useState(statusToStep[request?.status || 'submitted'] ?? 0);

  // Simulate progress
  useEffect(() => {
    if (currentStep >= 3) return;
    const timer = setInterval(() => {
      setCurrentStep(s => Math.min(s + 1, 3));
    }, 5000);
    return () => clearInterval(timer);
  }, [currentStep]);

  if (!request) {
    return (
      <div className="max-w-lg mx-auto space-y-6 animate-in-up text-center py-12">
        <Ambulance className="h-12 w-12 mx-auto text-muted-foreground" />
        <h2 className="text-lg font-semibold">No active requests</h2>
        <Link to="/patient/emergency"><Button className="rounded-xl">Request Ambulance</Button></Link>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-6 animate-in-up">
      <PageHeader title="Emergency Status" description="Track your ambulance request in real-time" />

      <div className="rounded-2xl border bg-card p-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b">
          <div className="rounded-full bg-primary/10 p-3">
            <Ambulance className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="font-semibold">Request #{request.id.slice(0, 6).toUpperCase()}</p>
            <p className="text-xs text-muted-foreground">{request.location}</p>
          </div>
        </div>
        <div className="rounded-xl border bg-muted/30 p-3 mb-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Current Status</p>
            <span className="text-xs font-medium px-2 py-1 rounded-full capitalize bg-warning/10 text-warning">
              {statusSteps[currentStep].label}
            </span>
          </div>
          <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${((currentStep + 1) / statusSteps.length) * 100}%` }} />
          </div>
          <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
            <Clock3 className="h-3 w-3" />
            Help team updates request status continuously.
          </p>
        </div>

        <Timeline
          steps={statusSteps.map((s, i) => ({
            ...s,
            time: i <= currentStep ? new Date(Date.now() - (currentStep - i) * 300000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined,
          }))}
          currentStep={currentStep}
        />

        {request.assignedDriver && (
          <div className="mt-4 rounded-xl bg-muted p-3">
            <p className="text-sm"><span className="text-muted-foreground">Driver:</span> {request.assignedDriver}</p>
            {request.estimatedArrival && (
              <p className="text-sm"><span className="text-muted-foreground">ETA:</span> {request.estimatedArrival}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
