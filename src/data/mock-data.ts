import type { User, Doctor, Appointment, EHRRecord, AmbulanceRequest, HospitalBranch, Notification, TimeSlot } from '@/types';
import { storage, generateId } from '@/lib/storage';

const SEED_KEY = 'hcs_seeded';

const mockUsers: User[] = [
  { id: 'u1', name: 'Sarah Johnson', email: 'sarah@demo.com', role: 'inpatient', phone: '+1-555-0101', dateOfBirth: '1990-05-15', address: '123 Oak St, Springfield', createdAt: '2024-01-15' },
  { id: 'u2', name: 'Michael Chen', email: 'michael@demo.com', role: 'outpatient', phone: '+1-555-0102', dateOfBirth: '1985-08-22', address: '456 Pine Ave, Riverside', createdAt: '2024-02-01' },
  { id: 'u3', name: 'Dr. Emily Williams', email: 'emily@demo.com', role: 'doctor', specialization: 'Cardiology', department: 'Cardiac Care', phone: '+1-555-0103', createdAt: '2023-06-01' },
  { id: 'u4', name: 'Admin Alex', email: 'admin@demo.com', role: 'admin', department: 'Administration', phone: '+1-555-0104', createdAt: '2023-01-01' },
  { id: 'u5', name: 'Dr. James Park', email: 'james@demo.com', role: 'doctor', specialization: 'Neurology', department: 'Neurosciences', phone: '+1-555-0105', createdAt: '2023-08-15' },
  { id: 'u6', name: 'Dr. Priya Sharma', email: 'priya@demo.com', role: 'doctor', specialization: 'Orthopedics', department: 'Orthopedic Surgery', phone: '+1-555-0106', createdAt: '2023-09-01' },
  { id: 'u7', name: 'Lisa Anderson', email: 'lisa@demo.com', role: 'outpatient', phone: '+1-555-0107', dateOfBirth: '1992-12-03', address: '789 Elm Rd, Greenfield', createdAt: '2024-03-10' },
  { id: 'u8', name: 'Robert Kim', email: 'robert@demo.com', role: 'inpatient', phone: '+1-555-0108', dateOfBirth: '1978-03-28', address: '321 Maple Dr, Brookside', createdAt: '2024-04-05' },
];

const generateSlots = (doctorId: string): TimeSlot[] => {
  const slots: TimeSlot[] = [];
  const times = ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30', '16:00'];
  for (let d = 0; d < 14; d++) {
    const date = new Date();
    date.setDate(date.getDate() + d);
    if (date.getDay() === 0) continue;
    times.forEach((t, i) => {
      slots.push({
        id: `${doctorId}-${d}-${i}`,
        doctorId,
        date: date.toISOString().split('T')[0],
        startTime: t,
        endTime: times[i + 1] || '17:00',
        isBooked: Math.random() < 0.3,
      });
    });
  }
  return slots;
};

const mockDoctors: Doctor[] = [
  { id: 'd1', userId: 'u3', name: 'Dr. Emily Williams', email: 'emily@demo.com', specialization: 'Cardiology', department: 'Cardiac Care', phone: '+1-555-0103', rating: 4.8, experience: 12, availableSlots: generateSlots('d1') },
  { id: 'd2', userId: 'u5', name: 'Dr. James Park', email: 'james@demo.com', specialization: 'Neurology', department: 'Neurosciences', phone: '+1-555-0105', rating: 4.6, experience: 8, availableSlots: generateSlots('d2') },
  { id: 'd3', userId: 'u6', name: 'Dr. Priya Sharma', email: 'priya@demo.com', specialization: 'Orthopedics', department: 'Orthopedic Surgery', phone: '+1-555-0106', rating: 4.9, experience: 15, availableSlots: generateSlots('d3') },
  { id: 'd4', userId: 'd4u', name: 'Dr. Maria Lopez', email: 'maria@demo.com', specialization: 'Pediatrics', department: 'Child Health', phone: '+1-555-0109', rating: 4.7, experience: 10, availableSlots: generateSlots('d4') },
  { id: 'd5', userId: 'd5u', name: 'Dr. Ahmed Hassan', email: 'ahmed@demo.com', specialization: 'Dermatology', department: 'Dermatology', phone: '+1-555-0110', rating: 4.5, experience: 6, availableSlots: generateSlots('d5') },
];

const today = new Date().toISOString().split('T')[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

const mockAppointments: Appointment[] = [
  { id: 'a1', patientId: 'u1', patientName: 'Sarah Johnson', doctorId: 'd1', doctorName: 'Dr. Emily Williams', specialization: 'Cardiology', date: tomorrow, time: '09:00', status: 'upcoming', type: 'in-person', createdAt: today },
  { id: 'a2', patientId: 'u1', patientName: 'Sarah Johnson', doctorId: 'd2', doctorName: 'Dr. James Park', specialization: 'Neurology', date: nextWeek, time: '14:00', status: 'upcoming', type: 'online', createdAt: today },
  { id: 'a3', patientId: 'u1', patientName: 'Sarah Johnson', doctorId: 'd3', doctorName: 'Dr. Priya Sharma', specialization: 'Orthopedics', date: yesterday, time: '10:00', status: 'completed', type: 'in-person', notes: 'Follow-up in 2 weeks', createdAt: yesterday },
  { id: 'a4', patientId: 'u2', patientName: 'Michael Chen', doctorId: 'd1', doctorName: 'Dr. Emily Williams', specialization: 'Cardiology', date: tomorrow, time: '10:30', status: 'upcoming', type: 'online', createdAt: today },
  { id: 'a5', patientId: 'u2', patientName: 'Michael Chen', doctorId: 'd4', doctorName: 'Dr. Maria Lopez', specialization: 'Pediatrics', date: yesterday, time: '11:00', status: 'completed', type: 'in-person', createdAt: yesterday },
  { id: 'a6', patientId: 'u7', patientName: 'Lisa Anderson', doctorId: 'd5', doctorName: 'Dr. Ahmed Hassan', specialization: 'Dermatology', date: today, time: '14:30', status: 'in-progress', type: 'in-person', createdAt: today },
  { id: 'a7', patientId: 'u8', patientName: 'Robert Kim', doctorId: 'd2', doctorName: 'Dr. James Park', specialization: 'Neurology', date: today, time: '15:00', status: 'upcoming', type: 'online', createdAt: today },
  { id: 'a8', patientId: 'u1', patientName: 'Sarah Johnson', doctorId: 'd5', doctorName: 'Dr. Ahmed Hassan', specialization: 'Dermatology', date: '2024-11-15', time: '09:30', status: 'cancelled', type: 'online', createdAt: '2024-11-10' },
];

const mockEHRRecords: EHRRecord[] = [
  {
    id: 'ehr1', patientId: 'u1', doctorId: 'd1', doctorName: 'Dr. Emily Williams', date: yesterday, type: 'visit-summary',
    diagnosis: 'Mild Hypertension', notes: 'Blood pressure slightly elevated. Recommended lifestyle changes and follow-up.',
    vitals: { bloodPressure: '140/90', heartRate: 78, temperature: 98.6, weight: 68, oxygenSaturation: 98 },
  },
  {
    id: 'ehr2', patientId: 'u1', doctorId: 'd1', doctorName: 'Dr. Emily Williams', date: '2024-10-01', type: 'prescription',
    diagnosis: 'Hypertension Management',
    prescriptions: [
      { medication: 'Amlodipine', dosage: '5mg', frequency: 'Once daily', duration: '30 days' },
      { medication: 'Aspirin', dosage: '75mg', frequency: 'Once daily', duration: '30 days' },
    ],
  },
  {
    id: 'ehr3', patientId: 'u1', doctorId: 'd3', doctorName: 'Dr. Priya Sharma', date: '2024-09-15', type: 'lab-report',
    labResults: [
      { testName: 'Complete Blood Count', result: '13.5 g/dL', normalRange: '12-17 g/dL', status: 'normal' },
      { testName: 'Blood Glucose (Fasting)', result: '110 mg/dL', normalRange: '70-100 mg/dL', status: 'abnormal' },
      { testName: 'Cholesterol', result: '220 mg/dL', normalRange: '<200 mg/dL', status: 'abnormal' },
      { testName: 'Creatinine', result: '1.0 mg/dL', normalRange: '0.7-1.3 mg/dL', status: 'normal' },
    ],
  },
  {
    id: 'ehr4', patientId: 'u2', doctorId: 'd1', doctorName: 'Dr. Emily Williams', date: '2024-11-01', type: 'visit-summary',
    diagnosis: 'Routine Checkup', notes: 'All vitals normal. No concerns.',
    vitals: { bloodPressure: '120/80', heartRate: 72, temperature: 98.4, weight: 75, oxygenSaturation: 99 },
  },
  {
    id: 'ehr5', patientId: 'u8', doctorId: 'd2', doctorName: 'Dr. James Park', date: '2024-10-20', type: 'prescription',
    diagnosis: 'Migraine',
    prescriptions: [
      { medication: 'Sumatriptan', dosage: '50mg', frequency: 'As needed', duration: '10 tablets' },
    ],
  },
];

const mockAmbulanceRequests: AmbulanceRequest[] = [
  { id: 'amb1', patientId: 'u1', patientName: 'Sarah Johnson', location: '123 Oak St, Springfield', status: 'arrived', priority: 'high', createdAt: yesterday, updatedAt: today, assignedDriver: 'Driver Tom', estimatedArrival: '12 min', branchId: 'b1' },
  { id: 'amb2', patientId: 'u8', patientName: 'Robert Kim', location: '321 Maple Dr, Brookside', status: 'dispatched', priority: 'critical', createdAt: today, updatedAt: today, assignedDriver: 'Driver Mike', estimatedArrival: '8 min', branchId: 'b2' },
  { id: 'amb3', patientId: 'u7', patientName: 'Lisa Anderson', location: '789 Elm Rd, Greenfield', status: 'submitted', priority: 'medium', createdAt: today, updatedAt: today, branchId: 'b1' },
];

const mockBranches: HospitalBranch[] = [
  { id: 'b1', name: 'HealthConnect Central', address: '100 Medical Center Blvd, Springfield', phone: '+1-555-1000', icuBeds: 20, icuAvailable: 5, opdRooms: 30, opdAvailable: 12, emergencyActive: true, coordinates: { lat: 37.7749, lng: -122.4194 } },
  { id: 'b2', name: 'HealthConnect North', address: '250 Wellness Ave, Riverside', phone: '+1-555-2000', icuBeds: 15, icuAvailable: 3, opdRooms: 20, opdAvailable: 8, emergencyActive: true, coordinates: { lat: 37.8044, lng: -122.2712 } },
  { id: 'b3', name: 'HealthConnect East', address: '500 Care St, Greenfield', phone: '+1-555-3000', icuBeds: 10, icuAvailable: 1, opdRooms: 15, opdAvailable: 4, emergencyActive: false, coordinates: { lat: 37.6879, lng: -122.4702 } },
];

const mockNotifications: Notification[] = [
  { id: 'n1', userId: 'u1', title: 'Appointment Reminder', message: 'Your appointment with Dr. Williams is tomorrow at 9:00 AM', type: 'info', read: false, createdAt: today },
  { id: 'n2', userId: 'u1', title: 'Lab Results Ready', message: 'Your blood test results are now available', type: 'success', read: false, createdAt: yesterday },
  { id: 'n3', userId: 'u3', title: 'New Patient', message: 'Robert Kim has booked an appointment for today', type: 'info', read: true, createdAt: today },
  { id: 'n4', userId: 'u4', title: 'ICU Alert', message: 'HealthConnect East has only 1 ICU bed remaining', type: 'warning', read: false, createdAt: today },
];

export function seedData() {
  if (storage.get(SEED_KEY, false)) return;
  storage.set('hcs_users', mockUsers);
  storage.set('hcs_doctors', mockDoctors);
  storage.set('hcs_appointments', mockAppointments);
  storage.set('hcs_ehr', mockEHRRecords);
  storage.set('hcs_ambulance', mockAmbulanceRequests);
  storage.set('hcs_branches', mockBranches);
  storage.set('hcs_notifications', mockNotifications);
  storage.set(SEED_KEY, true);
}

export function getUsers(): User[] { return storage.get('hcs_users', mockUsers); }
export function getDoctors(): Doctor[] { return storage.get('hcs_doctors', mockDoctors); }
export function getAppointments(): Appointment[] { return storage.get('hcs_appointments', mockAppointments); }
export function getEHRRecords(): EHRRecord[] { return storage.get('hcs_ehr', mockEHRRecords); }
export function getAmbulanceRequests(): AmbulanceRequest[] { return storage.get('hcs_ambulance', mockAmbulanceRequests); }
export function getBranches(): HospitalBranch[] { return storage.get('hcs_branches', mockBranches); }
export function getNotifications(): Notification[] { return storage.get('hcs_notifications', mockNotifications); }

export function updateAppointments(appts: Appointment[]) { storage.set('hcs_appointments', appts); }
export function updateEHRRecords(records: EHRRecord[]) { storage.set('hcs_ehr', records); }
export function updateAmbulanceRequests(reqs: AmbulanceRequest[]) { storage.set('hcs_ambulance', reqs); }
export function updateBranches(branches: HospitalBranch[]) { storage.set('hcs_branches', branches); }
export function updateUsers(users: User[]) { storage.set('hcs_users', users); }
export function updateNotifications(notifs: Notification[]) { storage.set('hcs_notifications', notifs); }
