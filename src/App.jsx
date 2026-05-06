import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import LoginPage from './pages/LoginPage';
import RequireAuth from './app/RequireAuth';
import RequireRole from './app/RequireRole';
import MainLayout from './components/Layout/MainLayout';
import SchedulePage from './pages/SchedulePage';
import DoctorProfilePage from './pages/DoctorProfilePage';
import ActiveSessionPage from './pages/ActiveSessionPage';
import AppointmentDetailsPage from './pages/AppointmentDetailsPage';
import InvoicesPage from './pages/InvoicesPage';
import PatientsPage from './pages/PatientsPage';
import PatientProfilePage from './pages/PatientProfilePage';
import InventoryPage from './pages/InventoryPage';
import SupplyRequestsPage from './pages/SupplyRequestsPage';
import UsersPage from './pages/UsersPage';
import DoctorMeRedirect from './pages/DoctorMeRedirect';
import ClinicsGrid from './pages/clinics/ClinicsGrid';
import ClinicStaffList from './pages/clinics/ClinicStaffList';
import ClinicSchedule from './pages/clinics/ClinicSchedule';
import ClinicRoomsList from './pages/clinics/ClinicRoomsList';
import DictionariesPage from './pages/dictionaries/DictionariesPage';
import AnalyticsDashboard from './pages/analytics/AnalyticsDashboard';

const getDefaultRoute = (role) => {
  switch (role) {
    case 'Admin':         return '/schedule';
    case 'Doctor':        return '/patients';
    case 'System':        return '/personnel';
    case 'SupplyManager': return '/inventory';
    default:              return '/patients';
  }
};

function App() {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const role = useSelector((state) => state.auth.role);

  return (
    <BrowserRouter>
      <Routes>
        <Route 
          path="/login" 
          element={isAuthenticated ? <Navigate to={getDefaultRoute(role)} replace /> : <LoginPage />} 
        />

        <Route element={<RequireAuth />}>
          <Route element={<MainLayout />}>
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/patients/:id" element={<PatientProfilePage />} />
            <Route path="/personnel" element={<UsersPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/supply" element={<SupplyRequestsPage />} />
            <Route path="/clinics" element={<ClinicsGrid />} />
            <Route path="/clinics/:id/staff" element={<ClinicStaffList />} />
            <Route path="/clinics/:id/schedule" element={<ClinicSchedule />} />
            <Route path="/clinics/:id/rooms" element={<ClinicRoomsList />} />
            {/* Sidebar hides these links; RequireRole blocks direct URL access. */}
            <Route element={<RequireRole roles={['Admin', 'System']} />}>
              <Route path="/directories" element={<DictionariesPage />} />
              <Route path="/analytics" element={<AnalyticsDashboard />} />
            </Route>
            <Route path="/billing" element={<InvoicesPage />} />
            <Route path="/profile" element={<DoctorMeRedirect />} />
            <Route path="/doctor/:id" element={<DoctorProfilePage />} />
            <Route path="/appointments/:bookingId/session" element={<ActiveSessionPage />} />
            <Route path="/appointments/:bookingId/details" element={<AppointmentDetailsPage />} />

            <Route path="/" element={<Navigate to={getDefaultRoute(role)} replace />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;