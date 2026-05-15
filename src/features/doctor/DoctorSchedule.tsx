import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { addDoc, collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Link } from 'react-router-dom';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const startHour = 8;
const endHour = 18;
const rowHeight = 72;
const headerHeight = 64;
const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
const dayNameByShort: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

type DoctorScheduleDoc = {
  id: string;
  availableDays: string[];
  timeSlots: Array<{ start: string; end: string }>;
};

type AppointmentRow = {
  id: string;
  patientName: string;
  patientId: string;
  patientPhone: string;
  date: string;
  time: string;
  status: string;
  type: string;
  doctorId: string;
};

export default function DoctorSchedule() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [doctorDoc, setDoctorDoc] = useState<DoctorScheduleDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [slotDate, setSlotDate] = useState(new Date().toISOString().slice(0, 10));
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    if (!user) return;
    const doctorsRef = collection(db, 'doctors');
    const qByUserId = query(doctorsRef, where('userId', '==', user.id), limit(1));
    const qByEmail = query(doctorsRef, where('email', '==', user.email), limit(1));

    let fallbackUnsub: (() => void) | null = null;
    const primaryUnsub = onSnapshot(qByUserId, (snapshot) => {
      if (!snapshot.empty) {
        const docSnap = snapshot.docs[0];
        const data = docSnap.data() as Record<string, unknown>;
        const slots = Array.isArray(data.timeSlots)
          ? data.timeSlots
            .map((slot) => ({
              start: String((slot as Record<string, unknown>).start ?? ''),
              end: String((slot as Record<string, unknown>).end ?? ''),
            }))
            .filter((slot) => slot.start && slot.end)
          : [];
        setDoctorDoc({
          id: docSnap.id,
          availableDays: Array.isArray(data.availableDays) ? data.availableDays.map((v) => String(v)) : [],
          timeSlots: slots,
        });
        setLoading(false);
        if (fallbackUnsub) {
          fallbackUnsub();
          fallbackUnsub = null;
        }
        return;
      }
      if (!fallbackUnsub) {
        fallbackUnsub = onSnapshot(qByEmail, (fallbackSnap) => {
          if (fallbackSnap.empty) {
            setDoctorDoc(null);
            setLoading(false);
            return;
          }
          const docSnap = fallbackSnap.docs[0];
          const data = docSnap.data() as Record<string, unknown>;
          const slots = Array.isArray(data.timeSlots)
            ? data.timeSlots
              .map((slot) => ({
                start: String((slot as Record<string, unknown>).start ?? ''),
                end: String((slot as Record<string, unknown>).end ?? ''),
              }))
              .filter((slot) => slot.start && slot.end)
            : [];
          setDoctorDoc({
            id: docSnap.id,
            availableDays: Array.isArray(data.availableDays) ? data.availableDays.map((v) => String(v)) : [],
            timeSlots: slots,
          });
          setLoading(false);
        });
      }
    });

    return () => {
      primaryUnsub();
      if (fallbackUnsub) fallbackUnsub();
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const appointmentsRef = collection(db, 'appointments');
    const unsub = onSnapshot(
      appointmentsRef,
      (snapshot) => {
        const doctorIds = new Set<string>([user.id]);
        if (doctorDoc?.id) doctorIds.add(doctorDoc.id);
        const rows = snapshot.docs
          .map((d) => {
            const item = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              patientName: String(item.patientName ?? 'Unknown'),
              patientId: String(item.patientId ?? ''),
              patientPhone: String(item.patientPhone ?? item.contactNumber ?? item.phone ?? ''),
              date: String(item.date ?? ''),
              time: String(item.time ?? ''),
              status: String(item.status ?? 'pending'),
              type: String(item.type ?? 'in-person'),
              doctorId: String(item.doctorId ?? ''),
            } satisfies AppointmentRow;
          })
          .filter((row) => doctorIds.has(row.doctorId));
        setAppointments(rows);
      },
      () => setAppointments([]),
    );
    return () => unsub();
  }, [user, doctorDoc?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const slots = doctorDoc?.timeSlots ?? [];
  const today = new Date();
  const weekDates = days.map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - today.getDay() + i + 1);
    return d.toISOString().split('T')[0];
  });
  const weekDayNames = useMemo(
    () => weekDates.map((date) => new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' })),
    [weekDates],
  );
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const appointmentsByDate = useMemo(() => {
    const grouped = new Map<string, AppointmentRow[]>();
    for (const appt of appointments) {
      if (!appt.date) continue;
      const list = grouped.get(appt.date) ?? [];
      list.push(appt);
      grouped.set(appt.date, list);
    }
    for (const [date, list] of grouped.entries()) {
      list.sort((a, b) => a.time.localeCompare(b.time));
      grouped.set(date, list);
    }
    return grouped;
  }, [appointments]);
  const selectedDayAppointments = appointmentsByDate.get(selectedDate) ?? [];
  const normalizePhone = (value: string) => value.replace(/[^\d+]/g, '');
  const handleCallPatient = (phone: string) => {
    const cleaned = normalizePhone(phone);
    if (!cleaned) {
      toast({ title: 'Patient phone not available', variant: 'destructive' });
      return;
    }
    window.location.href = `tel:${cleaned}`;
  };
  const handleSendDashboardMessage = async (appointment: AppointmentRow) => {
    if (!appointment.patientId) {
      toast({ title: 'Patient not linked', description: 'Missing patient ID for dashboard message.', variant: 'destructive' });
      return;
    }
    const message = window.prompt('Message for patient dashboard');
    if (!message || !message.trim()) return;
    try {
      await addDoc(collection(db, 'notifications'), {
        userId: appointment.patientId,
        title: `Message from Dr. ${user?.name ?? 'Doctor'}`,
        message: message.trim(),
        type: 'info',
        read: false,
        fromRole: 'doctor',
        fromUserId: user?.id ?? '',
        appointmentId: appointment.id,
        createdAt: serverTimestamp(),
      });
      toast({ title: 'Message sent to patient dashboard' });
    } catch {
      toast({ title: 'Failed to send message', variant: 'destructive' });
    }
  };
  const openZoom = (appointment: AppointmentRow) => {
    const meetingTopic = encodeURIComponent(`HealthConnect Consultation ${appointment.id}`);
    const url = `https://zoom.us/?zc=0&confno=${encodeURIComponent(appointment.id)}&topic=${meetingTopic}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const colorByType: Record<string, string> = {
    online: 'bg-blue-100 text-blue-900 border-blue-200',
    'video call': 'bg-blue-100 text-blue-900 border-blue-200',
    'in-person': 'bg-violet-100 text-violet-900 border-violet-200',
    hospital: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    home: 'bg-amber-100 text-amber-900 border-amber-200',
    default: 'bg-rose-100 text-rose-900 border-rose-200',
  };
  const nowDayIndex = weekDates.indexOf(now.toISOString().slice(0, 10));
  const nowMinuteOffset = (now.getHours() - startHour) * 60 + now.getMinutes();
  const showNowLine = nowDayIndex >= 0 && nowMinuteOffset >= 0 && nowMinuteOffset <= (endHour - startHour + 1) * 60;
  const appointmentsByDayHour = useMemo(() => {
    const map = new Map<string, AppointmentRow[]>();
    for (const item of appointments) {
      const hour = Number(String(item.time ?? '').split(':')[0] ?? NaN);
      if (!Number.isFinite(hour)) continue;
      const key = `${item.date}|${hour}`;
      const bucket = map.get(key) ?? [];
      bucket.push(item);
      map.set(key, bucket);
    }
    for (const [key, bucket] of map.entries()) {
      bucket.sort((a, b) => a.time.localeCompare(b.time));
      map.set(key, bucket);
    }
    return map;
  }, [appointments]);

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="My Schedule" description="Manage your weekly availability">
        <Button className="rounded-xl gap-2" onClick={() => setShowAdd(true)} disabled={!doctorDoc || loading}>
          <Plus className="h-4 w-4" /> Add Slot
        </Button>
      </PageHeader>

      <div className="rounded-2xl border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <div className="relative min-w-[980px]">
            <div className="grid grid-cols-[72px_repeat(7,minmax(120px,1fr))] border-b bg-muted/40">
              <div className="h-16 border-r" />
              {days.map((d, i) => {
                const date = weekDates[i];
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(date)}
                    className={`h-16 border-r px-2 text-center transition-colors ${
                      selectedDate === date ? 'bg-primary/10' : 'hover:bg-muted/70'
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase">{d}</p>
                    <p className="text-sm font-semibold">{new Date(`${date}T00:00:00`).getDate()}</p>
                    <p className="text-[10px] text-muted-foreground">{(appointmentsByDate.get(date) ?? []).length} appt</p>
                  </button>
                );
              })}
            </div>

            <div
              className="grid grid-cols-[72px_repeat(7,minmax(120px,1fr))]"
              style={{ gridTemplateRows: `repeat(${hours.length}, ${rowHeight}px)` }}
            >
              {hours.map((hour) => (
                <div key={`row-${hour}`} className="contents">
                  <div className="border-r border-b px-2 py-2 text-xs text-muted-foreground">
                    {new Date(2024, 0, 1, hour).toLocaleTimeString('en-US', { hour: 'numeric' })}
                  </div>
                  {weekDates.map((date, index) => {
                    const dayName = weekDayNames[index] ?? '';
                    const key = `${date}|${hour}`;
                    const entries = appointmentsByDayHour.get(key) ?? [];
                    const hasOpenSlot = doctorDoc?.availableDays.includes(dayName) && slots.some((s) => Number(s.start.slice(0, 2)) === hour);
                    return (
                      <button
                        key={`${date}-${hour}`}
                        type="button"
                        onClick={() => setSelectedDate(date)}
                        className={`relative border-r border-b p-1 text-left ${
                          selectedDate === date ? 'bg-primary/[0.04]' : ''
                        }`}
                      >
                        {hasOpenSlot && entries.length === 0 ? (
                          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] text-emerald-700">
                            Available
                          </div>
                        ) : null}
                        <div className="space-y-1">
                          {entries.slice(0, 2).map((entry) => {
                            const normalizedType = entry.type.toLowerCase();
                            const colorClass = colorByType[normalizedType] ?? colorByType.default;
                            return (
                              <div key={entry.id} className={`rounded-md border px-2 py-1 text-[11px] ${colorClass}`}>
                                <p className="font-semibold truncate">{entry.time} · {entry.patientName}</p>
                                <p className="truncate capitalize">{entry.type}</p>
                              </div>
                            );
                          })}
                          {entries.length > 2 ? (
                            <p className="text-[10px] text-muted-foreground px-1">+{entries.length - 2} more</p>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {showNowLine ? (
              <div
                className="pointer-events-none absolute left-[72px] right-0 border-t border-blue-500/70"
                style={{ top: `${headerHeight + (nowMinuteOffset / 60) * rowHeight}px` }}
              >
                <span className="absolute -left-[66px] -top-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                  {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="rounded-2xl border bg-card p-4 sm:p-5">
        <p className="text-sm font-semibold">Appointments on {selectedDate}</p>
        <div className="mt-3 space-y-2">
          {selectedDayAppointments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments for this day.</p>
          ) : (
            selectedDayAppointments.map((appointment) => (
              <div
                key={appointment.id}
                className="rounded-xl border bg-muted/20 px-3 py-2 text-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                  <p className="font-medium">{appointment.patientName}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {appointment.time} · {appointment.type}
                  </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs uppercase text-muted-foreground">{appointment.status}</p>
                  </div>
                </div>
                <div className="w-full border-t pt-2 mt-2">
                  <p className="text-xs font-semibold text-muted-foreground mb-2">Actions</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      className="rounded-lg text-xs"
                      onClick={() => openZoom(appointment)}
                    >
                      Launch Meeting
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg text-xs"
                      onClick={() => handleCallPatient(appointment.patientPhone)}
                    >
                      Call Patient
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg text-xs"
                      onClick={() => handleSendDashboardMessage(appointment)}
                    >
                      Send Message
                    </Button>
                    {appointment.patientId ? (
                      <Link to={`/doctor/patients/${appointment.patientId}/ehr`}>
                        <Button size="sm" variant="secondary" className="rounded-lg text-xs">View Records</Button>
                      </Link>
                    ) : (
                      <Button size="sm" variant="secondary" className="rounded-lg text-xs" disabled>
                        View Records
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Add Time Slot</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Date</Label><Input type="date" className="rounded-xl" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Start Time</Label><Input type="time" className="rounded-xl" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} /></div>
              <div><Label>End Time</Label><Input type="time" className="rounded-xl" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button
              className="rounded-xl"
              onClick={async () => {
                if (!doctorDoc) {
                  toast({ title: 'Doctor profile not found', variant: 'destructive' });
                  return;
                }
                if (!slotDate || !slotStart || !slotEnd || slotEnd <= slotStart) {
                  toast({ title: 'Please enter a valid date and time range', variant: 'destructive' });
                  return;
                }
                const dayShort = new Date(`${slotDate}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
                const dayName = dayNameByShort[dayShort] ?? dayShort;
                const currentDays = doctorDoc.availableDays ?? [];
                const currentSlots = doctorDoc.timeSlots ?? [];
                const exists = currentSlots.some((s) => s.start === slotStart && s.end === slotEnd);
                const nextSlots = exists ? currentSlots : [...currentSlots, { start: slotStart, end: slotEnd }];
                const nextDays = currentDays.includes(dayName) ? currentDays : [...currentDays, dayName];
                try {
                  await updateDoc(doc(collection(db, 'doctors'), doctorDoc.id), {
                    availableDays: nextDays,
                    timeSlots: nextSlots,
                    updatedAt: serverTimestamp(),
                  });
                  setShowAdd(false);
                  toast({ title: 'Slot added' });
                } catch {
                  toast({ title: 'Failed to save slot', variant: 'destructive' });
                }
              }}
            >
              Add Slot
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
