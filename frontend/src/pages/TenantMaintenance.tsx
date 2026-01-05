import React, { useEffect, useState } from "react";
import MaintenanceRequest from "../components/MaintenanceRequest";
import { FiTool, FiPlus, FiEye, FiClock, FiCheckCircle, FiAlertCircle, FiMessageSquare } from "react-icons/fi";
import "../styles/tenant-shared-styles.css";

type MaintenanceRequestType = {
     id: number;
     tenant_id: number;
     room_id: number;
     message: string;
     image_path?: string | null;
     status: string;
     created_at: string;
     updated_at: string;
};

export default function TenantMaintenance() {
     const [requests, setRequests] = useState<MaintenanceRequestType[]>([]);
     const [showForm, setShowForm] = useState(false);
     const [loading, setLoading] = useState(true);
     const [filter, setFilter] = useState("all");

     const user = JSON.parse(sessionStorage.getItem("bh_user") || "{}");
     const tenantId = user.user_id;

     const fetchRequests = async () => {
          if (!tenantId) return;
          try {
               const res = await fetch(`http://localhost:8000/maintenance/${tenantId}`);
               if (!res.ok) throw new Error("Failed to fetch requests");
               const data = await res.json();
               setRequests(data);
          } catch (err) {
               console.error(err);
               alert("Error fetching requests");
          } finally {
               setLoading(false);
          }
     };

     useEffect(() => {
          fetchRequests();
     }, [tenantId]);

     const normalizeStatus = (status: string) => status.toLowerCase();

     const filteredRequests = requests.filter(request => {
          const status = normalizeStatus(request.status);
          if (filter === "all") return true;
          if (filter === "pending") return status === "pending";
          if (filter === "in-progress") return status === "in-progress";
          if (filter === "completed") return status === "completed" || status === "resolved";
          return true;
     });

     const formatDate = (dateString: string) => {
          const date = new Date(dateString);
          return date.toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'short',
               day: 'numeric',
               hour: '2-digit',
               minute: '2-digit'
          });
     };

     const getStatusDisplay = (status: string) => {
          const normalizedStatus = normalizeStatus(status);
          if (normalizedStatus === "in-progress") return "In Progress";
          if (normalizedStatus === "completed") return "Completed";
          if (normalizedStatus === "resolved") return "Completed";
          return status.charAt(0).toUpperCase() + status.slice(1);
     };

     const getStatusBadgeClass = (status: string) => {
          const normalizedStatus = normalizeStatus(status);
          switch (normalizedStatus) {
               case 'pending':
                    return 'tenant-status-pending';
               case 'in-progress':
                    return 'tenant-status-inactive';
               case 'completed':
               case 'resolved':
                    return 'tenant-status-active';
               default:
                    return 'tenant-status-inactive';
          }
     };

     const getStatusIcon = (status: string) => {
          const normalizedStatus = normalizeStatus(status);
          switch (normalizedStatus) {
               case 'pending':
                    return <FiClock />;
               case 'in-progress':
                    return <FiTool />;
               case 'completed':
               case 'resolved':
                    return <FiCheckCircle />;
               default:
                    return <FiAlertCircle />;
          }
     };

     const countByStatus = (status: string) => {
          const normalizedStatus = normalizeStatus(status);
          return requests.filter(r => {
               const reqStatus = normalizeStatus(r.status);
               if (normalizedStatus === "completed") {
                    return reqStatus === "completed" || reqStatus === "resolved";
               }
               return reqStatus === normalizedStatus;
          }).length;
     };

     if (loading) {
          return (
               <div className="tenant-container">
                    <div className="tenant-empty-state">
                         <div className="tenant-empty-state-icon">🛠️</div>
                         <p className="tenant-empty-state-text">Loading maintenance requests...</p>
                    </div>
               </div>
          );
     }

     return (
          <div className="tenant-container">
               <div className="tenant-page-header">
                    <div className="tenant-page-header-flex">
                         <div className="tenant-header-content">
                              <FiTool className="tenant-header-icon" />
                              <div>
                                   <h1>Maintenance Requests</h1>
                                   {/*<p className="tenant-page-subtitle">Report and track maintenance issues in your room</p>*/}
                              </div>
                         </div>
                         <button
                              className={`tenant-btn ${showForm ? 'tenant-btn-secondary' : 'tenant-btn-primary'}`}
                              onClick={() => setShowForm(!showForm)}
                         >
                              {showForm ? <FiTool /> : <FiPlus />}
                              {showForm ? " Hide Form" : " New Request"}
                         </button>
                    </div>
               </div>

               <div className="tenant-cards-grid">
                    <div className="tenant-card tenant-card-blue">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">{requests.length}</h3>
                                   <div className="tenant-icon-container">
                                        <FiTool className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Total Requests</h4>
                              <p className="tenant-card-subtitle">All maintenance requests</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-orange">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {countByStatus("pending")}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiClock className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Pending</h4>
                              <p className="tenant-card-subtitle">Awaiting action</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-purple">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {countByStatus("in-progress")}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiTool className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">In Progress</h4>
                              <p className="tenant-card-subtitle">Being addressed</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-green">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {countByStatus("completed")}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiCheckCircle className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Completed</h4>
                              <p className="tenant-card-subtitle">Finished requests</p>
                         </div>
                    </div>
               </div>

               {showForm && (
                    <div className="tenant-details-section">
                         <h2><FiPlus className="tenant-header-icon" /> Create New Request</h2>
                         <MaintenanceRequest onRequestCreated={fetchRequests} />
                    </div>
               )}

               <div className="tenant-details-section">
                    <div className="tenant-page-header-flex">
                         <h2><FiMessageSquare className="tenant-header-icon" /> Your Requests</h2>

                         <div className="tenant-search-bar">
                              <select
                                   className="tenant-filter-select"
                                   value={filter}
                                   onChange={(e) => setFilter(e.target.value)}
                              >
                                   <option value="all">All Requests</option>
                                   <option value="pending">Pending</option>
                                   <option value="in-progress">In Progress</option>
                                   <option value="completed">Completed</option>
                              </select>
                         </div>
                    </div>

                    {requests.length === 0 ? (
                         <div className="tenant-empty-state">
                              <div className="tenant-empty-state-icon">📝</div>
                              <p className="tenant-empty-state-text">No maintenance requests found.</p>
                              <p className="tenant-page-subtitle">
                                   Click "New Request" to report an issue in your room.
                              </p>
                         </div>
                    ) : (
                         <div className="tenant-table-container">
                              <table className="tenant-table">
                                   <thead>
                                   <tr>
                                        <th>Request ID</th>
                                        <th>Room</th>
                                        <th>Message</th>
                                        <th>Image</th>
                                        <th>Status</th>
                                        <th>Created At</th>
                                        <th>Updated At</th>
                                        <th>Actions</th>
                                   </tr>
                                   </thead>
                                   <tbody>
                                   {filteredRequests.map((req) => (
                                        <tr key={req.id}>
                                             <td><strong>#{req.id}</strong></td>
                                             <td>Room {req.room_id}</td>
                                             <td className="tenant-message-cell">
                                                  <p className="tenant-message-text">{req.message}</p>
                                             </td>
                                             <td>
                                                  {req.image_path ? (
                                                       <div className="shared-image-cell">
                                                            <a
                                                                 href={`http://localhost:8000/${req.image_path}`}
                                                                 target="_blank"
                                                                 rel="noopener noreferrer"
                                                                 className="shared-btn shared-btn-sm shared-btn-secondary"
                                                                 style={{
                                                                      display: 'flex',
                                                                      alignItems: 'center',
                                                                      gap: '4px',
                                                                      padding: '4px 8px',
                                                                      fontSize: '0.8rem'
                                                                 }}
                                                            >
                                                                 <FiEye size={12} /> View
                                                            </a>
                                                       </div>
                                                  ) : (
                                                       <div className="tenant-no-image">
                                                            <div className="tenant-no-image-icon">📷</div>
                                                            <span>No image</span>
                                                       </div>
                                                  )}
                                             </td>
                                             <td>
                                                  <div className="tenant-status-cell">
                                                       {getStatusIcon(req.status)}
                                                       <span className={`tenant-status-badge ${getStatusBadgeClass(req.status)}`}>
                                                            {getStatusDisplay(req.status)}
                                                       </span>
                                                  </div>
                                             </td>
                                             <td>{formatDate(req.created_at)}</td>
                                             <td>{formatDate(req.updated_at)}</td>
                                             <td>
                                                  <div className="tenant-action-buttons">
                                                       <button
                                                            className="tenant-btn tenant-btn-secondary tenant-btn-sm"
                                                            onClick={() => {
                                                                 alert(`Request Details:\n\nID: ${req.id}\nMessage: ${req.message}\nStatus: ${req.status}\nCreated: ${formatDate(req.created_at)}`);
                                                            }}
                                                       >
                                                            <FiEye /> Details
                                                       </button>
                                                       {normalizeStatus(req.status) === "pending" && (
                                                            <button
                                                                 className="tenant-btn tenant-btn-danger tenant-btn-sm"
                                                                 onClick={() => {
                                                                      if (window.confirm("Are you sure you want to cancel this request?")) {
                                                                           console.log("Cancel request", req.id);
                                                                      }
                                                                 }}
                                                            >
                                                                 Cancel
                                                            </button>
                                                       )}
                                                  </div>
                                             </td>
                                        </tr>
                                   ))}
                                   </tbody>
                              </table>
                         </div>
                    )}

                    {requests.length > 0 && (
                         <div className="tenant-maintenance-summary">
                              <h3><FiTool className="tenant-header-icon" /> Request Summary</h3>
                              <div className="tenant-grid-4">
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Pending Requests:</label>
                                        <div className="tenant-display-input">
                                             {countByStatus("pending")}
                                        </div>
                                   </div>
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">In Progress:</label>
                                        <div className="tenant-display-input">
                                             {countByStatus("in-progress")}
                                        </div>
                                   </div>
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Completed:</label>
                                        <div className="tenant-display-input">
                                             {countByStatus("completed")}
                                        </div>
                                   </div>
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Response Time (Avg):</label>
                                        <div className="tenant-display-input">
                                             {requests.length > 0 ? "24-48 hours" : "N/A"}
                                        </div>
                                   </div>
                              </div>
                         </div>
                    )}

                    <div className="tenant-tips-section">
                         <h3><FiAlertCircle className="tenant-header-icon" /> Maintenance Tips</h3>
                         <ul className="tenant-details-list">
                              <li>Include clear photos of the issue for faster resolution</li>
                              <li>Provide detailed descriptions of the problem</li>
                              <li>Emergency issues will be prioritized</li>
                              <li>Check status updates regularly</li>
                              <li>Contact landlord for urgent matters</li>
                         </ul>
                    </div>
               </div>
          </div>
     );
}