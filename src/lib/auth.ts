import type { User, UserRole } from '@/types';
import { storage } from '@/lib/storage';
import { getUsers } from '@/data/mock-data';
import { db } from '@/lib/firebase';
import { addDoc, collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';

const AUTH_KEY = 'hcs_current_user';

export type LoginError = 'user_not_found' | 'wrong_password' | 'inactive_user';
export interface LoginResult {
  user: User | null;
  error?: LoginError;
}

export type RegisterProfileInput = {
  phone?: string;
  address?: string;
  dateOfBirth?: string;
};

export type UpdateProfileInput = {
  name: string;
  phone: string;
  address: string;
  dateOfBirth: string;
};

export async function login(email: string, password: string): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const usersRef = collection(db, 'users');
    const lowerEmailSnapshot = await getDocs(query(usersRef, where('emailLower', '==', normalizedEmail), limit(1)));
    const fallbackSnapshot = lowerEmailSnapshot.empty
      ? await getDocs(query(usersRef, where('email', '==', email.trim()), limit(1)))
      : lowerEmailSnapshot;

    if (fallbackSnapshot.empty) {
      const doctorsRef = collection(db, 'doctors');
      const doctorSnapshot = await getDocs(query(doctorsRef, where('email', '==', email.trim()), limit(1)));
      if (doctorSnapshot.empty) {
        return { user: null, error: 'user_not_found' };
      }

      const doctorDoc = doctorSnapshot.docs[0];
      const doctorData = doctorDoc.data() as Record<string, unknown>;
      const doctorPassword = String(doctorData.accountPassword ?? '');
      if (!doctorPassword || doctorPassword !== password) {
        return { user: null, error: 'wrong_password' };
      }

      const doctorStatus = String(doctorData.status ?? 'active').toLowerCase();
      if (doctorStatus === 'inactive') {
        storage.remove(AUTH_KEY);
        return { user: null, error: 'inactive_user' };
      }

      const linkedUserByDoctor = await getDocs(query(usersRef, where('doctorId', '==', doctorDoc.id), limit(1)));
      const linkedUserByEmail = linkedUserByDoctor.empty
        ? await getDocs(query(usersRef, where('emailLower', '==', normalizedEmail), limit(1)))
        : linkedUserByDoctor;

      let appUserId = '';
      let appUserName = '';
      let appUserEmail = '';
      let appUserRole: UserRole = 'doctor';
      let appUserPhone: string | undefined;
      let appUserCreatedAt = '';
      let appUserBranchId: string | undefined;
      let appUserBranchName: string | undefined;

      if (linkedUserByEmail.empty) {
        const createdUser = await addDoc(usersRef, {
          name: String(doctorData.name ?? nameFromEmail(email)),
          email: String(doctorData.email ?? email.trim()),
          emailLower: normalizedEmail,
          role: 'doctor',
          status: doctorStatus === 'inactive' ? 'inactive' : 'active',
          phone: typeof doctorData.phone === 'string' ? doctorData.phone : '',
          doctorId: doctorDoc.id,
          branchId: typeof doctorData.branchId === 'string' ? doctorData.branchId : '',
          branchName: typeof doctorData.branchName === 'string' ? doctorData.branchName : '',
          accountPassword: doctorPassword,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        appUserId = createdUser.id;
        appUserName = String(doctorData.name ?? nameFromEmail(email));
        appUserEmail = String(doctorData.email ?? email.trim());
        appUserRole = 'doctor';
        appUserPhone = typeof doctorData.phone === 'string' ? doctorData.phone : undefined;
        appUserCreatedAt = new Date().toISOString();
        appUserBranchId = typeof doctorData.branchId === 'string' ? doctorData.branchId : undefined;
        appUserBranchName = typeof doctorData.branchName === 'string' ? doctorData.branchName : undefined;
      } else {
        const linkedDoc = linkedUserByEmail.docs[0];
        const linkedData = linkedDoc.data() as Record<string, unknown>;
        await updateDoc(doc(db, 'users', linkedDoc.id), {
          name: String(doctorData.name ?? linkedData.name ?? nameFromEmail(email)),
          email: String(doctorData.email ?? linkedData.email ?? email.trim()),
          emailLower: normalizedEmail,
          role: 'doctor',
          status: doctorStatus === 'inactive' ? 'inactive' : 'active',
          phone: typeof doctorData.phone === 'string' ? doctorData.phone : String(linkedData.phone ?? ''),
          doctorId: doctorDoc.id,
          branchId: typeof doctorData.branchId === 'string' ? doctorData.branchId : String(linkedData.branchId ?? ''),
          branchName: typeof doctorData.branchName === 'string' ? doctorData.branchName : String(linkedData.branchName ?? ''),
          accountPassword: doctorPassword,
          updatedAt: serverTimestamp(),
        });
        appUserId = linkedDoc.id;
        appUserName = String(doctorData.name ?? linkedData.name ?? nameFromEmail(email));
        appUserEmail = String(doctorData.email ?? linkedData.email ?? email.trim());
        appUserRole = mapRole('doctor');
        appUserPhone = typeof doctorData.phone === 'string' ? doctorData.phone : (typeof linkedData.phone === 'string' ? linkedData.phone : undefined);
        appUserCreatedAt = toIso(linkedData.createdAt);
        appUserBranchId = typeof doctorData.branchId === 'string'
          ? doctorData.branchId
          : (typeof linkedData.branchId === 'string' ? linkedData.branchId : undefined);
        appUserBranchName = typeof doctorData.branchName === 'string'
          ? doctorData.branchName
          : (typeof linkedData.branchName === 'string' ? linkedData.branchName : undefined);
      }

      const doctorUser: User = {
        id: appUserId,
        name: appUserName,
        email: appUserEmail,
        role: appUserRole,
        phone: appUserPhone,
        createdAt: appUserCreatedAt || new Date().toISOString(),
        branchId: appUserBranchId,
        branchName: appUserBranchName,
      };
      storage.set(AUTH_KEY, doctorUser);
      return { user: doctorUser };
    }

    const docSnap = fallbackSnapshot.docs[0];
    const data = docSnap.data() as Record<string, unknown>;
    const storedPassword = String(data.accountPassword ?? '');
    if (!storedPassword || storedPassword !== password) {
      return { user: null, error: 'wrong_password' };
    }

    const status = String(data.status ?? 'active').toLowerCase();
    if (status === 'inactive') {
      storage.remove(AUTH_KEY);
      return { user: null, error: 'inactive_user' };
    }

    const user: User = {
      id: docSnap.id,
      name: String(data.name ?? nameFromEmail(email)),
      email: String(data.email ?? email.trim()),
      role: mapRole(data.role),
      branchId: typeof data.branchId === 'string' ? data.branchId : undefined,
      branchName: typeof data.branchName === 'string' ? data.branchName : undefined,
      phone: typeof data.phone === 'string' ? data.phone : undefined,
      address: typeof data.address === 'string' ? data.address : undefined,
      dateOfBirth: typeof data.dateOfBirth === 'string' ? data.dateOfBirth : undefined,
      createdAt: toIso(data.createdAt),
    };
    storage.set(AUTH_KEY, user);
    return { user };
  } catch {
    return { user: null, error: 'user_not_found' };
  }
}

export async function register(
  name: string,
  email: string,
  password: string,
  role: UserRole,
  profile?: RegisterProfileInput,
): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  const usersRef = collection(db, 'users');

  const existing = await getDocs(query(usersRef, where('emailLower', '==', normalizedEmail), limit(1)));
  if (!existing.empty) {
    throw new Error('An account already exists for this email.');
  }

  const createdAt = new Date().toISOString();
  const docRef = await addDoc(usersRef, {
    name: name.trim(),
    email: email.trim(),
    emailLower: normalizedEmail,
    role,
    status: 'active',
    phone: profile?.phone?.trim() ?? '',
    address: profile?.address?.trim() ?? '',
    dateOfBirth: profile?.dateOfBirth?.trim() ?? '',
    accountPassword: password,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  });

  const appUser: User = {
    id: docRef.id,
    name: name.trim(),
    email: email.trim(),
    role,
    phone: profile?.phone?.trim() || undefined,
    address: profile?.address?.trim() || undefined,
    dateOfBirth: profile?.dateOfBirth?.trim() || undefined,
    createdAt,
  };
  storage.set(AUTH_KEY, appUser);
  return appUser;
}

export async function updateProfile(input: UpdateProfileInput): Promise<User> {
  const current = getCurrentUser();
  if (!current) throw new Error('Not authenticated');
  const nextName = input.name.trim();
  const nextPhone = input.phone.trim();
  const nextAddress = input.address.trim();
  const nextDob = input.dateOfBirth.trim();
  await updateDoc(doc(db, 'users', current.id), {
    name: nextName,
    phone: nextPhone,
    address: nextAddress,
    dateOfBirth: nextDob,
    updatedAt: serverTimestamp(),
  });
  const nextUser: User = {
    ...current,
    name: nextName,
    phone: nextPhone || undefined,
    address: nextAddress || undefined,
    dateOfBirth: nextDob || undefined,
  };
  storage.set(AUTH_KEY, nextUser);
  return nextUser;
}

export function loginAsRole(role: UserRole): User {
  const users = getUsers();
  const user = users.find(u => u.role === role)!;
  storage.set(AUTH_KEY, user);
  return user;
}

export function logout(): void {
  storage.remove(AUTH_KEY);
}

export function getCurrentUser(): User | null {
  return storage.get<User | null>(AUTH_KEY, null);
}

export function isAuthenticated(): boolean {
  return getCurrentUser() !== null;
}

function toIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString();
  }
  return new Date().toISOString();
}

function nameFromEmail(email: string): string {
  const value = email.split('@')[0]?.replace(/[._-]+/g, ' ') ?? 'User';
  return value
    .split(' ')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'User';
}

function mapRole(value: unknown): UserRole {
  const role = String(value ?? '').toLowerCase().trim();
  if (role === 'admin' || role === 'doctor' || role === 'inpatient' || role === 'outpatient' || role === 'ambulance' || role === 'branch_admin') {
    return role;
  }
  if (
    role === 'ambulance_staff' ||
    role === 'ambulance-staff' ||
    role === 'ambulance_driver' ||
    role === 'ambulance-driver' ||
    role === 'driver' ||
    role === 'emt' ||
    role === 'paramedic'
  ) {
    return 'ambulance';
  }
  if (role === 'patient') return 'outpatient';
  return 'outpatient';
}
