import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

/** Fleet vehicle — separate from emergency request lifecycle. */
export type AmbulanceOperationalStatus = 'available' | 'on_job' | 'off_duty' | 'maintenance';

export interface AmbulanceRecord {
  id: string;
  branchId: string;
  branchName: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  /** Optional identifier for future crew login (Firestore users). */
  crewEmail: string;
  operationalStatus: AmbulanceOperationalStatus;
  currentEmergencyId?: string;
  liveLatitude?: number;
  liveLongitude?: number;
  liveHeading?: number | null;
  liveSpeed?: number | null;
  liveAt?: string;
  createdAt: string;
  updatedAt: string;
}

const toIso = (value: unknown) => {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return new Date().toISOString();
};

const normalizeOperationalStatus = (value: unknown): AmbulanceOperationalStatus => {
  const s = String(value ?? 'available').toLowerCase();
  if (s === 'on_job' || s === 'off_duty' || s === 'maintenance') return s;
  return 'available';
};

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
};

function mapDoc(id: string, data: Record<string, unknown>): AmbulanceRecord {
  return {
    id,
    branchId: String(data.branchId ?? ''),
    branchName: String(data.branchName ?? ''),
    vehicleNumber: String(data.vehicleNumber ?? ''),
    driverName: String(data.driverName ?? ''),
    driverPhone: String(data.driverPhone ?? ''),
    crewEmail: String(data.crewEmail ?? ''),
    operationalStatus: normalizeOperationalStatus(data.operationalStatus),
    currentEmergencyId: typeof data.currentEmergencyId === 'string' ? data.currentEmergencyId : undefined,
    liveLatitude: toNumber(data.liveLatitude),
    liveLongitude: toNumber(data.liveLongitude),
    liveHeading: toNumber(data.liveHeading) ?? null,
    liveSpeed: toNumber(data.liveSpeed) ?? null,
    liveAt: data.liveAt ? toIso(data.liveAt) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function listenAmbulances(
  onData: (rows: AmbulanceRecord[]) => void,
  onError?: (e: unknown) => void,
  branchId?: string | null,
) {
  return onSnapshot(
    collection(db, 'ambulances'),
    (snap) => {
      let rows = snap.docs.map((d) => mapDoc(d.id, d.data() as Record<string, unknown>));
      if (branchId && branchId !== 'all') {
        rows = rows.filter((r) => r.branchId === branchId);
      }
      rows.sort((a, b) => a.vehicleNumber.localeCompare(b.vehicleNumber, undefined, { numeric: true }));
      onData(rows);
    },
    (e) => onError?.(e),
  );
}

export interface CreateAmbulanceInput {
  branchId: string;
  branchName: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  crewEmail?: string;
  operationalStatus?: AmbulanceOperationalStatus;
}

export async function createAmbulance(input: CreateAmbulanceInput) {
  const created = await addDoc(collection(db, 'ambulances'), {
    branchId: input.branchId,
    branchName: input.branchName.trim(),
    vehicleNumber: input.vehicleNumber.trim(),
    driverName: input.driverName.trim(),
    driverPhone: input.driverPhone.trim(),
    crewEmail: (input.crewEmail ?? '').trim(),
    operationalStatus: input.operationalStatus ?? 'available',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return created.id;
}

export async function updateAmbulance(
  id: string,
  patch: Partial<
    Pick<
      AmbulanceRecord,
      'branchId' | 'branchName' | 'vehicleNumber' | 'driverName' | 'driverPhone' | 'crewEmail' | 'operationalStatus'
    >
  >,
) {
  await updateDoc(doc(db, 'ambulances', id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteAmbulance(id: string) {
  await deleteDoc(doc(db, 'ambulances', id));
}

export async function updateAmbulanceLiveLocation(
  ambulanceId: string,
  coords: { latitude: number; longitude: number; heading?: number | null; speed?: number | null },
) {
  await updateDoc(doc(db, 'ambulances', ambulanceId), {
    liveLatitude: Number(coords.latitude.toFixed(6)),
    liveLongitude: Number(coords.longitude.toFixed(6)),
    liveHeading: typeof coords.heading === 'number' ? coords.heading : null,
    liveSpeed: typeof coords.speed === 'number' ? coords.speed : null,
    liveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
