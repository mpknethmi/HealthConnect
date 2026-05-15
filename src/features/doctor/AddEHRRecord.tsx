import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { addDoc, collection, limit, query, serverTimestamp, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, fileStorage } from '@/lib/firebase';

type DoctorProfile = { id: string; name: string };

export default function AddEHRRecord() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [patientName, setPatientName] = useState<string>('Patient');
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [type, setType] = useState('visit-summary');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void (async () => {
      try {
        const patientSnap = await getDoc(doc(db, 'users', id));
        if (!cancelled && patientSnap.exists()) {
          const data = patientSnap.data() as Record<string, unknown>;
          setPatientName(String(data.name ?? 'Patient'));
        }
      } catch {
        if (!cancelled) setPatientName('Patient');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void (async () => {
      try {
        const byUser = await getDocs(query(collection(db, 'doctors'), where('userId', '==', user.id), limit(1)));
        const snap = byUser.empty
          ? await getDocs(query(collection(db, 'doctors'), where('email', '==', user.email), limit(1)))
          : byUser;
        if (cancelled || snap.empty) {
          if (!cancelled) setDoctorProfile(null);
          return;
        }
        const d = snap.docs[0];
        const data = d.data() as Record<string, unknown>;
        setDoctorProfile({ id: d.id, name: String(data.name ?? user.name ?? 'Doctor') });
      } catch {
        if (!cancelled) setDoctorProfile(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !user) {
      toast({ title: 'Missing doctor or patient context', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      let documentUrl = '';
      let documentName = '';
      let documentPath = '';

      if (selectedFile) {
        const safeName = selectedFile.name.replace(/[^\w.\-]/g, '_');
        documentPath = `ehr/${id}/${Date.now()}_${safeName}`;
        const storageRef = ref(fileStorage, documentPath);
        await uploadBytes(storageRef, selectedFile);
        documentUrl = await getDownloadURL(storageRef);
        documentName = selectedFile.name;
      }

      await addDoc(collection(db, 'ehrRecords'), {
        patientId: id,
        doctorId: doctorProfile?.id || user.id,
        doctorName: doctorProfile?.name || user.name || 'Doctor',
        date: new Date().toISOString().split('T')[0],
        type,
        diagnosis: diagnosis.trim(),
        notes: notes.trim(),
        ...(documentUrl ? { documentUrl, documentName, documentPath } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      toast({ title: 'Record added successfully' });
      navigate(`/doctor/patients/${id}/ehr`);
    } catch {
      toast({ title: 'Failed to save EHR record', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in-up">
      <PageHeader title="Add EHR Record" description={`New record for ${patientName}`} />

      <div className="rounded-2xl border bg-card p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Record Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="visit-summary">Visit Summary</SelectItem>
                <SelectItem value="prescription">Prescription</SelectItem>
                <SelectItem value="lab-report">Lab Report</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Diagnosis</Label>
            <Input value={diagnosis} onChange={e => setDiagnosis(e.target.value)} className="rounded-xl" placeholder="Enter diagnosis" required />
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} className="rounded-xl min-h-[120px]" placeholder="Clinical notes, observations..." />
          </div>
          <div className="space-y-2">
            <Label>Upload Document</Label>
            <Input
              type="file"
              className="rounded-xl"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            />
            <p className="text-xs text-muted-foreground">
              Upload to storage and save the document URL in database.
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" className="rounded-xl" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Record
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
