import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { Stepper } from '@/components/common/Stepper';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Star, ArrowLeft, ArrowRight, Check, Video, MapPin } from 'lucide-react';
import { addDoc, collection, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { TimeSlot } from '@/types';

const steps = ['Specialization', 'Doctor', 'Time Slot', 'Type', 'Confirm'];

type DoctorRow = {
  id: string;
  userId?: string;
  name: string;
  specialization: string;
  branchId: string;
  branchName: string;
  experience: number;
  rating: number;
  availableDays: string[];
  timeSlots: Array<{ start: string; end: string }>;
  unavailableDates: string[];
  status: string;
  availabilityStatus: string;
};

type AppointmentRow = {
  id: string;
  doctorId: string;
  date: string;
  time: string;
  status: string;
};

const formatDate = (date: Date) => date.toISOString().slice(0, 10);
const dayName = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long' });

const expandHourRange = (start: string, end: string, doctorId: string, date: string) => {
  const startHour = Number(start.split(':')[0] ?? NaN);
  const endHour = Number(end.split(':')[0] ?? NaN);
  if (!Number.isFinite(startHour) || !Number.isFinite(endHour) || endHour <= startHour) return [];
  const result: TimeSlot[] = [];
  for (let hour = startHour; hour < endHour; hour += 1) {
    const hh = String(hour).padStart(2, '0');
    result.push({
      id: `${doctorId}-${date}-${hh}:00`,
      doctorId,
      date,
      startTime: `${hh}:00`,
      endTime: `${String(hour + 1).padStart(2, '0')}:00`,
      isBooked: false,
    });
  }
  return result;
};

export default function BookAppointment() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [spec, setSpec] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorRow | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [type, setType] = useState<'online' | 'in-person'>('in-person');
  const [loading, setLoading] = useState(false);
  const [doctors, setDoctors] = useState<DoctorRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'doctors'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          userId: typeof item.userId === 'string' ? item.userId : undefined,
          name: String(item.name ?? 'Doctor'),
          specialization: String(item.specialty ?? item.specialization ?? 'General Medicine'),
          branchId: String(item.branchId ?? ''),
          branchName: String(item.branchName ?? ''),
          experience: Number(item.experience ?? 0),
          rating: Number(item.rating ?? 4.5),
          availableDays: Array.isArray(item.availableDays) ? item.availableDays.map((v) => String(v)) : [],
          timeSlots: Array.isArray(item.timeSlots)
            ? item.timeSlots
              .map((slot) => ({
                start: String((slot as Record<string, unknown>).start ?? ''),
                end: String((slot as Record<string, unknown>).end ?? ''),
              }))
              .filter((slot) => slot.start && slot.end)
            : [],
          unavailableDates: Array.isArray(item.unavailableDates) ? item.unavailableDates.map((v) => String(v)) : [],
          status: String(item.status ?? 'active'),
          availabilityStatus: String(item.availabilityStatus ?? 'available'),
        } satisfies DoctorRow;
      }).filter((d) => d.status === 'active');
      setDoctors(rows);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'appointments'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const item = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          doctorId: String(item.doctorId ?? ''),
          date: String(item.date ?? ''),
          time: String(item.time ?? ''),
          status: String(item.status ?? 'pending').toLowerCase(),
        } satisfies AppointmentRow;
      });
      setAppointments(rows);
    });
    return () => unsub();
  }, []);

  const filteredDoctors = useMemo(
    () => doctors.filter((d) => (!spec || d.specialization === spec) && d.availabilityStatus !== 'unavailable'),
    [doctors, spec],
  );
  const availableSlots = useMemo(() => {
    if (!selectedDoctor) return [];
    const nextDays = Array.from({ length: 14 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() + i);
      return date;
    });
    const blockedStatuses = new Set(['pending', 'upcoming', 'in-progress']);
    const bookedKey = new Set(
      appointments
        .filter((a) => blockedStatuses.has(a.status))
        .map((a) => `${a.doctorId}|${a.date}|${a.time}`),
    );
    const slots: TimeSlot[] = [];
    for (const date of nextDays) {
      const dateIso = formatDate(date);
      if (!selectedDoctor.availableDays.includes(dayName(date))) continue;
      if (selectedDoctor.unavailableDates.includes(dateIso)) continue;
      for (const range of selectedDoctor.timeSlots) {
        const expanded = expandHourRange(range.start, range.end, selectedDoctor.id, dateIso);
        for (const slot of expanded) {
          const keyByDocId = `${selectedDoctor.id}|${slot.date}|${slot.startTime}`;
          const keyByUserId = selectedDoctor.userId ? `${selectedDoctor.userId}|${slot.date}|${slot.startTime}` : '';
          const isBooked = bookedKey.has(keyByDocId) || (keyByUserId ? bookedKey.has(keyByUserId) : false);
          if (!isBooked) slots.push(slot);
        }
      }
    }
    return slots;
  }, [appointments, selectedDoctor]);
  const uniqueDates = useMemo(() => [...new Set(availableSlots.map((s) => s.date))].slice(0, 7), [availableSlots]);
  const specializations = useMemo(
    () => [...new Set(doctors.map((d) => d.specialization).filter(Boolean))].sort(),
    [doctors],
  );

  const canNext = () => {
    if (step === 0) return !!spec;
    if (step === 1) return !!selectedDoctor;
    if (step === 2) return !!selectedSlot;
    return true;
  };

  const handleBook = async () => {
    if (!user || !selectedDoctor || !selectedSlot) return;
    setLoading(true);
    try {
      const doctorRefId = selectedDoctor.userId || selectedDoctor.id;
      const slotTaken = appointments.some((a) =>
        (a.doctorId === selectedDoctor.id || a.doctorId === doctorRefId) &&
        a.date === selectedSlot.date &&
        a.time === selectedSlot.startTime &&
        (a.status === 'pending' || a.status === 'upcoming' || a.status === 'in-progress'),
      );
      if (slotTaken) {
        toast({ title: 'This slot was just booked. Please select another.', variant: 'destructive' });
        setLoading(false);
        return;
      }
      await addDoc(collection(db, 'appointments'), {
        patientId: user.id,
        patientName: user.name,
        patientPhone: user.phone ?? '',
        doctorId: doctorRefId,
        doctorDocId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        specialization: selectedDoctor.specialization,
        branchId: selectedDoctor.branchId,
        branchName: selectedDoctor.branchName,
        date: selectedSlot.date,
        time: selectedSlot.startTime,
        status: 'pending',
        type,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLoading(false);
      toast({ title: 'Appointment booked!', description: `With ${selectedDoctor.name} on ${selectedSlot.date}` });
      navigate('/patient/appointments');
    } catch {
      setLoading(false);
      toast({ title: 'Booking failed', variant: 'destructive' });
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in-up">
      <PageHeader title="Book Appointment" description="Follow the steps to schedule your visit" />
      <Stepper steps={steps} currentStep={step} />

      <div className="rounded-2xl border bg-card p-6 min-h-[300px]">
        {step === 0 && (
          <div className="space-y-3">
            <h3 className="font-semibold mb-4">Select Specialization</h3>
            <RadioGroup value={spec} onValueChange={setSpec} className="grid gap-2 sm:grid-cols-2">
              {specializations.map(s => (
                <Label key={s} className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${spec === s ? 'border-primary bg-accent' : 'hover:bg-muted'}`}>
                  <RadioGroupItem value={s} />
                  <span>{s}</span>
                </Label>
              ))}
            </RadioGroup>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h3 className="font-semibold mb-4">Choose a Doctor</h3>
            <div className="grid gap-3">
              {filteredDoctors.map(d => (
                <button
                  key={d.id}
                  onClick={() => setSelectedDoctor(d)}
                  className={`flex items-center gap-4 rounded-xl border p-4 text-left transition-colors ${selectedDoctor?.id === d.id ? 'border-primary bg-accent' : 'hover:bg-muted'}`}
                >
                  <div className="rounded-full bg-primary/10 p-3 text-primary font-bold text-sm">{d.name.split(' ').map(n => n[0]).join('')}</div>
                  <div className="flex-1">
                    <p className="font-medium">{d.name}</p>
                    <p className="text-sm text-muted-foreground">{d.specialization} • {d.experience}y exp</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm"><Star className="h-3.5 w-3.5 fill-warning text-warning" />{d.rating.toFixed(1)}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="font-semibold mb-4">Select Time Slot</h3>
            {uniqueDates.map(date => (
              <div key={date}>
                <p className="text-sm font-medium text-muted-foreground mb-2">{date}</p>
                <div className="flex flex-wrap gap-2">
                  {availableSlots.filter(s => s.date === date).map(s => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedSlot(s)}
                      className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${selectedSlot?.id === s.id ? 'border-primary bg-accent text-accent-foreground' : 'hover:bg-muted'}`}
                    >
                      {s.startTime}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h3 className="font-semibold mb-4">Appointment Type</h3>
            <RadioGroup value={type} onValueChange={v => setType(v as 'online' | 'in-person')} className="grid gap-3 sm:grid-cols-2">
              <Label className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${type === 'in-person' ? 'border-primary bg-accent' : 'hover:bg-muted'}`}>
                <RadioGroupItem value="in-person" />
                <MapPin className="h-4 w-4" />
                <span>In-Person Visit</span>
              </Label>
              <Label className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${type === 'online' ? 'border-primary bg-accent' : 'hover:bg-muted'}`}>
                <RadioGroupItem value="online" />
                <Video className="h-4 w-4" />
                <span>Online Consultation</span>
              </Label>
            </RadioGroup>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="font-semibold mb-4">Confirm Booking</h3>
            <div className="space-y-3 rounded-xl bg-muted/50 p-4">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Doctor</span><span className="font-medium">{selectedDoctor?.name}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Specialization</span><span>{selectedDoctor?.specialization}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Date</span><span>{selectedSlot?.date}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Time</span><span>{selectedSlot?.startTime}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Type</span><span className="capitalize">{type}</span></div>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-between">
        <Button variant="outline" className="rounded-xl gap-2" onClick={() => setStep(s => s - 1)} disabled={step === 0}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {step < 4 ? (
          <Button className="rounded-xl gap-2" onClick={() => setStep(s => s + 1)} disabled={!canNext()}>
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button className="rounded-xl gap-2" onClick={handleBook} disabled={loading}>
            {loading ? 'Booking...' : <><Check className="h-4 w-4" /> Confirm Booking</>}
          </Button>
        )}
      </div>
    </div>
  );
}
