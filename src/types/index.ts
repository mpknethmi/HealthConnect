export type UserRole = 'inpatient' | 'outpatient' | 'doctor' | 'admin' | 'ambulance' | 'branch_admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId?: string;
  branchName?: string;
  avatar?: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  specialization?: string;
  department?: string;
  licenseNumber?: string;
  createdAt: string;
}

export interface Doctor {
  id: string;
  userId: string;
  name: string;
  email: string;
  specialization: string;
  department: string;
  avatar?: string;
  phone?: string;
  rating: number;
  experience: number;
  availableSlots: TimeSlot[];
}

export interface TimeSlot {
  id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

export type AppointmentStatus = 'pending' | 'upcoming' | 'completed' | 'cancelled' | 'in-progress';
export type AppointmentType = 'online' | 'in-person';

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  specialization: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  type: AppointmentType;
  notes?: string;
  createdAt: string;
}

export interface EHRRecord {
  id: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  date: string;
  type: 'prescription' | 'lab-report' | 'visit-summary';
  diagnosis?: string;
  notes?: string;
  documentUrl?: string;
  documentName?: string;
  documentPath?: string;
  prescriptions?: Prescription[];
  labResults?: LabResult[];
  vitals?: Vitals;
}

export interface Prescription {
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface LabResult {
  testName: string;
  result: string;
  normalRange: string;
  status: 'normal' | 'abnormal' | 'critical';
}

export interface Vitals {
  bloodPressure: string;
  heartRate: number;
  temperature: number;
  weight: number;
  oxygenSaturation: number;
}

export type AmbulanceStatus =
  | 'pending'
  | 'dispatched'
  | 'arriving'
  | 'completed'
  | 'cancelled'
  | 'submitted'
  | 'approved'
  | 'arrived'
  | 'rejected';

export interface AmbulanceRequest {
  id: string;
  patientId: string;
  patientName: string;
  location: string;
  status: AmbulanceStatus;
  priority: 'low' | 'medium' | 'high' | 'critical';
  notes?: string;
  createdAt: string;
  updatedAt: string;
  assignedDriver?: string;
  estimatedArrival?: string;
  branchId?: string;
}

export interface HospitalBranch {
  id: string;
  name: string;
  address: string;
  phone: string;
  icuBeds: number;
  icuAvailable: number;
  opdRooms: number;
  opdAvailable: number;
  emergencyActive: boolean;
  coordinates?: { lat: number; lng: number };
}

export type ResourceStatus = 'available' | 'limited' | 'unavailable' | 'maintenance';

export interface HospitalResource {
  id: string;
  branchId: string;
  branchName: string;
  resourceKey: string;
  resourceType: string;
  total: number;
  available: number;
  occupied: number;
  status: ResourceStatus;
  updatedAt?: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  createdAt: string;
}
