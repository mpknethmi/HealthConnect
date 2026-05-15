import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Video, Phone, MessageSquare, FileText } from 'lucide-react';
import { addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/app/providers/AuthProvider';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

type ConsultAppointment = {
  id: string;
  patientId: string;
  patientPhone: string;
  patientName: string;
  date: string;
  time: string;
  type: 'online' | 'in-person';
};

export default function DoctorConsult() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const [appointment, setAppointment] = useState<ConsultAppointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{
    id: string;
    message: string;
    senderId: string;
    createdAt: string;
  }>>([]);

  useEffect(() => {
    if (!appointmentId) {
      setLoading(false);
      setAppointment(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'appointments', appointmentId));
        if (cancelled) return;
        if (!snap.exists()) {
          setAppointment(null);
          setLoading(false);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        setAppointment({
          id: snap.id,
          patientId: String(data.patientId ?? ''),
          patientPhone: String(data.patientPhone ?? data.contactNumber ?? data.phone ?? ''),
          patientName: String(data.patientName ?? 'Unknown'),
          date: String(data.date ?? ''),
          time: String(data.time ?? ''),
          type: String(data.type ?? 'in-person').toLowerCase() === 'online' ? 'online' : 'in-person',
        });
      } catch {
        if (!cancelled) setAppointment(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  useEffect(() => {
    if (!appointment?.id) return;
    const q = query(collection(db, 'chatMessages'), where('appointmentId', '==', appointment.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        const createdAt = typeof v.createdAt === 'string'
          ? v.createdAt
          : (typeof v.createdAt === 'object' && v.createdAt !== null && 'toDate' in v.createdAt && typeof v.createdAt.toDate === 'function'
            ? (v.createdAt.toDate() as Date).toISOString()
            : '');
        return {
          id: d.id,
          message: String(v.message ?? ''),
          senderId: String(v.senderId ?? ''),
          createdAt,
        };
      });
      rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      setChatMessages(rows);
    }, () => setChatMessages([]));
    return () => unsub();
  }, [appointment?.id]);

  if (loading) {
    return <div className="text-center py-12"><p className="text-muted-foreground">Loading appointment...</p></div>;
  }

  if (!appointment) {
    return <div className="text-center py-12"><p className="text-muted-foreground">Appointment not found</p></div>;
  }

  const openZoom = () => {
    const meetingTopic = encodeURIComponent(`HealthConnect Consultation ${appointment.id}`);
    const url = `https://zoom.us/?zc=0&confno=${encodeURIComponent(appointment.id)}&topic=${meetingTopic}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const callPatient = () => {
    const cleaned = appointment.patientPhone.replace(/[^\d+]/g, '');
    if (!cleaned) {
      toast({ title: 'Patient phone not available', variant: 'destructive' });
      return;
    }
    window.location.href = `tel:${cleaned}`;
  };
  const sendChatMessage = async () => {
    if (!appointment.patientId) {
      toast({ title: 'Patient not linked', description: 'Missing patient ID for dashboard message.', variant: 'destructive' });
      return;
    }
    const message = chatInput.trim();
    if (!message) return;
    setChatSending(true);
    try {
      await addDoc(collection(db, 'chatMessages'), {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: user?.id ?? '',
        doctorDocId: '',
        senderId: user?.id ?? '',
        senderRole: 'doctor',
        participantIds: [appointment.patientId, user?.id ?? ''].filter(Boolean),
        message,
        createdAt: serverTimestamp(),
      });
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: appointment.patientId,
          title: `Message from Dr. ${user?.name ?? 'Doctor'}`,
          message,
          type: 'info',
          read: false,
          fromRole: 'doctor',
          fromUserId: user?.id ?? '',
          appointmentId: appointment.id,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Chat is the primary action. Notification write is best-effort.
      }
      setChatInput('');
    } catch (error) {
      const message = (typeof error === 'object' && error !== null && 'message' in error)
        ? String(error.message)
        : 'Failed to send message';
      toast({
        title: 'Failed to send message',
        description: message.includes('Missing or insufficient permissions')
          ? 'Firestore rules are not published yet. Please deploy latest rules.'
          : undefined,
        variant: 'destructive',
      });
    } finally {
      setChatSending(false);
    }
  };
  const viewRecords = () => {
    if (!appointment.patientId) {
      toast({ title: 'Patient record not linked', variant: 'destructive' });
      return;
    }
    navigate(`/doctor/patients/${appointment.patientId}/ehr`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in-up">
      <PageHeader title="Consultation" description={`Session with ${appointment.patientName}`} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <h3 className="font-semibold mb-3">Patient Info</h3>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {appointment.patientName}</p>
            <p><span className="text-muted-foreground">Date:</span> {appointment.date}</p>
            <p><span className="text-muted-foreground">Time:</span> {appointment.time}</p>
            <p><span className="text-muted-foreground">Type:</span> {appointment.type}</p>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <h3 className="font-semibold mb-3">Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="rounded-xl gap-2 h-auto py-4 flex-col" onClick={openZoom}>
              <Video className="h-5 w-5 text-primary" />
              <span className="text-xs">Launch Meeting</span>
            </Button>
            <Button variant="outline" className="rounded-xl gap-2 h-auto py-4 flex-col" onClick={callPatient}>
              <Phone className="h-5 w-5 text-primary" />
              <span className="text-xs">Call Patient</span>
            </Button>
            <Button
              variant="outline"
              className="rounded-xl gap-2 h-auto py-4 flex-col"
              onClick={() => setChatOpen(true)}
            >
              <MessageSquare className="h-5 w-5 text-primary" />
              <span className="text-xs">Send Message</span>
            </Button>
            <Button variant="outline" className="rounded-xl gap-2 h-auto py-4 flex-col" onClick={viewRecords}>
              <FileText className="h-5 w-5 text-primary" />
              <span className="text-xs">View Records</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border bg-muted/50 p-12 text-center">
        <Video className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="font-semibold text-lg">Video Consultation</h3>
        <p className="text-sm text-muted-foreground mt-1">Click "Launch Meeting" to start the video call</p>
        <p className="text-xs text-muted-foreground mt-2">(Integration placeholder)</p>
      </div>

      <Sheet open={chatOpen} onOpenChange={setChatOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle>Patient Chat</SheetTitle>
            <p className="text-xs text-muted-foreground">
              {appointment.patientName}
            </p>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-muted/20">
            {chatMessages.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No messages yet.</p>
            ) : (
              chatMessages.map((m) => {
                const mine = m.senderId && user?.id ? m.senderId === user.id : false;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-primary text-primary-foreground' : 'bg-card border'}`}>
                      <p>{m.message}</p>
                      {m.createdAt ? (
                        <p className={`mt-1 text-[10px] ${mine ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="border-t p-3 flex gap-2">
            <Input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type a message..."
              className="rounded-xl"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendChatMessage();
                }
              }}
            />
            <Button className="rounded-xl" onClick={() => void sendChatMessage()} disabled={chatSending || !chatInput.trim()}>
              Send
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
