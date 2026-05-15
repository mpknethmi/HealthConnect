import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { FileText, Pill, FlaskConical, ClipboardCheck } from 'lucide-react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { EHRRecord } from '@/types';

export default function DoctorPatientEHR() {
  const { id } = useParams();
  const [patientName, setPatientName] = useState('Patient');
  const [records, setRecords] = useState<EHRRecord[]>([]);

  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(db, 'users', id), (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data() as Record<string, unknown>;
      setPatientName(String(data.name ?? 'Patient'));
    });
    return () => unsub();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const q = query(collection(db, 'ehrRecords'), where('patientId', '==', id));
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
        } satisfies EHRRecord;
      }).sort((a, b) => b.date.localeCompare(a.date));
      setRecords(rows);
    });
    return () => unsub();
  }, [id]);

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title={`${patientName}'s Records`} description="View patient health history" />

      {records.length === 0 ? (
        <EmptyState title="No records found" icon={FileText} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {records.map(r => (
            <div key={r.id} className="rounded-2xl border bg-card p-4 hover-lift">
              <div className="flex items-center gap-3 mb-2">
                <div className="rounded-lg bg-primary/10 p-2">
                  {r.type === 'prescription' ? <Pill className="h-4 w-4 text-primary" /> :
                   r.type === 'lab-report' ? <FlaskConical className="h-4 w-4 text-primary" /> :
                   <ClipboardCheck className="h-4 w-4 text-primary" />}
                </div>
                <div>
                  <p className="font-medium text-sm capitalize">{r.type.replace('-', ' ')}</p>
                  <p className="text-xs text-muted-foreground">{r.date}</p>
                </div>
              </div>
              {r.diagnosis && <p className="text-sm text-muted-foreground">{r.diagnosis}</p>}
              {r.notes && <p className="text-xs text-muted-foreground mt-1">{r.notes}</p>}
              {r.documentUrl ? (
                <a
                  href={r.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs text-primary underline"
                >
                  Open document{r.documentName ? `: ${r.documentName}` : ''}
                </a>
              ) : null}

              {r.prescriptions && (
                <div className="mt-3 space-y-1">
                  {r.prescriptions.map((p, i) => (
                    <p key={i} className="text-xs text-muted-foreground">• {p.medication} {p.dosage}</p>
                  ))}
                </div>
              )}

              {r.labResults && (
                <div className="mt-3 space-y-1">
                  {r.labResults.map((l, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{l.testName}</span>
                      <span className={l.status === 'normal' ? 'text-success' : 'text-warning'}>{l.result}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
