import { Outlet } from 'react-router-dom';
import TenantSidebar from '../components/TenantSidebar';
import '../styles/tenantlayout.css';

export default function Tenantlayout() {
  return (
    <div className="tenant-layout">
      <TenantSidebar />

      <div className="tenant-content">
        <Outlet />
      </div>
    </div>
  );
}
