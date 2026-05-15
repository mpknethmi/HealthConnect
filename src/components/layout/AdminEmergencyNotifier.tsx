import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  finalizeEmergencyRequest,
  listenEmergencyRequests,
  updateEmergencyStatus,
  type EmergencyRequest,
  type EmergencyStatus,
} from '@/services/emergency.service';

const statusStyles: Record<EmergencyStatus, string> = {
  pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  dispatched: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  arriving: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  completed: 'bg-green-500/10 text-green-600 border-green-500/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
};

/** After pending, dispatch is always assignment-based on the emergency board. */
const getNextAction = (status: EmergencyStatus) => {
  if (status === 'dispatched') return { label: 'Mark arriving', nextStatus: 'arriving' as EmergencyStatus };
  if (status === 'arriving') return { label: 'Mark completed', nextStatus: 'completed' as EmergencyStatus };
  return null;
};

const toMapUrl = (latitude: number, longitude: number) => `https://www.google.com/maps?q=${latitude},${longitude}`;

export function AdminEmergencyNotifier() {
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [popupRequestId, setPopupRequestId] = useState<string | null>(null);
  const [popupType, setPopupType] = useState<'emergency' | 'backup'>('emergency');
  const [updating, setUpdating] = useState(false);
  const initializedRef = useRef(false);
  const previousIdsRef = useRef<string[]>([]);
  const previousBackupAtRef = useRef<Record<string, string | undefined>>({});
  const alertAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    alertAudioRef.current = new Audio('/alam.mp3');
    alertAudioRef.current.preload = 'auto';
    alertAudioRef.current.loop = true;
    return () => {
      if (alertAudioRef.current) {
        alertAudioRef.current.pause();
        alertAudioRef.current.currentTime = 0;
      }
      alertAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = listenEmergencyRequests((items) => {
      if (!initializedRef.current) {
        setRequests(items);
        previousIdsRef.current = items.map((item) => item.id);
        const initialBackupMap: Record<string, string | undefined> = {};
        for (const item of items) {
          initialBackupMap[item.id] = item.backupRequestedAt;
        }
        previousBackupAtRef.current = initialBackupMap;
        initializedRef.current = true;
        return;
      }

      const currentIds = items.map((item) => item.id);
      const newIds = currentIds.filter((id) => !previousIdsRef.current.includes(id));
      const backupTriggeredIds: string[] = [];

      for (const item of items) {
        const previousBackupAt = previousBackupAtRef.current[item.id];
        if (
          item.backupRequestedAt &&
          item.backupRequestedAt !== previousBackupAt &&
          item.status !== 'completed' &&
          item.status !== 'cancelled'
        ) {
          backupTriggeredIds.push(item.id);
        }
      }

      if (newIds.length > 0 && previousIdsRef.current.length > 0) {
        setPopupRequestId(newIds[newIds.length - 1]);
        setPopupType('emergency');

        const audio = alertAudioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {
            // Browser autoplay policy may block until a user gesture occurs.
          });
        }
      }
      if (backupTriggeredIds.length > 0) {
        setPopupRequestId(backupTriggeredIds[backupTriggeredIds.length - 1]);
        setPopupType('backup');
        const audio = alertAudioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {
            // Browser autoplay policy may block until a user gesture occurs.
          });
        }
      }

      setRequests(items);
      previousIdsRef.current = currentIds;
      const nextBackupMap: Record<string, string | undefined> = {};
      for (const item of items) {
        nextBackupMap[item.id] = item.backupRequestedAt;
      }
      previousBackupAtRef.current = nextBackupMap;
    });

    return () => unsubscribe();
  }, []);

  const popupRequest = useMemo(
    () => requests.find((request) => request.id === popupRequestId) ?? null,
    [requests, popupRequestId],
  );

  useEffect(() => {
    if (!popupRequest) stopAudio();
  }, [popupRequest]);

  const stopAudio = () => {
    const audio = alertAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
  };

  const handleStatusUpdate = async (status: EmergencyStatus) => {
    if (!popupRequest) return;
    setUpdating(true);
    try {
      if (status === 'completed' || status === 'cancelled') {
        await finalizeEmergencyRequest(popupRequest.id, status);
      } else {
        await updateEmergencyStatus(popupRequest.id, status);
      }
      if (status === 'completed' || status === 'cancelled') {
        setPopupRequestId(null);
      }
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Dialog
      open={!!popupRequest}
      onOpenChange={(open) => {
        if (!open) {
          stopAudio();
          setPopupRequestId(null);
        }
      }}
    >
      <DialogContent className="rounded-2xl w-[95vw] max-w-lg">
        <DialogHeader>
          <DialogTitle>{popupType === 'backup' ? 'Backup Request Alert' : 'Emergency Request Alert'}</DialogTitle>
        </DialogHeader>
        {popupRequest ? (
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Patient:</span> {popupRequest.patientName}</p>
            <p><span className="text-muted-foreground">Phone:</span> {popupRequest.phoneNumber}</p>
            <p><span className="text-muted-foreground">Patient Count:</span> {popupRequest.patientCount}</p>
            <p><span className="text-muted-foreground">Emergency Type:</span> {popupRequest.emergencyType}</p>
            <p><span className="text-muted-foreground">District:</span> {popupRequest.district || '-'}</p>
            <p><span className="text-muted-foreground">Description:</span> {popupRequest.description || '-'}</p>
            <p><span className="text-muted-foreground">Location Hint:</span> {popupRequest.locationHint || '-'}</p>
            <p>
              <span className="text-muted-foreground">Location:</span>{' '}
              <a
                href={toMapUrl(popupRequest.latitude, popupRequest.longitude)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                {popupRequest.latitude}, {popupRequest.longitude}
              </a>
            </p>
            <p><span className="text-muted-foreground">Received:</span> {new Date(popupRequest.createdAt).toLocaleString()}</p>
            {popupRequest.backupRequestedAt ? (
              <>
                <p>
                  <span className="text-muted-foreground">Backup needed:</span>{' '}
                  {popupRequest.backupRequestedCount ?? 1} ambulance(s)
                </p>
                <p><span className="text-muted-foreground">Backup reason:</span> {popupRequest.backupRequestedReason || '-'}</p>
                <p><span className="text-muted-foreground">Backup requested at:</span> {new Date(popupRequest.backupRequestedAt).toLocaleString()}</p>
              </>
            ) : null}
            <p>
              <span className="text-muted-foreground mr-2">Status:</span>
              <Badge variant="outline" className={`rounded-full capitalize ${statusStyles[popupRequest.status] ?? ''}`}>
                {popupRequest.status}
              </Badge>
            </p>
          </div>
        ) : null}
        <DialogFooter className="flex flex-wrap gap-2">
          {popupRequest ? (
            <>
              {popupRequest.status === 'pending' ? (
                <Button className="rounded-xl" asChild>
                  <Link
                    to={`/admin/emergency-requests?assign=${popupRequest.id}`}
                    onClick={() => {
                      stopAudio();
                      setPopupRequestId(null);
                    }}
                  >
                    Open dispatch board
                  </Link>
                </Button>
              ) : null}
              {getNextAction(popupRequest.status) ? (
                <Button
                  className="rounded-xl"
                  disabled={updating}
                  onClick={() => void handleStatusUpdate(getNextAction(popupRequest.status)!.nextStatus)}
                >
                  {getNextAction(popupRequest.status)!.label}
                </Button>
              ) : null}
              {popupRequest.status !== 'completed' && popupRequest.status !== 'cancelled' ? (
                <Button variant="outline" className="rounded-xl" disabled={updating} onClick={() => void handleStatusUpdate('cancelled')}>
                  Cancel
                </Button>
              ) : null}
              <Button
                variant="ghost"
                className="rounded-xl"
                onClick={() => {
                  stopAudio();
                  setPopupRequestId(null);
                }}
              >
                Dismiss
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
