import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

export type EmergencyStatus = 'pending' | 'dispatched' | 'arriving' | 'completed' | 'cancelled';
export type EmergencyType =
  | 'Accident'
  | 'Heart Attack'
  | 'Breathing Difficulty'
  | 'Pregnancy Emergency'
  | 'Injury'
  | 'Other';

export type AssignedUnit = {
  ambulanceId: string;
  vehicleNumber: string;
  driverName: string;
  branchId: string;
  branchName: string;
};

export interface EmergencyRequest {
  id: string;
  patientId: string;
  patientName: string;
  phoneNumber: string;
  patientCount: number;
  emergencyType: EmergencyType;
  description: string;
  locationHint?: string;
  district?: string;
  latitude: number;
  longitude: number;
  status: EmergencyStatus;
  createdAt: string;
  updatedAt: string;
  suggestedBranchId?: string;
  suggestedBranchName?: string;
  suggestedDistanceKm?: number;
  assignedBranchId?: string;
  assignedBranchName?: string;
  assignedUnits: AssignedUnit[];
  crewInstruction?: string;
  crewInstructionAt?: string;
  backupRequestedCount?: number;
  backupRequestedReason?: string;
  backupRequestedByAmbulanceId?: string;
  backupRequestedAt?: string;
  ambulanceUpdate?: string;
  ambulanceUpdateAt?: string;
}

export interface CreateEmergencyRequestInput {
  patientId: string;
  patientName: string;
  phoneNumber: string;
  patientCount: number;
  emergencyType: EmergencyType;
  description?: string;
  locationHint?: string;
  district?: string;
  latitude: number;
  longitude: number;
}

const toIso = (value: unknown) => {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return new Date().toISOString();
};

const normalizeStatus = (value: unknown): EmergencyStatus => {
  const status = String(value ?? 'pending').toLowerCase();
  if (status === 'pending' || status === 'dispatched' || status === 'arriving' || status === 'completed' || status === 'cancelled') {
    return status;
  }
  return 'pending';
};

const normalizeType = (value: unknown): EmergencyType => {
  const type = String(value ?? 'Other');
  const allowed: EmergencyType[] = ['Accident', 'Heart Attack', 'Breathing Difficulty', 'Pregnancy Emergency', 'Injury', 'Other'];
  return allowed.includes(type as EmergencyType) ? (type as EmergencyType) : 'Other';
};

const normalizeAssignedUnits = (value: unknown): AssignedUnit[] => {
  if (!Array.isArray(value)) return [];
  const out: AssignedUnit[] = [];
  for (const row of value) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    out.push({
      ambulanceId: String(r.ambulanceId ?? ''),
      vehicleNumber: String(r.vehicleNumber ?? ''),
      driverName: String(r.driverName ?? ''),
      branchId: String(r.branchId ?? ''),
      branchName: String(r.branchName ?? ''),
    });
  }
  return out.filter((u) => u.ambulanceId);
};

export async function createEmergencyRequest(input: CreateEmergencyRequestInput) {
  await addDoc(collection(db, 'emergencyRequests'), {
    patientId: input.patientId,
    patientName: input.patientName,
    phoneNumber: input.phoneNumber,
    patientCount: input.patientCount,
    emergencyType: input.emergencyType,
    description: input.description ?? '',
    locationHint: input.locationHint ?? '',
    district: input.district ?? '',
    latitude: input.latitude,
    longitude: input.longitude,
    status: 'pending',
    assignedUnits: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function listenEmergencyRequests(onData: (requests: EmergencyRequest[]) => void, onError?: (error: unknown) => void) {
  const emergencyRef = collection(db, 'emergencyRequests');
  return onSnapshot(emergencyRef, (snapshot) => {
    const requests = snapshot.docs.map((docItem) => {
      const data = docItem.data() as Record<string, unknown>;
      const suggestedDistance = data.suggestedDistanceKm;
      return {
        id: docItem.id,
        patientId: String(data.patientId ?? ''),
        patientName: String(data.patientName ?? 'Unknown'),
        phoneNumber: String(data.phoneNumber ?? ''),
        patientCount: Number(data.patientCount ?? 0),
        emergencyType: normalizeType(data.emergencyType),
        description: String(data.description ?? ''),
        locationHint: typeof data.locationHint === 'string' ? data.locationHint : '',
        district: typeof data.district === 'string' ? data.district : '',
        latitude: Number(data.latitude ?? 0),
        longitude: Number(data.longitude ?? 0),
        status: normalizeStatus(data.status),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
        suggestedBranchId: typeof data.suggestedBranchId === 'string' ? data.suggestedBranchId : undefined,
        suggestedBranchName: typeof data.suggestedBranchName === 'string' ? data.suggestedBranchName : undefined,
        suggestedDistanceKm: typeof suggestedDistance === 'number' ? suggestedDistance : undefined,
        assignedBranchId: typeof data.assignedBranchId === 'string' ? data.assignedBranchId : undefined,
        assignedBranchName: typeof data.assignedBranchName === 'string' ? data.assignedBranchName : undefined,
        assignedUnits: normalizeAssignedUnits(data.assignedUnits),
        crewInstruction: typeof data.crewInstruction === 'string' ? data.crewInstruction : undefined,
        crewInstructionAt: data.crewInstructionAt != null ? toIso(data.crewInstructionAt) : undefined,
        backupRequestedCount: typeof data.backupRequestedCount === 'number' ? data.backupRequestedCount : undefined,
        backupRequestedReason: typeof data.backupRequestedReason === 'string' ? data.backupRequestedReason : undefined,
        backupRequestedByAmbulanceId: typeof data.backupRequestedByAmbulanceId === 'string' ? data.backupRequestedByAmbulanceId : undefined,
        backupRequestedAt: data.backupRequestedAt != null ? toIso(data.backupRequestedAt) : undefined,
        ambulanceUpdate: typeof data.ambulanceUpdate === 'string' ? data.ambulanceUpdate : undefined,
        ambulanceUpdateAt: data.ambulanceUpdateAt != null ? toIso(data.ambulanceUpdateAt) : undefined,
      } satisfies EmergencyRequest;
    });
    onData(requests);
  }, (error) => {
    onError?.(error);
  });
}

export async function updateEmergencyStatus(requestId: string, status: EmergencyStatus) {
  await updateDoc(doc(db, 'emergencyRequests', requestId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

/** Haversine distance in km between two WGS84 points. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export type BranchDispatchInfo = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
};

export async function fetchBranchesForDispatch(): Promise<BranchDispatchInfo[]> {
  const snap = await getDocs(collection(db, 'branches'));
  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      const lat = Number(data.latitude ?? 0);
      const lon = Number(data.longitude ?? 0);
      return {
        id: d.id,
        name: String(data.name ?? 'Branch'),
        latitude: lat,
        longitude: lon,
      };
    })
    .filter((b) => Number.isFinite(b.latitude) && Number.isFinite(b.longitude) && (b.latitude !== 0 || b.longitude !== 0));
}

export function suggestNearestBranch(
  latitude: number,
  longitude: number,
  branches: BranchDispatchInfo[],
): { branch: BranchDispatchInfo; distanceKm: number } | null {
  if (!branches.length || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  let best: { branch: BranchDispatchInfo; distanceKm: number } | null = null;
  for (const branch of branches) {
    const d = haversineKm(latitude, longitude, branch.latitude, branch.longitude);
    if (!best || d < best.distanceKm) best = { branch, distanceKm: d };
  }
  return best;
}

export interface AssignDispatchInput {
  branchId: string;
  branchName: string;
  ambulanceIds: string[];
  suggestedBranchId?: string;
  suggestedBranchName?: string;
  suggestedDistanceKm?: number;
}

/**
 * Assign ambulances to a request.
 * - pending: initial dispatch (status becomes dispatched)
 * - dispatched/arriving: add backup units (status unchanged)
 */
export async function assignEmergencyDispatch(requestId: string, input: AssignDispatchInput) {
  const { branchId, branchName, ambulanceIds } = input;
  const uniqueIds = [...new Set(ambulanceIds)];
  if (!uniqueIds.length) {
    throw new Error('Select at least one ambulance.');
  }
  if (uniqueIds.length !== ambulanceIds.length) {
    throw new Error('Duplicate ambulance selection.');
  }

  const emergencyRef = doc(db, 'emergencyRequests', requestId);
  const resourceRef = doc(db, 'hospitalResources', `branch_${branchId}`);

  await runTransaction(db, async (transaction) => {
    const emSnap = await transaction.get(emergencyRef);
    if (!emSnap.exists()) throw new Error('Emergency request not found.');
    const em = emSnap.data() as Record<string, unknown>;
    const currentStatus = normalizeStatus(em.status);
    if (currentStatus === 'completed' || currentStatus === 'cancelled') {
      throw new Error('Request is already closed.');
    }
    const existingAssigned = normalizeAssignedUnits(em.assignedUnits);

    const resourceSnap = await transaction.get(resourceRef);
    if (!resourceSnap.exists()) {
      throw new Error(`No hospitalResources document for branch_${branchId}. Create branch resources in admin first.`);
    }
    const res = resourceSnap.data() as Record<string, unknown>;
    const available = Number(res.ambulancesAvailable ?? 0);
    if (available < uniqueIds.length) {
      throw new Error(`Not enough ambulances available at this branch (${available} free, ${uniqueIds.length} needed).`);
    }

    const ambSnaps = await Promise.all(uniqueIds.map((id) => transaction.get(doc(db, 'ambulances', id))));
    const assignedUnits: AssignedUnit[] = [];
    for (let i = 0; i < ambSnaps.length; i++) {
      const s = ambSnaps[i];
      const aid = uniqueIds[i];
      if (!s.exists()) throw new Error(`Ambulance ${aid} not found.`);
      const a = s.data() as Record<string, unknown>;
      if (String(a.branchId ?? '') !== branchId) {
        throw new Error(`Ambulance ${String(a.vehicleNumber ?? aid)} belongs to another branch.`);
      }
      const op = String(a.operationalStatus ?? 'available');
      if (op !== 'available') {
        throw new Error(`Ambulance ${String(a.vehicleNumber ?? aid)} is not available (${op}).`);
      }
      if (existingAssigned.some((u) => u.ambulanceId === aid)) {
        throw new Error(`Ambulance ${String(a.vehicleNumber ?? aid)} is already assigned to this request.`);
      }
      assignedUnits.push({
        ambulanceId: aid,
        vehicleNumber: String(a.vehicleNumber ?? ''),
        driverName: String(a.driverName ?? ''),
        branchId,
        branchName,
      });
    }

    transaction.update(resourceRef, {
      ambulancesAvailable: increment(-uniqueIds.length),
      updatedAt: serverTimestamp(),
    });

    for (const aid of uniqueIds) {
      transaction.update(doc(db, 'ambulances', aid), {
        operationalStatus: 'on_job',
        currentEmergencyId: requestId,
        updatedAt: serverTimestamp(),
      });
    }

    transaction.update(emergencyRef, {
      ...(currentStatus === 'pending' ? { status: 'dispatched' } : {}),
      assignedBranchId: branchId,
      assignedBranchName: branchName,
      assignedUnits: [...existingAssigned, ...assignedUnits],
      suggestedBranchId: input.suggestedBranchId ?? branchId,
      suggestedBranchName: input.suggestedBranchName ?? branchName,
      ...(input.suggestedDistanceKm != null ? { suggestedDistanceKm: input.suggestedDistanceKm } : {}),
      backupRequestedCount: deleteField(),
      backupRequestedReason: deleteField(),
      backupRequestedByAmbulanceId: deleteField(),
      backupRequestedAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
  });
}

/**
 * Release fleet capacity and ambulance rows when closing a request that had assignments.
 */
export async function finalizeEmergencyRequest(requestId: string, status: 'completed' | 'cancelled') {
  const emergencyRef = doc(db, 'emergencyRequests', requestId);

  await runTransaction(db, async (transaction) => {
    const emSnap = await transaction.get(emergencyRef);
    if (!emSnap.exists()) throw new Error('Emergency request not found.');
    const em = emSnap.data() as Record<string, unknown>;
    const current = normalizeStatus(em.status);
    if (current === 'completed' || current === 'cancelled') {
      return;
    }

    const units = normalizeAssignedUnits(em.assignedUnits);
    const branchId = typeof em.assignedBranchId === 'string' ? em.assignedBranchId : units[0]?.branchId;

    if (units.length && branchId) {
      const resourceRef = doc(db, 'hospitalResources', `branch_${branchId}`);
      const resourceSnap = await transaction.get(resourceRef);
      if (resourceSnap.exists()) {
        transaction.update(resourceRef, {
          ambulancesAvailable: increment(units.length),
          updatedAt: serverTimestamp(),
        });
      }
      for (const u of units) {
        transaction.update(doc(db, 'ambulances', u.ambulanceId), {
          operationalStatus: 'available',
          currentEmergencyId: deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    transaction.update(emergencyRef, {
      status,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function sendCrewInstruction(requestId: string, message: string) {
  const text = message.trim();
  if (!text) return;
  await updateDoc(doc(db, 'emergencyRequests', requestId), {
    crewInstruction: text,
    crewInstructionAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function sendAmbulanceUpdate(requestId: string, message: string) {
  const text = message.trim();
  if (!text) return;
  await updateDoc(doc(db, 'emergencyRequests', requestId), {
    ambulanceUpdate: text,
    ambulanceUpdateAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function requestAdditionalAmbulances(
  requestId: string,
  input: { ambulanceId: string; count: number; reason: string },
) {
  const count = Math.max(1, Math.min(20, Math.floor(input.count)));
  const reason = input.reason.trim();
  if (!reason) throw new Error('Reason is required.');
  await updateDoc(doc(db, 'emergencyRequests', requestId), {
    backupRequestedCount: count,
    backupRequestedReason: reason,
    backupRequestedByAmbulanceId: input.ambulanceId,
    backupRequestedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/** Read latest emergency doc (e.g. before opening assign UI). */
export async function getEmergencyRequestById(id: string): Promise<EmergencyRequest | null> {
  const s = await getDoc(doc(db, 'emergencyRequests', id));
  if (!s.exists()) return null;
  const data = s.data() as Record<string, unknown>;
  const suggestedDistance = data.suggestedDistanceKm;
  return {
    id: s.id,
    patientId: String(data.patientId ?? ''),
    patientName: String(data.patientName ?? 'Unknown'),
    phoneNumber: String(data.phoneNumber ?? ''),
    patientCount: Number(data.patientCount ?? 0),
    emergencyType: normalizeType(data.emergencyType),
    description: String(data.description ?? ''),
    locationHint: typeof data.locationHint === 'string' ? data.locationHint : '',
    district: typeof data.district === 'string' ? data.district : '',
    latitude: Number(data.latitude ?? 0),
    longitude: Number(data.longitude ?? 0),
    status: normalizeStatus(data.status),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    suggestedBranchId: typeof data.suggestedBranchId === 'string' ? data.suggestedBranchId : undefined,
    suggestedBranchName: typeof data.suggestedBranchName === 'string' ? data.suggestedBranchName : undefined,
    suggestedDistanceKm: typeof suggestedDistance === 'number' ? suggestedDistance : undefined,
    assignedBranchId: typeof data.assignedBranchId === 'string' ? data.assignedBranchId : undefined,
    assignedBranchName: typeof data.assignedBranchName === 'string' ? data.assignedBranchName : undefined,
    assignedUnits: normalizeAssignedUnits(data.assignedUnits),
    crewInstruction: typeof data.crewInstruction === 'string' ? data.crewInstruction : undefined,
    crewInstructionAt: data.crewInstructionAt != null ? toIso(data.crewInstructionAt) : undefined,
    backupRequestedCount: typeof data.backupRequestedCount === 'number' ? data.backupRequestedCount : undefined,
    backupRequestedReason: typeof data.backupRequestedReason === 'string' ? data.backupRequestedReason : undefined,
    backupRequestedByAmbulanceId: typeof data.backupRequestedByAmbulanceId === 'string' ? data.backupRequestedByAmbulanceId : undefined,
    backupRequestedAt: data.backupRequestedAt != null ? toIso(data.backupRequestedAt) : undefined,
    ambulanceUpdate: typeof data.ambulanceUpdate === 'string' ? data.ambulanceUpdate : undefined,
    ambulanceUpdateAt: data.ambulanceUpdateAt != null ? toIso(data.ambulanceUpdateAt) : undefined,
  };
}
