import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { PublicStatusBarGate } from "@/app/PublicStatusBarGate";
import { MobileEmergencyDock } from "@/components/layout/MobileEmergencyDock";
import { AuthProvider } from "@/app/providers/AuthProvider";
import { ProtectedRoute } from "@/app/router/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { seedData } from "@/data/mock-data";

import Index from "./pages/Index";
import HospitalsPage from "./pages/HospitalsPage";
import DoctorsPage from "./pages/DoctorsPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import FaqPage from "./pages/FaqPage";
import EmergencyInfoPage from "./pages/EmergencyInfoPage";
import NotFound from "./pages/NotFound";
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import ForgotPasswordPage from "./features/auth/ForgotPasswordPage";
import SettingsProfilePage from "./features/auth/SettingsProfilePage";

import PatientDashboard from "./features/patient/PatientDashboard";
import PatientAppointments from "./features/patient/PatientAppointments";
import BookAppointment from "./features/patient/BookAppointment";
import PatientEHR from "./features/patient/PatientEHR";
import PatientHospitals from "./features/patient/PatientHospitals";
import PatientChat from "./features/patient/PatientChat";
import PatientEmergency from "./features/patient/PatientEmergency";
import EmergencyStatus from "./features/patient/EmergencyStatus";

import DoctorDashboard from "./features/doctor/DoctorDashboard";
import DoctorSchedule from "./features/doctor/DoctorSchedule";
import DoctorAppointments from "./features/doctor/DoctorAppointments";
import DoctorPatients from "./features/doctor/DoctorPatients";
import DoctorPatientEHR from "./features/doctor/DoctorPatientEHR";
import AddEHRRecord from "./features/doctor/AddEHRRecord";
import DoctorConsult from "./features/doctor/DoctorConsult";
import AmbulanceDashboard from "./features/ambulance/AmbulanceDashboard";
import BranchDashboard from "./features/branch/BranchDashboard";
import BranchEmergencies from "./features/branch/BranchEmergencies";
import BranchFleet from "./features/branch/BranchFleet";
import BranchAppointments from "./features/branch/BranchAppointments";
import BranchDoctors from "./features/branch/BranchDoctors";
import BranchPatients from "./features/branch/BranchPatients";
import BranchResources from "./features/branch/BranchResources";

import AdminDashboard from "./features/admin/AdminDashboard";
import AdminBranches from "./features/admin/AdminBranches";
import AdminResources from "./features/admin/AdminResources";
import AdminEmergencyRequests from "./features/admin/AdminEmergencyRequests";
import AdminAmbulanceFleet from "./features/admin/AdminAmbulanceFleet";
import AdminUsers from "./features/admin/AdminUsers";
import AdminReports from "./features/admin/AdminReports";
import AdminAppointments from "./features/admin/AdminAppointments";
import AdminDoctors from "./features/admin/AdminDoctors";

seedData();

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_relativeSplatPath: true }}>
        <AuthProvider>
          <>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/hospitals" element={<HospitalsPage />} />
            <Route path="/hospital" element={<Navigate to="/hospitals" replace />} />
            <Route path="/Hospitals" element={<Navigate to="/hospitals" replace />} />
            <Route path="/doctors" element={<DoctorsPage />} />
            <Route path="/doctor" element={<Navigate to="/doctors" replace />} />
            <Route path="/Doctors" element={<Navigate to="/doctors" replace />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/emergency-info" element={<EmergencyInfoPage />} />
            <Route path="/patient/emergency" element={<PatientEmergency />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Protected routes with AppShell layout */}
            <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
              <Route path="/settings/profile" element={<SettingsProfilePage />} />

              {/* Patient routes */}
              <Route path="/patient/dashboard" element={<ProtectedRoute allowedRoles={['inpatient', 'outpatient']}><PatientDashboard /></ProtectedRoute>} />
              <Route path="/patient/appointments" element={<ProtectedRoute allowedRoles={['inpatient', 'outpatient']}><PatientAppointments /></ProtectedRoute>} />
              <Route path="/patient/appointments/book" element={<ProtectedRoute allowedRoles={['inpatient', 'outpatient']}><BookAppointment /></ProtectedRoute>} />
              <Route path="/patient/ehr" element={<ProtectedRoute allowedRoles={['inpatient', 'outpatient']}><PatientEHR /></ProtectedRoute>} />
              <Route path="/patient/hospitals" element={<ProtectedRoute allowedRoles={['inpatient', 'outpatient']}><PatientHospitals /></ProtectedRoute>} />
              <Route path="/patient/chat" element={<ProtectedRoute allowedRoles={['inpatient', 'outpatient']}><PatientChat /></ProtectedRoute>} />
              <Route path="/patient/emergency/status" element={<ProtectedRoute allowedRoles={['inpatient']}><EmergencyStatus /></ProtectedRoute>} />

              {/* Doctor routes */}
              <Route path="/doctor/dashboard" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorDashboard /></ProtectedRoute>} />
              <Route path="/doctor/schedule" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorSchedule /></ProtectedRoute>} />
              <Route path="/doctor/appointments" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorAppointments /></ProtectedRoute>} />
              <Route path="/doctor/patients" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorPatients /></ProtectedRoute>} />
              <Route path="/doctor/patients/:id/ehr" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorPatientEHR /></ProtectedRoute>} />
              <Route path="/doctor/patients/:id/ehr/new" element={<ProtectedRoute allowedRoles={['doctor']}><AddEHRRecord /></ProtectedRoute>} />
              <Route path="/doctor/consult/:appointmentId" element={<ProtectedRoute allowedRoles={['doctor']}><DoctorConsult /></ProtectedRoute>} />

              {/* Ambulance routes */}
              <Route path="/ambulance/dashboard" element={<ProtectedRoute allowedRoles={['ambulance']}><AmbulanceDashboard /></ProtectedRoute>} />

              {/* Branch admin routes */}
              <Route path="/branch/dashboard" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchDashboard /></ProtectedRoute>} />
              <Route path="/branch/emergencies" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchEmergencies /></ProtectedRoute>} />
              <Route path="/branch/fleet" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchFleet /></ProtectedRoute>} />
              <Route path="/branch/appointments" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchAppointments /></ProtectedRoute>} />
              <Route path="/branch/doctors" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchDoctors /></ProtectedRoute>} />
              <Route path="/branch/patients" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchPatients /></ProtectedRoute>} />
              <Route path="/branch/resources" element={<ProtectedRoute allowedRoles={['branch_admin']}><BranchResources /></ProtectedRoute>} />

              {/* Admin routes */}
              <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/branches" element={<ProtectedRoute allowedRoles={['admin']}><AdminBranches /></ProtectedRoute>} />
              <Route path="/admin/resources" element={<ProtectedRoute allowedRoles={['admin']}><AdminResources /></ProtectedRoute>} />
              <Route path="/admin/emergency-requests" element={<ProtectedRoute allowedRoles={['admin']}><AdminEmergencyRequests /></ProtectedRoute>} />
              <Route path="/admin/ambulance-fleet" element={<ProtectedRoute allowedRoles={['admin']}><AdminAmbulanceFleet /></ProtectedRoute>} />
              <Route path="/admin/ambulance" element={<Navigate to="/admin/emergency-requests" replace />} />
              <Route path="/admin/appointments" element={<ProtectedRoute allowedRoles={['admin']}><AdminAppointments /></ProtectedRoute>} />
              <Route path="/admin/doctors" element={<ProtectedRoute allowedRoles={['admin']}><AdminDoctors /></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['admin']}><AdminUsers /></ProtectedRoute>} />
              <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['admin']}><AdminReports /></ProtectedRoute>} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
          <PublicStatusBarGate />
          <MobileEmergencyDock />
          </>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
