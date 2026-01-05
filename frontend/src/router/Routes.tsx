// react import not needed with new JSX transform
import { Routes, Route } from 'react-router-dom';
import ClientLayout from '../layout/Clientlayout';
import Dashboard from '../pages/Dashboard';
import TenantsProfile from '../pages/TenantsProfile';
import Rooms from '../pages/Rooms';
import Payments from '../pages/Payments';
import PaymentHistory from '../pages/PaymentHistory';
import Login from '../pages/Login';
import RequireAuth from '../components/RequireAuth';
import { Navigate } from 'react-router-dom';
import Tenantlayout from '../layout/Tenantlayout';
import TenantDashboard from ".././pages/TenantDashboard"
import TenantPayments from '../pages/TenantPayments';
import TenantMaintenance from '../pages/TenantMaintenance';
import TenantPaymentHistory from '../pages/TenantPaymentHistory';
import TenantNotification from '../pages/TenantNotification';
import OwnerNotification from '../pages/OwnerNotification';
import Maintenance from '../pages/Maintenance';
import Reports from "../pages/Reports.tsx";


export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/tenantlayout" element={<RequireAuth><Tenantlayout /></RequireAuth>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TenantDashboard />} />
        <Route path="payments" element={<TenantPayments />} />
        <Route path="maintenance" element={<TenantMaintenance />} />
        <Route path='paymenthistory' element={<TenantPaymentHistory/>}/>
        <Route path='tenantnotification' element={<TenantNotification/>}/>
      </Route>
      <Route path="/clientlayout" element={<RequireAuth><ClientLayout /></RequireAuth>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="tenants" element={<TenantsProfile />} />
        <Route path="rooms" element={<Rooms />} />
        <Route path="payments" element={<Payments />} />
        <Route path="paymenthistory" element={<PaymentHistory />} />
        <Route path='ownernotification' element={<OwnerNotification/>}/>
        <Route path='maintenance' element={<Maintenance/>}/>
        <Route path='reports' element={<Reports/>}/>

      </Route>
    </Routes>
  );
}
