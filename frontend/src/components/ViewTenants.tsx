import React, { useState, useEffect } from "react";
import { FiX, FiUser, FiDollarSign, FiTool, FiHome, FiCalendar, FiCheckCircle, FiAlertCircle, FiCreditCard, FiMail, FiPhone, FiMapPin } from "react-icons/fi";
import "../styles/viewtenants.css"

interface TenantType {
     user_id: number;
     first_name: string;
     last_name: string;
     address: string;
     email: string;
     contact_number: string;
     status: string;
}

interface PaymentHistoryType {
     payment_id: number;
     room_id: number;
     electricity_bill: number;
     // water_bill: number;
     rent_bill: number;
     total_bill?: number;
     status: string;
     payment_date: string | null;
     due_date: string;
     created_at: string;
     updated_at: string;
}

interface MaintenanceRequestType {
     id: number;
     tenant_id: number;
     room_id: number;
     message: string;
     status: string;
     created_at: string;
     updated_at: string;
     image_path?: string;
}

interface Props {
     tenant: TenantType;
     onClose: () => void;
}

export default function ViewTenants({ tenant, onClose }: Props) {
     const [activeTab, setActiveTab] = useState<"overview" | "payments" | "maintenance">("overview");
     const [payments, setPayments] = useState<PaymentHistoryType[]>([]);
     const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequestType[]>([]);
     const [loading, setLoading] = useState({ payments: true, maintenance: true });
     const [stats, setStats] = useState({
          totalPayments: 0,
          totalPaid: 0,
          pendingRequests: 0,
          completedRequests: 0,
     });
     const [error, setError] = useState({ payments: "", maintenance: "" });

     // Fetch tenant data on component mount
     useEffect(() => {
          fetchTenantData();
     }, [tenant.user_id]);

     // Fetch all tenant-related data
     const fetchTenantData = async () => {
          await Promise.all([
               fetchPayments(),
               fetchMaintenanceRequests()
          ]);
     };

     // Fetch payment history
     const fetchPayments = async () => {
          try {
               setError(prev => ({ ...prev, payments: "" }));
               setLoading(prev => ({ ...prev, payments: true }));

               const res = await fetch(`http://localhost:8000/payments/tenant/${tenant.user_id}/all`);

               if (!res.ok) {
                    throw new Error(`Failed to fetch payments: ${res.status} ${res.statusText}`);
               }

               const data: PaymentHistoryType[] = await res.json();

               // Calculate total bill for each payment
               const paymentsWithTotal = data.map(payment => ({
                    ...payment,
                    total_bill: payment.rent_bill + payment.electricity_bill
               }));

               setPayments(paymentsWithTotal);
               calculatePaymentStats(paymentsWithTotal);

          } catch (err: any) {
               console.error("Failed to fetch payments:", err);
               setError(prev => ({ ...prev, payments: err.message }));
          } finally {
               setLoading(prev => ({ ...prev, payments: false }));
          }
     };

     // Fetch maintenance requests
     const fetchMaintenanceRequests = async () => {
          try {
               setError(prev => ({ ...prev, maintenance: "" }));
               setLoading(prev => ({ ...prev, maintenance: true }));

               const res = await fetch(`http://localhost:8000/maintenance/${tenant.user_id}`);

               if (!res.ok) {
                    throw new Error(`Failed to fetch maintenance requests: ${res.status} ${res.statusText}`);
               }

               const data: MaintenanceRequestType[] = await res.json();
               setMaintenanceRequests(data);
               calculateMaintenanceStats(data);

          } catch (err: any) {
               console.error("Failed to fetch maintenance requests:", err);
               setError(prev => ({ ...prev, maintenance: err.message }));
          } finally {
               setLoading(prev => ({ ...prev, maintenance: false }));
          }
     };

     // Calculate payment statistics
     const calculatePaymentStats = (paymentData: PaymentHistoryType[]) => {
          const paidPayments = paymentData.filter(p => p.status.toLowerCase() === 'paid');
          const totalPaid = paidPayments.reduce((sum, p) => {
               const total = p.rent_bill + p.electricity_bill ;
               return sum + total;
          }, 0);

          setStats(prev => ({
               ...prev,
               totalPayments: paymentData.length,
               totalPaid
          }));
     };

     // Calculate maintenance statistics
     const calculateMaintenanceStats = (maintenanceData: MaintenanceRequestType[]) => {
          const pendingRequests = maintenanceData.filter(r => r.status.toLowerCase() === 'pending').length;
          const completedRequests = maintenanceData.filter(r => r.status.toLowerCase() === 'completed').length;

          setStats(prev => ({
               ...prev,
               pendingRequests,
               completedRequests
          }));
     };

     // Format date
     const formatDate = (dateString: string | null) => {
          if (!dateString) return "Not paid";
          try {
               const date = new Date(dateString);
               return date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
               });
          } catch (err) {
               return "Invalid Date";
          }
     };

     // Format currency
     const formatCurrency = (amount: number) => {
          return new Intl.NumberFormat('en-PH', {
               style: 'currency',
               currency: 'PHP'
          }).format(amount);
     };

     // Get status color
     const getStatusColor = (status: string) => {
          switch (status.toLowerCase()) {
               case 'active':
               case 'paid':
               case 'completed':
                    return 'view-tenant-status-active';
               case 'pending':
                    return 'view-tenant-status-pending';
               case 'inactive':
               case 'unpaid':
               case 'rejected':
               case 'cancelled':
                    return 'view-tenant-status-inactive';
               default:
                    return 'view-tenant-status-pending';
          }
     };

     // Get payment status display text
     const getPaymentStatusText = (status: string) => {
          return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
     };

     return (
          <div className="view-tenant-modal-overlay">
               <div className="view-tenant-modal-container view-tenant-modal-container-lg">
                    {/* Header */}
                    <div className="view-tenant-modal-header">
                         <div className="view-tenant-header-content">
                              <FiUser className="view-tenant-header-icon" size={58} />
                              <div className="view-tenant-header-text">
                                   <h2 className="view-tenant-title">{tenant.first_name} {tenant.last_name}</h2>
                                   <p className="view-tenant-subtitle">
                                        {tenant.email}
                                   </p>
                              </div>
                         </div>
                         <button
                              className="view-tenant-close-btn"
                              onClick={onClose}
                              aria-label="Close"
                         >
                              <FiX size={20} />
                         </button>
                    </div>

                    {/* Stats Bar */}
                    <div className="view-tenant-stats-container">
                         <div className="view-tenant-stat-item">
                              <FiCreditCard className="view-tenant-stat-icon" />
                              <div className="view-tenant-stat-content">
                                   <div className="view-tenant-stat-value">{stats.totalPayments}</div>
                                   <div className="view-tenant-stat-label">Total Payments</div>
                              </div>
                         </div>
                         <div className="view-tenant-stat-item">
                              <FiDollarSign className="view-tenant-stat-icon" />
                              <div className="view-tenant-stat-content">
                                   <div className="view-tenant-stat-value">{formatCurrency(stats.totalPaid)}</div>
                                   <div className="view-tenant-stat-label">Total Paid</div>
                              </div>
                         </div>
                         <div className="view-tenant-stat-item">
                              <FiTool className="view-tenant-stat-icon" />
                              <div className="view-tenant-stat-content">
                                   <div className="view-tenant-stat-value">{stats.pendingRequests}</div>
                                   <div className="view-tenant-stat-label">Pending Requests</div>
                              </div>
                         </div>
                         <div className="view-tenant-stat-item">
                              <FiCheckCircle className="view-tenant-stat-icon" />
                              <div className="view-tenant-stat-content">
                                   <div className="view-tenant-stat-value">{stats.completedRequests}</div>
                                   <div className="view-tenant-stat-label">Completed Requests</div>
                              </div>
                         </div>
                    </div>

                    {/* Tabs */}
                    <div className="view-tenant-tabs-container">
                         <button
                              className={`view-tenant-tab-btn ${activeTab === "overview" ? "view-tenant-tab-active" : ""}`}
                              onClick={() => setActiveTab("overview")}
                         >
                              <FiUser className="view-tenant-tab-icon" />
                              <span className="view-tenant-tab-text">Overview</span>
                         </button>
                         <button
                              className={`view-tenant-tab-btn ${activeTab === "payments" ? "view-tenant-tab-active" : ""}`}
                              onClick={() => setActiveTab("payments")}
                         >
                              <FiCreditCard className="view-tenant-tab-icon" />
                              <span className="view-tenant-tab-text">
                                   Payments <span className="view-tenant-tab-count">({payments.length})</span>
                              </span>
                         </button>
                         <button
                              className={`view-tenant-tab-btn ${activeTab === "maintenance" ? "view-tenant-tab-active" : ""}`}
                              onClick={() => setActiveTab("maintenance")}
                         >
                              <FiTool className="view-tenant-tab-icon" />
                              <span className="view-tenant-tab-text">
                                   Maintenance <span className="view-tenant-tab-count">({maintenanceRequests.length})</span>
                              </span>
                         </button>
                    </div>

                    {/* Content */}
                    <div className="view-tenant-content">
                         {activeTab === "overview" ? (
                              <div className="view-tenant-overview-grid">
                                   {/* Basic Info */}
                                   <div className="view-tenant-form-group">
                                        <h3 className="view-tenant-section-title">Basic Information</h3>
                                        <div className="view-tenant-info-grid">
                                             <div className="view-tenant-info-item">
                                                  <label className="view-tenant-form-label">
                                                       <FiUser className="view-tenant-label-icon" />
                                                       Full Name
                                                  </label>
                                                  <div className="view-tenant-info-value">
                                                       {tenant.first_name} {tenant.last_name}
                                                  </div>
                                             </div>
                                             <div className="view-tenant-info-item">
                                                  <label className="view-tenant-form-label">
                                                       <FiMail className="view-tenant-label-icon" />
                                                       Email
                                                  </label>
                                                  <div className="view-tenant-info-value">
                                                       {tenant.email}
                                                  </div>
                                             </div>
                                             <div className="view-tenant-info-item">
                                                  <label className="view-tenant-form-label">
                                                       <FiPhone className="view-tenant-label-icon" />
                                                       Contact Number
                                                  </label>
                                                  <div className="view-tenant-info-value">
                                                       {tenant.contact_number}
                                                  </div>
                                             </div>
                                             <div className="view-tenant-info-item">
                                                  <label className="view-tenant-form-label">
                                                       <FiMapPin className="view-tenant-label-icon" />
                                                       Address
                                                  </label>
                                                  <div className="view-tenant-info-value">
                                                       {tenant.address || "Not specified"}
                                                  </div>
                                             </div>
                                             <div className="view-tenant-info-item">
                                                  <label className="view-tenant-form-label">
                                                       Status
                                                  </label>
                                                  <div className="view-tenant-info-value">
                                                       <span className={`view-tenant-status-tag ${getStatusColor(tenant.status)}`}>
                                                            {tenant.status.charAt(0).toUpperCase() + tenant.status.slice(1)}
                                                       </span>
                                                  </div>
                                             </div>
                                        </div>
                                   </div>

                                   {/* Recent Activity */}
                                   <div className="view-tenant-form-group">
                                        <h3 className="view-tenant-section-title">Recent Activity</h3>
                                        {payments.length > 0 || maintenanceRequests.length > 0 ? (
                                             <div className="view-tenant-activity-list">
                                                  {payments.slice(0, 3).map(payment => {
                                                       const totalAmount = payment.rent_bill + payment.electricity_bill ;
                                                       return (
                                                            <div key={payment.payment_id} className="view-tenant-activity-item">
                                                                 <div className="view-tenant-activity-icon-wrapper">
                                                                      <FiCreditCard className="view-tenant-activity-icon" />
                                                                 </div>
                                                                 <div className="view-tenant-activity-content">
                                                                      <div className="view-tenant-activity-title">
                                                                           Payment of {formatCurrency(totalAmount)}
                                                                      </div>
                                                                      <div className="view-tenant-activity-subtitle">
                                                                           Due: {formatDate(payment.due_date)}
                                                                      </div>
                                                                 </div>
                                                                 <span className={`view-tenant-status-tag ${getStatusColor(payment.status)}`}>
                                                                      {getPaymentStatusText(payment.status)}
                                                                 </span>
                                                            </div>
                                                       );
                                                  })}
                                                  {maintenanceRequests.slice(0, 3).map(request => (
                                                       <div key={request.id} className="view-tenant-activity-item">
                                                            <div className="view-tenant-activity-icon-wrapper">
                                                                 <FiTool className="view-tenant-activity-icon" />
                                                            </div>
                                                            <div className="view-tenant-activity-content">
                                                                 <div className="view-tenant-activity-title">
                                                                      Maintenance Request
                                                                 </div>
                                                                 <div className="view-tenant-activity-subtitle">
                                                                      {formatDate(request.created_at)}
                                                                 </div>
                                                            </div>
                                                            <span className={`view-tenant-status-tag ${getStatusColor(request.status)}`}>
                                                                 {request.status}
                                                            </span>
                                                       </div>
                                                  ))}
                                             </div>
                                        ) : (
                                             <div className="view-tenant-empty-state">
                                                  <FiAlertCircle className="view-tenant-empty-icon" />
                                                  <p className="view-tenant-empty-text">No recent activity found.</p>
                                             </div>
                                        )}
                                   </div>
                              </div>
                         ) : activeTab === "payments" ? (
                              <div className="view-tenant-payments-content">
                                   {error.payments && (
                                        <div className="view-tenant-error-message">
                                             <FiAlertCircle className="view-tenant-error-icon" />
                                             <span className="view-tenant-error-text">Error loading payments: {error.payments}</span>
                                        </div>
                                   )}

                                   {loading.payments ? (
                                        <div className="view-tenant-loading-container">
                                             <div className="view-tenant-loading-spinner"></div>
                                             <p className="view-tenant-loading-text">Loading payment history...</p>
                                        </div>
                                   ) : payments.length > 0 ? (
                                        <div className="view-tenant-payment-list">
                                             {payments.map(payment => {
                                                  const totalAmount = payment.rent_bill + payment.electricity_bill ;
                                                  return (
                                                       <div key={payment.payment_id} className="view-tenant-payment-card">
                                                            <div className="view-tenant-payment-header">
                                                                 <span className="view-tenant-payment-date">
                                                                      Due: {formatDate(payment.due_date)}
                                                                 </span>
                                                                 <span className={`view-tenant-status-tag ${getStatusColor(payment.status)}`}>
                                                                      {getPaymentStatusText(payment.status)}
                                                                 </span>
                                                            </div>
                                                            <div className="view-tenant-payment-breakdown">
                                                                 <div className="view-tenant-payment-breakdown-item">
                                                                      <span className="view-tenant-payment-breakdown-label">Rent</span>
                                                                      <span className="view-tenant-payment-breakdown-value">
                                                                           {formatCurrency(payment.rent_bill)}
                                                                      </span>
                                                                 </div>
                                                                 <div className="view-tenant-payment-breakdown-item">
                                                                      <span className="view-tenant-payment-breakdown-label">Electricity</span>
                                                                      <span className="view-tenant-payment-breakdown-value">
                                                                           {formatCurrency(payment.electricity_bill)}
                                                                      </span>
                                                                 </div>
                                                                 {/*<div className="view-tenant-payment-breakdown-item">*/}
                                                                 {/*     /!*<span className="view-tenant-payment-breakdown-label">Water</span>*!/*/}
                                                                 {/*     <span className="view-tenant-payment-breakdown-value">*/}
                                                                 {/*          {formatCurrency(payment.water_bill)}*/}
                                                                 {/*     </span>*/}
                                                                 {/*</div>*/}
                                                                 <div className="view-tenant-payment-breakdown-item view-tenant-payment-total">
                                                                      <span className="view-tenant-payment-breakdown-label">Total</span>
                                                                      <span className="view-tenant-payment-breakdown-value view-tenant-payment-breakdown-total">
                                                                           {formatCurrency(totalAmount)}
                                                                      </span>
                                                                 </div>
                                                            </div>
                                                            <div className="view-tenant-payment-footer">
                                                                 <span className="view-tenant-payment-paid-date">
                                                                      Paid: {formatDate(payment.payment_date) || "Not paid"}
                                                                 </span>
                                                            </div>
                                                       </div>
                                                  );
                                             })}
                                        </div>
                                   ) : (
                                        <div className="view-tenant-empty-state">
                                             <FiCreditCard className="view-tenant-empty-icon" />
                                             <p className="view-tenant-empty-text">
                                                  No payment history found for this tenant.
                                             </p>
                                        </div>
                                   )}
                              </div>
                         ) : (
                              <div className="view-tenant-maintenance-content">
                                   {error.maintenance && (
                                        <div className="view-tenant-error-message">
                                             <FiAlertCircle className="view-tenant-error-icon" />
                                             <span className="view-tenant-error-text">Error loading maintenance requests: {error.maintenance}</span>
                                        </div>
                                   )}

                                   {loading.maintenance ? (
                                        <div className="view-tenant-loading-container">
                                             <div className="view-tenant-loading-spinner"></div>
                                             <p className="view-tenant-loading-text">Loading maintenance requests...</p>
                                        </div>
                                   ) : maintenanceRequests.length > 0 ? (
                                        <div className="view-tenant-maintenance-list">
                                             {maintenanceRequests.map(request => (
                                                  <div key={request.id} className="view-tenant-maintenance-card">
                                                       <div className="view-tenant-maintenance-header">
                                                            <div className="view-tenant-maintenance-icon-wrapper">
                                                                 <FiTool className="view-tenant-maintenance-icon" />
                                                            </div>
                                                            <div className="view-tenant-maintenance-meta">
                                                                 <span className="view-tenant-maintenance-date">
                                                                      {formatDate(request.created_at)}
                                                                 </span>
                                                                 <span className={`view-tenant-status-tag ${getStatusColor(request.status)}`}>
                                                                      {request.status}
                                                                 </span>
                                                            </div>
                                                       </div>
                                                       <div className="view-tenant-maintenance-body">
                                                            <p className="view-tenant-maintenance-message">
                                                                 {request.message}
                                                            </p>
                                                       </div>
                                                       <div className="view-tenant-maintenance-footer">
                                                            <span className="view-tenant-maintenance-updated">
                                                                 Updated: {formatDate(request.updated_at)}
                                                            </span>
                                                       </div>
                                                  </div>
                                             ))}
                                        </div>
                                   ) : (
                                        <div className="view-tenant-empty-state">
                                             <FiTool className="view-tenant-empty-icon" />
                                             <p className="view-tenant-empty-text">
                                                  No maintenance requests found for this tenant.
                                             </p>
                                        </div>
                                   )}
                              </div>
                         )}
                    </div>

                    {/*/!* Footer *!/*/}
                    {/*<div className="view-tenant-modal-footer">*/}
                    {/*     <div className="view-tenant-footer-info">*/}
                    {/*          <span className="view-tenant-footer-tag">*/}
                    {/*               Tenant ID: {tenant.user_id}*/}
                    {/*          </span>*/}
                    {/*          <span className={`view-tenant-footer-tag ${getStatusColor(tenant.status)}`}>*/}
                    {/*               Status: {tenant.status}*/}
                    {/*          </span>*/}
                    {/*          <span className="view-tenant-footer-tag">*/}
                    {/*               Last Updated: {new Date().toLocaleDateString()}*/}
                    {/*          </span>*/}
                    {/*     </div>*/}
                    {/*     <button*/}
                    {/*          className="view-tenant-close-button"*/}
                    {/*          onClick={onClose}*/}
                    {/*     >*/}
                    {/*          Close*/}
                    {/*     </button>*/}
                    {/*</div>*/}
               </div>
          </div>
     );
}