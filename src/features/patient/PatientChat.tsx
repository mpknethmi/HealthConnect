import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { db } from '@/lib/firebase';
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';

type AppointmentConversation = {
  appointmentId: string;
  doctorId: string;
  doctorDocId: string;
  doctorName: string;
  date: string;
  time: string;
};

type ChatMessage = {
  id: string;
  appointmentId: string;
  senderId: string;
  message: string;
  createdAt: string;
};

const toIso = (value: unknown) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return '';
};

export default function PatientChat() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<AppointmentConversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeAppointmentId, setActiveAppointmentId] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [doctorNamesByAnyId, setDoctorNamesByAnyId] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'doctors'), (snapshot) => {
      const map: Record<string, string> = {};
      snapshot.docs.forEach((d) => {
        const v = d.data() as Record<string, unknown>;
        const name = String(v.name ?? 'Doctor').trim() || 'Doctor';
        map[d.id] = name;
        const userId = String(v.userId ?? '').trim();
        if (userId) map[userId] = name;
      });
      setDoctorNamesByAnyId(map);
    }, () => setDoctorNamesByAnyId({}));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(collection(db, 'appointments'), where('patientId', '==', user.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        const doctorId = String(v.doctorId ?? '').trim();
        const doctorDocId = String(v.doctorDocId ?? '').trim();
        const mappedName = doctorNamesByAnyId[doctorId] || doctorNamesByAnyId[doctorDocId] || '';
        const rawName = String(v.doctorName ?? '').trim();
        return {
          appointmentId: d.id,
          doctorId,
          doctorDocId,
          doctorName: rawName || mappedName || 'Doctor',
          date: String(v.date ?? ''),
          time: String(v.time ?? ''),
        } satisfies AppointmentConversation;
      });
      rows.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
      setConversations(rows);
      setActiveAppointmentId((prev) => prev || rows[0]?.appointmentId || '');
    }, () => setConversations([]));
    return () => unsub();
  }, [user?.id, doctorNamesByAnyId]);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.id),
      where('read', '==', false),
    );
    const unsub = onSnapshot(q, (snapshot) => {
      snapshot.docs.forEach((item) => {
        void updateDoc(doc(db, 'notifications', item.id), {
          read: true,
          readAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    });
    return () => unsub();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(collection(db, 'chatMessages'), where('participantIds', 'array-contains', user.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          appointmentId: String(v.appointmentId ?? ''),
          senderId: String(v.senderId ?? ''),
          message: String(v.message ?? ''),
          createdAt: toIso(v.createdAt),
        } satisfies ChatMessage;
      });
      rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      setMessages(rows);
    }, () => setMessages([]));
    return () => unsub();
  }, [user?.id]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.appointmentId === activeAppointmentId) ?? null,
    [activeAppointmentId, conversations],
  );
  const thread = useMemo(
    () => messages.filter((m) => m.appointmentId === activeAppointmentId),
    [messages, activeAppointmentId],
  );

  const sendMessage = async () => {
    if (!user?.id || !activeConversation) return;
    const text = input.trim();
    if (!text) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'chatMessages'), {
        appointmentId: activeConversation.appointmentId,
        patientId: user.id,
        doctorId: activeConversation.doctorId,
        doctorDocId: activeConversation.doctorDocId,
        senderId: user.id,
        senderRole: 'patient',
        participantIds: [user.id, activeConversation.doctorId, activeConversation.doctorDocId].filter(Boolean),
        message: text,
        createdAt: serverTimestamp(),
      });
      setInput('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Chat" description="Live chat with doctors" />
      <div className="rounded-2xl border bg-card overflow-hidden h-[calc(100vh-11rem)] min-h-[560px]">
        <div className="grid md:grid-cols-[280px_1fr] h-full overflow-hidden">
          <div className="border-r bg-muted/20 p-3 space-y-2 overflow-y-auto min-h-0">
            {conversations.length === 0 ? (
              <p className="text-sm text-muted-foreground p-3">No conversations yet.</p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.appointmentId}
                  type="button"
                  onClick={() => setActiveAppointmentId(conv.appointmentId)}
                  className={`w-full text-left rounded-xl border px-3 py-2 transition-colors ${
                    activeAppointmentId === conv.appointmentId ? 'bg-primary/10 border-primary/30' : 'bg-card hover:bg-muted'
                  }`}
                >
                  <p className="text-sm font-medium">{conv.doctorName}</p>
                  <p className="text-xs text-muted-foreground">{conv.date} {conv.time}</p>
                </button>
              ))
            )}
          </div>
          <div className="flex flex-col h-full min-h-0 overflow-hidden">
            <div className="border-b px-4 py-3">
              <p className="font-medium">{activeConversation?.doctorName ?? 'Select a conversation'}</p>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 bg-muted/20 space-y-2">
              {!activeConversation ? (
                <p className="text-sm text-muted-foreground">Choose a conversation to start chatting.</p>
              ) : thread.length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages yet.</p>
              ) : (
                thread.map((m) => {
                  const mine = m.senderId === user?.id;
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
            <div className="border-t p-3 flex gap-2 shrink-0">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                className="rounded-xl"
                disabled={!activeConversation}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
              />
              <Button className="rounded-xl" onClick={() => void sendMessage()} disabled={!activeConversation || !input.trim() || sending}>
                Send
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
