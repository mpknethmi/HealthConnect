import { useEffect, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FileText, Pill, FlaskConical, ClipboardCheck, Heart, Thermometer, Droplets, Weight, Wind } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { EHRRecord } from '@/types';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function PatientEHR() {
  const { user } = useAuth();
  const [records, setRecords] = useState<EHRRecord[]>([]);
  const [selected, setSelected] = useState<EHRRecord | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    const q = query(collection(db, 'ehrRecords'), where('patientId', '==', user.id));
    const unsub = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          patientId: String(data.patientId ?? ''),
          doctorId: String(data.doctorId ?? ''),
          doctorName: String(data.doctorName ?? 'Doctor'),
          date: String(data.date ?? ''),
          type: (String(data.type ?? 'visit-summary') as EHRRecord['type']),
          diagnosis: typeof data.diagnosis === 'string' ? data.diagnosis : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          documentUrl: typeof data.documentUrl === 'string' ? data.documentUrl : undefined,
          documentName: typeof data.documentName === 'string' ? data.documentName : undefined,
          documentPath: typeof data.documentPath === 'string' ? data.documentPath : undefined,
          prescriptions: Array.isArray(data.prescriptions) ? data.prescriptions as EHRRecord['prescriptions'] : undefined,
          labResults: Array.isArray(data.labResults) ? data.labResults as EHRRecord['labResults'] : undefined,
          vitals: (typeof data.vitals === 'object' && data.vitals !== null) ? data.vitals as EHRRecord['vitals'] : undefined,
        } satisfies EHRRecord;
      }).sort((a, b) => b.date.localeCompare(a.date));
      setRecords(rows);
    });
    return () => unsub();
  }, [user?.id]);

  const prescriptions = records.filter(r => r.type === 'prescription');
  const labs = records.filter(r => r.type === 'lab-report');
  const visits = records.filter(r => r.type === 'visit-summary');

  const RecordCard = ({ record }: { record: EHRRecord }) => (
    <button
      onClick={() => setSelected(record)}
      className="w-full text-left rounded-2xl border bg-card p-4 hover-lift transition-all"
    >
      <div className="flex items-center gap-3 mb-2">
        <div className="rounded-lg bg-primary/10 p-2">
          {record.type === 'prescription' ? <Pill className="h-4 w-4 text-primary" /> :
           record.type === 'lab-report' ? <FlaskConical className="h-4 w-4 text-primary" /> :
           <ClipboardCheck className="h-4 w-4 text-primary" />}
        </div>
        <div>
          <p className="font-medium text-sm capitalize">{record.type.replace('-', ' ')}</p>
          <p className="text-xs text-muted-foreground">{record.doctorName} • {record.date}</p>
        </div>
      </div>
      {record.diagnosis && <p className="text-sm text-muted-foreground">{record.diagnosis}</p>}
    </button>
  );

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Health Records" description="View your complete medical history" />

      <Tabs defaultValue="summary">
        <TabsList className="rounded-xl">
          <TabsTrigger value="summary" className="rounded-lg">Summary</TabsTrigger>
          <TabsTrigger value="prescriptions" className="rounded-lg">Prescriptions</TabsTrigger>
          <TabsTrigger value="labs" className="rounded-lg">Lab Reports</TabsTrigger>
          <TabsTrigger value="visits" className="rounded-lg">Visits</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4">
          {records.length === 0 ? (
            <EmptyState title="No records yet" icon={FileText} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">{records.map(r => <RecordCard key={r.id} record={r} />)}</div>
          )}
        </TabsContent>
        <TabsContent value="prescriptions" className="mt-4">
          {prescriptions.length === 0 ? <EmptyState title="No prescriptions" icon={Pill} /> :
            <div className="grid gap-4 sm:grid-cols-2">{prescriptions.map(r => <RecordCard key={r.id} record={r} />)}</div>}
        </TabsContent>
        <TabsContent value="labs" className="mt-4">
          {labs.length === 0 ? <EmptyState title="No lab reports" icon={FlaskConical} /> :
            <div className="grid gap-4 sm:grid-cols-2">{labs.map(r => <RecordCard key={r.id} record={r} />)}</div>}
        </TabsContent>
        <TabsContent value="visits" className="mt-4">
          {visits.length === 0 ? <EmptyState title="No visit records" icon={ClipboardCheck} /> :
            <div className="grid gap-4 sm:grid-cols-2">{visits.map(r => <RecordCard key={r.id} record={r} />)}</div>}
        </TabsContent>
      </Tabs>

      <Sheet open={!!selected} onOpenChange={() => setSelected(null)}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="capitalize">{selected?.type.replace('-', ' ')}</SheetTitle>
          </SheetHeader>
          {selected && (
            <div className="mt-4 space-y-4">
              <div className="text-sm space-y-2">
                <p><span className="text-muted-foreground">Doctor:</span> {selected.doctorName}</p>
                <p><span className="text-muted-foreground">Date:</span> {selected.date}</p>
                {selected.diagnosis && <p><span className="text-muted-foreground">Diagnosis:</span> {selected.diagnosis}</p>}
                {selected.notes && <p><span className="text-muted-foreground">Notes:</span> {selected.notes}</p>}
                {selected.documentUrl && (
                  <p>
                    <span className="text-muted-foreground">Document:</span>{' '}
                    <a href={selected.documentUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                      {selected.documentName || 'Open document'}
                    </a>
                  </p>
                )}
              </div>

              {selected.vitals && (
                <div>
                  <h4 className="font-semibold text-sm mb-2">Vitals</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-muted p-3 text-center"><Heart className="h-4 w-4 mx-auto text-destructive mb-1" /><p className="text-xs text-muted-foreground">BP</p><p className="text-sm font-medium">{selected.vitals.bloodPressure}</p></div>
                    <div className="rounded-xl bg-muted p-3 text-center"><Droplets className="h-4 w-4 mx-auto text-info mb-1" /><p className="text-xs text-muted-foreground">Heart Rate</p><p className="text-sm font-medium">{selected.vitals.heartRate} bpm</p></div>
                    <div className="rounded-xl bg-muted p-3 text-center"><Thermometer className="h-4 w-4 mx-auto text-warning mb-1" /><p className="text-xs text-muted-foreground">Temp</p><p className="text-sm font-medium">{selected.vitals.temperature}°F</p></div>
                    <div className="rounded-xl bg-muted p-3 text-center"><Wind className="h-4 w-4 mx-auto text-success mb-1" /><p className="text-xs text-muted-foreground">SpO2</p><p className="text-sm font-medium">{selected.vitals.oxygenSaturation}%</p></div>
                  </div>
                </div>
              )}

              {selected.prescriptions && (
                <div>
                  <h4 className="font-semibold text-sm mb-2">Prescriptions</h4>
                  <div className="space-y-2">
                    {selected.prescriptions.map((p, i) => (
                      <div key={i} className="rounded-xl border p-3">
                        <p className="font-medium text-sm">{p.medication}</p>
                        <p className="text-xs text-muted-foreground">{p.dosage} • {p.frequency} • {p.duration}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selected.labResults && (
                <div>
                  <h4 className="font-semibold text-sm mb-2">Lab Results</h4>
                  <div className="space-y-2">
                    {selected.labResults.map((l, i) => (
                      <div key={i} className="flex items-center justify-between rounded-xl border p-3">
                        <div>
                          <p className="text-sm font-medium">{l.testName}</p>
                          <p className="text-xs text-muted-foreground">Normal: {l.normalRange}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{l.result}</p>
                          <span className={`text-xs font-medium ${l.status === 'normal' ? 'text-success' : l.status === 'critical' ? 'text-destructive' : 'text-warning'}`}>
                            {l.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
