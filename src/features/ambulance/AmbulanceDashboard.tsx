import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/app/providers/AuthProvider';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { AlertTriangle, MapPin, Navigation, Siren, TriangleAlert } from 'lucide-react';
import { finalizeEmergencyRequest, listenEmergencyRequests, requestAdditionalAmbulances, sendAmbulanceUpdate, updateEmergencyStatus, type EmergencyRequest } from '@/services/emergency.service';
import { updateAmbulanceLiveLocation } from '@/services/ambulance.service';

const toMapUrl = (latitude: number, longitude: number) => `https://www.google.com/maps?q=${latitude},${longitude}`;

export default function AmbulanceDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [ambulanceId, setAmbulanceId] = useState<string | null>(null);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [backupCount, setBackupCount] = useState(1);
  const [backupReason, setBackupReason] = useState('');
  const [updateText, setUpdateText] = useState('');
  const [sending, setSending] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertRequestId, setAlertRequestId] = useState<string | null>(null);
  const alertAudioRef = useRef<HTMLAudioElement | null>(null);
  const previousTopRequestRef = useRef<string | null>(null);

  useEffect(() => {
    alertAudioRef.current = new Audio('/alam.mp3');
    alertAudioRef.current.preload = 'auto';
    alertAudioRef.current.loop = true;
    return () => {
      const a = alertAudioRef.current;
      if (a) {
        a.pause();
        a.currentTime = 0;
      }
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void (async () => {
      try {
        const u = await getDoc(doc(db, 'users', user.id));
        if (cancelled) return;
        if (!u.exists()) return;
        const data = u.data() as Record<string, unknown>;
        const ambId = typeof data.ambulanceId === 'string' ? data.ambulanceId : null;
        setAmbulanceId(ambId);
      } catch {
        setAmbulanceId(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!ambulanceId) return;
    setLoading(true);
    const unsub = listenEmergencyRequests(
      (items) => {
        const mine = items
          .filter((r) => r.assignedUnits?.some((u) => u.ambulanceId === ambulanceId))
          .filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        setRequests(mine);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return () => unsub();
  }, [ambulanceId]);

  const activeRequest = useMemo(() => requests[0] ?? null, [requests]);

  useEffect(() => {
    const now = activeRequest?.id ?? null;
    if (now && previousTopRequestRef.current !== now) {
      const a = alertAudioRef.current;
      if (a) {
        a.currentTime = 0;
        void a.play().catch(() => {});
      }
      setAlertRequestId(now);
      setAlertOpen(true);
    }
    previousTopRequestRef.current = now;
  }, [activeRequest]);

  useEffect(() => {
    const a = alertAudioRef.current;
    if (!a) return;
    if (activeRequest?.status === 'dispatched') {
      void a.play().catch(() => {});
      return;
    }
    a.pause();
    a.currentTime = 0;
  }, [activeRequest?.status, activeRequest?.id]);

  const alertRequest = useMemo(
    () => (alertRequestId ? requests.find((r) => r.id === alertRequestId) ?? null : null),
    [requests, alertRequestId],
  );

  useEffect(() => {
    if (!ambulanceId) return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void updateAmbulanceLiveLocation(ambulanceId, {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [ambulanceId]);

  const stopAudio = () => {
    const a = alertAudioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
  };

  const markStatus = async (next: 'arriving' | 'completed') => {
    if (!activeRequest) return;
    try {
      if (next === 'completed') {
        await finalizeEmergencyRequest(activeRequest.id, 'completed');
      } else {
        await updateEmergencyStatus(activeRequest.id, next);
        if (next === 'arriving') stopAudio();
      }
      toast({ title: `Marked ${next}` });
      if (next === 'completed') stopAudio();
    } catch {
      toast({ title: 'Status update failed', variant: 'destructive' });
    }
  };

  const sendUpdate = async () => {
    if (!activeRequest || !updateText.trim()) return;
    setSending(true);
    try {
      await sendAmbulanceUpdate(activeRequest.id, updateText);
      setUpdateText('');
      toast({ title: 'Update sent to admin' });
    } catch {
      toast({ title: 'Failed to send update', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  const requestBackup = async () => {
    if (!activeRequest || !ambulanceId || !backupReason.trim()) return;
    setSending(true);
    try {
      await requestAdditionalAmbulances(activeRequest.id, {
        ambulanceId,
        count: backupCount,
        reason: backupReason,
      });
      setBackupReason('');
      toast({ title: 'Backup request sent to admin' });
    } catch {
      toast({ title: 'Backup request failed', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4 animate-in-up pb-24">
      <div className="rounded-3xl bg-gradient-to-br from-destructive/95 via-destructive to-orange-500 p-4 text-destructive-foreground shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs opacity-90">Ambulance Console</p>
            <p className="text-lg font-semibold">Live Dispatch</p>
          </div>
          <Siren className="h-6 w-6" />
        </div>
        <p className="mt-2 text-xs opacity-90">
          Keep this screen open. You will receive emergency alerts in realtime.
        </p>
      </div>

      {!ambulanceId ? (
        <Card className="rounded-2xl border border-destructive/30 bg-destructive/5">
          <CardContent className="pt-6 text-sm text-destructive">
            This account is not linked to an ambulance yet. Ask admin to assign this user in Ambulance fleet.
          </CardContent>
        </Card>
      ) : null}

      {activeRequest ? (
        <>
          <Card className="rounded-2xl border border-warning/40 shadow-sm">
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Assigned request</p>
                  <p className="text-base font-semibold">{activeRequest.emergencyType}</p>
                </div>
                <Badge variant="outline" className="capitalize">{activeRequest.status}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-muted/40 p-2">
                  <p className="text-[11px] text-muted-foreground">Patient</p>
                  <p className="font-medium">{activeRequest.patientName}</p>
                </div>
                <div className="rounded-xl bg-muted/40 p-2">
                  <p className="text-[11px] text-muted-foreground">People</p>
                  <p className="font-medium">{activeRequest.patientCount}</p>
                </div>
                <div className="rounded-xl bg-muted/40 p-2">
                  <p className="text-[11px] text-muted-foreground">Phone</p>
                  <p className="font-medium">{activeRequest.phoneNumber || '-'}</p>
                </div>
                <div className="rounded-xl bg-muted/40 p-2">
                  <p className="text-[11px] text-muted-foreground">District</p>
                  <p className="font-medium">{activeRequest.district || '-'}</p>
                </div>
              </div>
              <p className="rounded-xl bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                Admin instruction: {activeRequest.crewInstruction || 'No instruction yet'}
              </p>
            </CardContent>
          </Card>

          <Card className="overflow-hidden rounded-2xl border">
            <iframe
              title="Emergency map"
              className="h-56 w-full"
              loading="lazy"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${activeRequest.longitude - 0.01}%2C${activeRequest.latitude - 0.01}%2C${activeRequest.longitude + 0.01}%2C${activeRequest.latitude + 0.01}&layer=mapnik&marker=${activeRequest.latitude}%2C${activeRequest.longitude}`}
            />
            <div className="flex items-center justify-between border-t bg-card px-3 py-2 text-xs">
              <div className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" />
                {activeRequest.latitude.toFixed(6)}, {activeRequest.longitude.toFixed(6)}
              </div>
              <a href={toMapUrl(activeRequest.latitude, activeRequest.longitude)} target="_blank" rel="noreferrer" className="font-medium text-primary underline">
                Open nav
              </a>
            </div>
          </Card>

          <Card className="rounded-2xl border">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Update admin</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Textarea value={updateText} onChange={(e) => setUpdateText(e.target.value)} rows={3} placeholder="Reached scene, patient condition, route issues..." />
              <Button size="sm" className="w-full rounded-xl" disabled={sending || !updateText.trim()} onClick={() => void sendUpdate()}>
                Send update
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border">
            <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><TriangleAlert className="h-4 w-4 text-warning" />Request backup</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <div>
                <Label>Additional ambulances needed</Label>
                <Input type="number" min={1} max={10} value={backupCount} onChange={(e) => setBackupCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} />
              </div>
              <Textarea value={backupReason} onChange={(e) => setBackupReason(e.target.value)} rows={2} placeholder="Mass casualty, blocked access, severe condition..." />
              <Button size="sm" variant="outline" className="w-full rounded-xl" disabled={sending || !backupReason.trim()} onClick={() => void requestBackup()}>
                Send backup request
              </Button>
              {activeRequest.backupRequestedCount ? (
                <p className="text-xs text-muted-foreground">
                  Last request: +{activeRequest.backupRequestedCount} ({activeRequest.backupRequestedReason || '-'})
                </p>
              ) : null}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="rounded-2xl border">
          <CardContent className="pt-6 text-sm text-muted-foreground flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {loading ? 'Listening for assignments...' : 'No active emergency assigned. Keep this page open for realtime alerts.'}
          </CardContent>
        </Card>
      )}

      {activeRequest ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 p-3 backdrop-blur md:left-[240px]">
          <div className="mx-auto flex max-w-md gap-2">
            {activeRequest.status === 'dispatched' ? (
              <Button className="h-11 flex-1 rounded-xl" onClick={() => void markStatus('arriving')}>
                <Navigation className="mr-1 h-4 w-4" />
                Start trip
              </Button>
            ) : (
              <Button className="h-11 flex-1 rounded-xl" onClick={() => void markStatus('completed')}>
                Complete
              </Button>
            )}
          </div>
        </div>
      ) : null}

      <Dialog open={alertOpen && !!alertRequest} onOpenChange={setAlertOpen}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Siren className="h-5 w-5 text-destructive" />
              New emergency assigned
            </DialogTitle>
          </DialogHeader>
          {alertRequest ? (
            <div className="space-y-2 text-sm">
              <p><span className="text-muted-foreground">Patient:</span> {alertRequest.patientName}</p>
              <p><span className="text-muted-foreground">Phone:</span> {alertRequest.phoneNumber || '-'}</p>
              <p><span className="text-muted-foreground">Emergency type:</span> {alertRequest.emergencyType}</p>
              <p><span className="text-muted-foreground">People:</span> {alertRequest.patientCount}</p>
              <p><span className="text-muted-foreground">District:</span> {alertRequest.district || '-'}</p>
              <p><span className="text-muted-foreground">Location hint:</span> {alertRequest.locationHint || '-'}</p>
              <p>
                <span className="text-muted-foreground">Location:</span>{' '}
                <a
                  href={toMapUrl(alertRequest.latitude, alertRequest.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  {alertRequest.latitude.toFixed(6)}, {alertRequest.longitude.toFixed(6)}
                </a>
              </p>
            </div>
          ) : null}
          <DialogFooter className="gap-2">
            <Button
              className="rounded-xl"
              onClick={() => {
                setAlertOpen(false);
              }}
            >
              Acknowledge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
