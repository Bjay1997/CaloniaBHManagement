import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
// import "../styles/shared-styles.css";
// import "../styles/sharedlayoutstyle.css";
import "../styles/sharedstyle.css";
import { FiTool, FiExternalLink } from "react-icons/fi";

interface MaintenanceRequestType {
     id: number;
     tenant_id: number;
     room_id: number;
     message: string;
     first_name: string;
     image_path?: string | null;
     status: string;
     created_at: string;
}

export default function MaintenanceNotification() {
     const [requests, setRequests] = useState<MaintenanceRequestType[]>([]);
     const [loading, setLoading] = useState(true);
     const [error, setError] = useState<string | null>(null);
     const navigate = useNavigate();

     const token = sessionStorage.getItem("bh_token");

     // Fetch maintenance requests - UNCHANGED
     const fetchMaintenanceRequests = async () => {
          try {
               const res = await fetch("http://localhost:8000/maintenance/requests/pending", {
                    headers: { Authorization: `Bearer ${token}` },
               });

               if (!res.ok) throw new Error("Failed to fetch maintenance requests");

               const data = await res.json();
               if (Array.isArray(data)) setRequests(data);
               else setRequests([]);
          } catch (err: any) {
               console.error(err);
               setError(err.message || "Something went wrong.");
          } finally {
               setLoading(false);
          }
     };

     useEffect(() => {
          fetchMaintenanceRequests();
          const interval = setInterval(fetchMaintenanceRequests, 5000);
          return () => clearInterval(interval);
     }, []);

     // Handle click - UNCHANGED
     const handleClick = (id: number) => {
          sessionStorage.setItem("clickedMaintenanceId", id.toString());
          navigate("/clientlayout/maintenance");
     };

     // Format date
     const formatDate = (dateString: string) => {
          return new Date(dateString).toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'short',
               day: 'numeric',
               hour: '2-digit',
               minute: '2-digit'
          });
     };

     // Loading state - Using shared classes
     if (loading) return (
          <div className="shared-notification-card">
               <div className="shared-notification-header">
                    <FiTool className="shared-notification-icon" />
                    <h3>Maintenance Notifications</h3>
                    <span className="shared-notification-count">Loading...</span>
               </div>
               <div className="shared-empty-state">
                    <p className="shared-empty-state-text">Loading maintenance notifications...</p>
               </div>
          </div>
     );

     // Error state - Using shared classes
     if (error) return (
          <div className="shared-notification-card">
               <div className="shared-notification-header">
                    <FiTool className="shared-notification-icon" />
                    <h3>Maintenance Notifications</h3>
               </div>
               <div className="shared-empty-state">
                    <p className="shared-empty-state-text" style={{ color: '#F44336' }}>Error: {error}</p>
                    <button
                         className="shared-btn shared-btn-primary"
                         onClick={fetchMaintenanceRequests}
                    >
                         Retry
                    </button>
               </div>
          </div>
     );

     return (
          <div className="shared-notification-card">
               {/*<div className="shared-notification-header">*/}
               {/*     <FiTool className="shared-notification-icon" />*/}
               {/*     <h3>Maintenance Notifications</h3>*/}
               {/*     {requests.length > 0 && (*/}
               {/*          <span className="shared-notification-count">{requests.length}</span>*/}
               {/*     )}*/}
               {/*</div>*/}

               {requests.length === 0 ? (
                    <div className="shared-empty-state">
                         <p className="shared-empty-state-text">No maintenance requests pending</p>
                    </div>
               ) : (
                    <div className="shared-notification-list">
                         {requests.map(req => (
                              <div
                                   key={req.id}
                                   className="shared-notification-item shared-clickable"
                                   onClick={() => handleClick(req.id)}
                              >
                                   <div className="shared-notification-content">
                                        <p>
                                             <strong>Tenant {req.tenant_id}</strong> in <strong>Room {req.room_id}</strong>:
                                             "{req.message}"
                                        </p>
                                        <div className="shared-notification-meta">
                                             <span>Requested: {formatDate(req.created_at)}</span>
                                             {req.image_path && (
                                                  <span className="shared-has-image">Has Image</span>
                                             )}
                                        </div>
                                   </div>
                                   <div className="shared-action-buttons">
                                        <button
                                             className="shared-btn shared-btn-secondary shared-btn-sm"
                                             onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleClick(req.id);
                                             }}
                                        >
                                             <FiExternalLink /> View Details
                                        </button>
                                   </div>
                              </div>
                         ))}
                    </div>
               )}
          </div>
     );
}