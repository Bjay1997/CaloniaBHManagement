import React, { useEffect, useState } from 'react';
import { FiDollarSign, FiCalendar, FiSearch, FiUser, FiCheckCircle, FiXCircle, FiClock } from "react-icons/fi";
import { FaPeopleRoof, FaPesoSign } from "react-icons/fa6";


type Tenant = {
     user_id: number;
     full_name: string;
};

type Payment = {
     payment_id: number;
     room_id: number;
     electricity_bill: number;
     rent_bill: number;
     status: string;
     payment_date: string;
     due_date: string;
     created_at: string;
     updated_at: string;
};

export default function PaymentHistory() {
     const [tenants, setTenants] = useState<Tenant[]>([]);
     const [filteredTenants, setFilteredTenants] = useState<Tenant[]>([]);
     const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null);
     const [payments, setPayments] = useState<Payment[]>([]);
     const [searchTerm, setSearchTerm] = useState("");

     // Fetch all tenants on mount
     useEffect(() => {
          async function fetchTenants() {
               try {
                    const res = await fetch('http://localhost:8000/tenants/all');
                    const data = await res.json();
                    setTenants(data);
                    setFilteredTenants(data);
               } catch (err) {
                    console.error('Error fetching tenants:', err);
               }
          }
          fetchTenants();
     }, []);

     // Filter tenants based on search term
     useEffect(() => {
          if (!searchTerm.trim()) {
               setFilteredTenants(tenants);
          } else {
               const filtered = tenants.filter(tenant =>
                    tenant.full_name.toLowerCase().includes(searchTerm.toLowerCase())
               );
               setFilteredTenants(filtered);
          }
     }, [searchTerm, tenants]);

     // Fetch payments when a tenant is selected
     useEffect(() => {
          if (!selectedTenantId) {
               setPayments([]);
               return;
          }

          async function fetchPayments() {
               try {
                    const res = await fetch(`http://localhost:8000/payments/owner/${selectedTenantId}`);
                    const data = await res.json();
                    setPayments(data);
               } catch (err) {
                    console.error('Error fetching payments:', err);
               }
          }
          fetchPayments();
     }, [selectedTenantId]);

     const formatDate = (dateStr: string | null) => {
          if (!dateStr) return "Haven't paid yet";
          return new Date(dateStr).toLocaleDateString();
     };

     const handleTenantSelect = (tenantId: number) => {
          setSelectedTenantId(tenantId);
     };

     const getStatusIcon = (status: string) => {
          switch(status) {
               case "Paid":
                    return <FiCheckCircle />;
               case "Unpaid":
                    return <FiXCircle />;
               default:
                    return <FiClock />;
          }
     };

     return (
          <div className='dashboard-wrapper'>
               <div className='shared-container'>
                    {/* Page Header */}
                    <div className='shared-page-header'>
                         <h1><FaPesoSign className="shared-header-icon" /> Payment History</h1>
                    </div>

                    {/* Search Bar */}
                    <div className='shared-search-bar' style={{ marginBottom: '30px' }}>
                         <div style={{ flex: 1, minWidth: '300px', position: 'relative' }}>
                              <FiSearch className='payment-search-icon' />
                              <input
                                   type="text"
                                   placeholder="Search tenant by name..."
                                   className='shared-form-input payment-search-input'
                                   value={searchTerm}
                                   onChange={(e) => setSearchTerm(e.target.value)}
                              />
                         </div>
                    </div>

                    {/* Search Results Info */}
                    {searchTerm && (
                         <div className='payment-search-results'>
                              Showing {filteredTenants.length} of {tenants.length} tenants matching "{searchTerm}"
                              {filteredTenants.length === 0 && " - No matching tenants found"}
                         </div>
                    )}

                    {/* Two Column Layout */}
                    <div className='payment-layout'>
                         {/* Left Column - Tenant List */}
                         <div className='payment-tenant-section'>
                              <div className='payment-section-header'>
                                   <FiUser className='payment-section-icon' />
                                   <h2>Tenants</h2>
                                   <span className='payment-tenant-count'>{filteredTenants.length}</span>
                              </div>

                              <div className='shared-table-container'>
                                   {filteredTenants.length > 0 ? (
                                        <table className='shared-table'>
                                             <thead>
                                             <tr>
                                                  <th>Tenant Name</th>
                                                  <th style={{ width: '100px', textAlign: 'center' }}>Action</th>
                                             </tr>
                                             </thead>
                                             <tbody>
                                             {filteredTenants.map((tenant) => (
                                                  <tr
                                                       key={tenant.user_id}
                                                       className={selectedTenantId === tenant.user_id ? 'payment-tenant-selected' : ''}
                                                  >
                                                       <td>
                                                            <div className='payment-tenant-name'>
                                                                 <FiUser size={16} style={{ color: '#666' }} />
                                                                 {tenant.full_name}
                                                            </div>
                                                       </td>
                                                       <td style={{ textAlign: 'center' }}>
                                                            <button
                                                                 onClick={() => handleTenantSelect(tenant.user_id)}
                                                                 className={`shared-btn shared-btn-sm ${
                                                                      selectedTenantId === tenant.user_id
                                                                           ? 'shared-btn-primary'
                                                                           : 'shared-btn-secondary'
                                                                 }`}
                                                            >
                                                                 {selectedTenantId === tenant.user_id ? 'Selected' : 'View'}
                                                            </button>
                                                       </td>
                                                  </tr>
                                             ))}
                                             </tbody>
                                        </table>
                                   ) : (
                                        <div className='shared-empty-state'>
                                             <FiUser className='shared-empty-state-icon' />
                                             <p className='shared-empty-state-text'>
                                                  {searchTerm ? 'No tenants found matching your search' : 'No tenants available'}
                                             </p>
                                        </div>
                                   )}
                              </div>
                         </div>

                         {/* Right Column - Payment History */}
                         <div className='payment-history-section'>
                              <div className='payment-section-header'>
                                   <FiDollarSign className='payment-section-icon' />
                                   <h2>Payment Records</h2>
                                   {selectedTenantId && payments.length > 0 && (
                                        <span className='payment-tenant-count'>{payments.length}</span>
                                   )}
                              </div>

                              <div className='shared-table-container'>
                                   {selectedTenantId && payments.length > 0 ? (
                                        <table className='shared-table'>
                                             <thead>
                                             <tr>
                                                  <th>Room</th>
                                                  <th>Electricity</th>
                                                  <th>Rent</th>
                                                  <th>Status</th>
                                                  <th>Payment Date</th>
                                                  <th>Due Date</th>
                                             </tr>
                                             </thead>
                                             <tbody>
                                             {payments.map((p) => (
                                                  <tr key={p.payment_id}>
                                                       <td><strong>Room {p.room_id}</strong></td>
                                                       <td>₱{p.electricity_bill.toLocaleString()}</td>
                                                       <td>₱{p.rent_bill.toLocaleString()}</td>
                                                       <td>
                                                                 <span className={`shared-status-badge ${
                                                                      p.status === "Paid" ? "shared-status-active" :
                                                                           p.status === "Unpaid" ? "shared-status-inactive" :
                                                                                "shared-status-pending"
                                                                 }`}>
                                                                      {getStatusIcon(p.status)}
                                                                      {p.status}
                                                                 </span>
                                                       </td>
                                                       <td>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                 <FiCalendar size={14} />
                                                                 {formatDate(p.payment_date)}
                                                            </div>
                                                       </td>
                                                       <td>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                 <FiCalendar size={14} />
                                                                 {formatDate(p.due_date)}
                                                            </div>
                                                       </td>
                                                  </tr>
                                             ))}
                                             </tbody>
                                        </table>
                                   ) : (
                                        <div className='shared-empty-state'>
                                             <FiDollarSign className='shared-empty-state-icon' />
                                             <p className='shared-empty-state-text'>
                                                  {selectedTenantId
                                                       ? 'No payments found for this tenant'
                                                       : filteredTenants.length === 0 && searchTerm
                                                            ? 'No tenants found matching your search'
                                                            : 'Select a tenant to view payment history'
                                                  }
                                             </p>
                                             {!selectedTenantId && filteredTenants.length > 0 && (
                                                  <p style={{ color: '#666', fontSize: '0.9rem', marginTop: '10px' }}>
                                                       Click "View" on any tenant to see their payment records
                                                  </p>
                                             )}
                                        </div>
                                   )}
                              </div>
                         </div>
                    </div>

                    {/* Summary Cards */}
                    {selectedTenantId && payments.length > 0 && (
                         <div className='shared-cards-grid' style={{ marginTop: '30px' }}>
                              <div className='shared-card card-green'>
                                   <div className='shared-card-content'>
                                        <div className='shared-number-icon-container'>
                                             <p className='shared-count-number'>
                                                  {payments.filter(p => p.status === "Paid").length}
                                             </p>
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                        <h2 className='shared-card-title'>Paid Payments</h2>
                                   </div>
                              </div>

                              <div className='shared-card card-red'>
                                   <div className='shared-card-content'>
                                        <div className='shared-number-icon-container'>
                                             <p className='shared-count-number'>
                                                  {payments.filter(p => p.status === "Unpaid").length}
                                             </p>
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                        <h2 className='shared-card-title'>Unpaid Payments</h2>
                                   </div>
                              </div>

                              <div className='shared-card card-purple'>
                                   <div className='shared-card-content'>
                                        <div className='shared-number-icon-container'>
                                             <p className='shared-count-number'>
                                                  {payments
                                                  .filter(p => p.status === "Paid")
                                                  .reduce((sum, p) => sum + p.electricity_bill + p.rent_bill, 0)
                                                  .toLocaleString()}
                                             </p>
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                        <h2 className='shared-card-title'>Total Collected</h2>
                                   </div>
                              </div>

                              <div className='shared-card card-orange'>
                                   <div className='shared-card-content'>
                                        <div className='shared-number-icon-container'>
                                             <p className='shared-count-number'>
                                                  {payments
                                                  .filter(p => p.status === "Unpaid")
                                                  .reduce((sum, p) => sum + p.electricity_bill + p.rent_bill, 0)
                                                  .toLocaleString()}
                                             </p>
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                        <h2 className='shared-card-title'>Pending Collection</h2>
                                   </div>
                              </div>
                         </div>
                    )}
               </div>
          </div>
     );
}