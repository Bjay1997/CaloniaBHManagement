import React, { useState, useEffect } from "react";
import { FiClock, FiX, FiUser, FiHome, FiCalendar, FiCheckCircle } from "react-icons/fi";
import "../styles/viewrooms.css";


interface TenantType {
     user_id: number;
     first_name: string;
     last_name: string;
}

interface RoomType {
     room_id: number;
     room_number: string;
     status: string;
     user_id?: number | null;
}

interface RoomHistoryType {
     room_history_id: number;
     room_id: number;
     tenant_id: number;
     start_date: string;
     end_date: string | null;
     status: string;
     created_at: string;
     updated_at: string;
}

interface Props {
     room: RoomType;
     tenants: TenantType[];
     onClose: () => void;
}

export default function ViewRooms({ room, tenants, onClose }: Props) {
     const [roomHistory, setRoomHistory] = useState<RoomHistoryType[]>([]);
     const [loading, setLoading] = useState(true);
     const [error, setError] = useState("");
     const [activeTab, setActiveTab] = useState<"current" | "history">("current");

     // Get current tenant
     const currentTenant = room.user_id
          ? tenants.find(t => t.user_id === room.user_id)
          : null;

     // Calculate total occupants count
     const totalOccupants = roomHistory.length;

     // Calculate average stay duration for past occupants
     const calculateAverageStay = () => {
          const pastOccupants = roomHistory.filter(r => r.status === 'inactive');
          if (pastOccupants.length === 0) return 0;

          let totalDays = 0;

          pastOccupants.forEach(record => {
               if (record.end_date) {
                    const start = new Date(record.start_date);
                    const end = new Date(record.end_date);
                    const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                    totalDays += days;
               }
          });

          return Math.round(totalDays / pastOccupants.length);
     };

     // Fetch room history on component mount
     useEffect(() => {
          fetchRoomHistory();
     }, [room.room_id]);

     // Fetch room history
     const fetchRoomHistory = async () => {
          try {
               setLoading(true);
               const res = await fetch(`http://localhost:8000/roomhistory?room_id=${room.room_id}`);

               if (!res.ok) {
                    throw new Error(`Failed to fetch history: ${res.status}`);
               }

               const historyData = await res.json();
               setRoomHistory(historyData);
          } catch (err: any) {
               setError(err.message || "Failed to load room history");
          } finally {
               setLoading(false);
          }
     };

     // Format date
     const formatDate = (dateString: string | null) => {
          if (!dateString) return "Present";
          const date = new Date(dateString);
          return date.toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'short',
               day: 'numeric'
          });
     };

     // Get tenant name by ID
     const getTenantName = (tenantId: number) => {
          const tenant = tenants.find(t => t.user_id === tenantId);
          return tenant ? `${tenant.first_name} ${tenant.last_name}` : "Unknown";
     };

     // Calculate days between dates
     const calculateDays = (startDate: string, endDate: string | null) => {
          const start = new Date(startDate);
          const end = endDate ? new Date(endDate) : new Date();
          return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
     };

     return (
          <div className="view-room-modal-overlay">
               <div className="view-room-modal-container view-room-modal-container-lg">
                    {/* Header */}
                    <div className="view-room-modal-header">
                         <div className="view-room-header-content">
                              <FiHome className="view-room-header-icon" size={58} />
                              <div className="view-room-header-text">
                                   <h2 className="view-room-title">Room {room.room_number}</h2>
                                   <p className="view-room-subtitle">
                                        View current occupant and room history
                                   </p>
                              </div>
                         </div>
                         <button
                              className="view-room-close-btn"
                              onClick={onClose}
                              aria-label="Close"
                         >
                              <FiX size={20} />
                         </button>
                    </div>

                    {/* Stats Bar */}
                    <div className="view-room-stats-bar">
                         <div className="view-room-stats-container">
                              <div className="view-room-stat-item">
                                   <FiHome className="view-room-stat-icon" />
                                   <div className="view-room-stat-content">
                                        <div className="view-room-stat-value">{room.room_number}</div>
                                        <div className="view-room-stat-label">Room Number</div>
                                   </div>
                              </div>

                              <div className="view-room-stat-item">
                                   <FiUser className="view-room-stat-icon" />
                                   <div className="view-room-stat-content">
                                        <div className="view-room-stat-value">{totalOccupants}</div>
                                        <div className="view-room-stat-label">Total Occupants</div>
                                   </div>
                              </div>

                              <div className="view-room-stat-item">
                                   <FiCalendar className="view-room-stat-icon" />
                                   <div className="view-room-stat-content">
                                        <div className="view-room-stat-value">{calculateAverageStay()} days</div>
                                        <div className="view-room-stat-label">Avg. Stay</div>
                                   </div>
                              </div>

                              <div className="view-room-stat-item">
                                   <FiCheckCircle className="view-room-stat-icon" />
                                   <div className="view-room-stat-content">
                                        <div className="view-room-stat-value">{room.status}</div>
                                        <div className="view-room-stat-label">Status</div>
                                   </div>
                              </div>
                         </div>
                    </div>

                    {/* Tabs */}
                    <div className="view-room-tabs-container">
                         <button
                              className={`view-room-tab-btn ${activeTab === "current" ? "view-room-tab-active" : ""}`}
                              onClick={() => setActiveTab("current")}
                         >
                              <FiUser className="view-room-tab-icon" />
                              <span className="view-room-tab-text">Current Occupant</span>
                         </button>
                         <button
                              className={`view-room-tab-btn ${activeTab === "history" ? "view-room-tab-active" : ""}`}
                              onClick={() => setActiveTab("history")}
                         >
                              <FiClock className="view-room-tab-icon" />
                              <span className="view-room-tab-text">
                                   Room History <span className="view-room-tab-count">({roomHistory.length})</span>
                              </span>
                         </button>
                    </div>

                    {/* Content */}
                    <div className="view-room-content">
                         {loading ? (
                              <div className="view-room-loading-container">
                                   <div className="view-room-loading-spinner"></div>
                                   <p className="view-room-loading-text">Loading room information...</p>
                              </div>
                         ) : error ? (
                              <div className="view-room-error-message">
                                   <FiClock className="view-room-error-icon" />
                                   <span className="view-room-error-text">{error}</span>
                                   <button
                                        className="view-room-retry-btn"
                                        onClick={fetchRoomHistory}
                                   >
                                        Retry
                                   </button>
                              </div>
                         ) : activeTab === "current" ? (
                              // CURRENT OCCUPANT TAB
                              <div className="view-room-content-section">
                                   <h3 className="view-room-section-title">
                                        <FiUser className="view-room-section-icon" />
                                        Current Occupant Information
                                   </h3>

                                   {currentTenant ? (
                                        <div className="view-room-tenant-info-container">
                                             <div className="view-room-tenant-header">
                                                  <div className="view-room-tenant-avatar">
                                                       <FiUser size={24} />
                                                  </div>
                                                  <div className="view-room-tenant-details">
                                                       <h4 className="view-room-tenant-name">
                                                            {currentTenant.first_name} {currentTenant.last_name}
                                                       </h4>
                                                       <span className={`view-room-status-badge ${
                                                            room.status === "Occupied"
                                                                 ? "view-room-status-active"
                                                                 : "view-room-status-inactive"
                                                       }`}>
                                                            Currently Occupying
                                                       </span>
                                                  </div>
                                             </div>

                                             <div className="view-room-form-grid">
                                                  <div className="view-room-form-group">
                                                       <label className="view-room-form-label">
                                                            Tenant ID
                                                       </label>
                                                       <div className="view-room-readonly-field">
                                                            {currentTenant.user_id}
                                                       </div>
                                                  </div>

                                                  <div className="view-room-form-group">
                                                       <label className="view-room-form-label">
                                                            Room Status
                                                       </label>
                                                       <div className="view-room-readonly-field">
                                                            <span className={`view-room-status-badge ${
                                                                 room.status === 'Occupied'
                                                                      ? 'view-room-status-active'
                                                                      : room.status === 'Available'
                                                                           ? 'view-room-status-info'
                                                                           : 'view-room-status-pending'
                                                            }`}>
                                                                 {room.status}
                                                            </span>
                                                       </div>
                                                  </div>
                                             </div>

                                             {roomHistory.length > 0 && roomHistory[0].status === "active" && (
                                                  <div className="view-room-occupancy-info">
                                                       <h4 className="view-room-sub-section-title">
                                                            <FiCalendar className="view-room-section-icon" />
                                                            Occupancy Information
                                                       </h4>
                                                       <div className="view-room-form-grid">
                                                            <div className="view-room-form-group">
                                                                 <label className="view-room-form-label">
                                                                      Move-in Date
                                                                 </label>
                                                                 <div className="view-room-readonly-field">
                                                                      {formatDate(roomHistory[0].start_date)}
                                                                 </div>
                                                            </div>
                                                            <div className="view-room-form-group">
                                                                 <label className="view-room-form-label">
                                                                      Days Occupied
                                                                 </label>
                                                                 <div className="view-room-readonly-field">
                                                                      {calculateDays(roomHistory[0].start_date, null)} days
                                                                 </div>
                                                            </div>
                                                       </div>
                                                  </div>
                                             )}
                                        </div>
                                   ) : (
                                        <div className="view-room-empty-state">
                                             <div className="view-room-empty-icon">
                                                  <FiUser size={48} />
                                             </div>
                                             <h3 className="view-room-empty-title">Room Available</h3>
                                             <p className="view-room-empty-text">
                                                  This room is currently unoccupied and available for new tenants.
                                             </p>
                                             <div className="view-room-room-info">
                                                  <div className="view-room-form-grid">
                                                       <div className="view-room-form-group">
                                                            <label className="view-room-form-label">
                                                                 Status
                                                            </label>
                                                            <div className="view-room-readonly-field">
                                                                 <span className={`view-room-status-badge ${
                                                                      room.status === 'Available'
                                                                           ? 'view-room-status-active'
                                                                           : 'view-room-status-pending'
                                                                 }`}>
                                                                      {room.status}
                                                                 </span>
                                                            </div>
                                                       </div>
                                                       <div className="view-room-form-group">
                                                            <label className="view-room-form-label">
                                                                 Room Number
                                                            </label>
                                                            <div className="view-room-readonly-field">
                                                                 {room.room_number}
                                                            </div>
                                                       </div>
                                                  </div>
                                             </div>
                                        </div>
                                   )}
                              </div>
                         ) : (
                              // ROOM HISTORY TAB
                              <div className="view-room-content-section">
                                   <h3 className="view-room-section-title">
                                        <FiClock className="view-room-section-icon" />
                                        Room History
                                   </h3>

                                   {roomHistory.length > 0 ? (
                                        <div className="view-room-table-container">
                                             <table className="view-room-table">
                                                  <thead>
                                                  <tr>
                                                       <th>#</th>
                                                       <th>Tenant Name</th>
                                                       <th>Move-in Date</th>
                                                       <th>Move-out Date</th>
                                                       <th>Duration</th>
                                                       <th>Status</th>
                                                  </tr>
                                                  </thead>
                                                  <tbody>
                                                  {roomHistory.map((record, index) => {
                                                       const days = calculateDays(record.start_date, record.end_date);
                                                       return (
                                                            <tr key={record.room_history_id}
                                                                className={record.status === "active" ? "view-room-table-row-active" : ""}>
                                                                 <td className="view-room-table-number">{index + 1}</td>
                                                                 <td className="view-room-table-tenant">
                                                                      <strong className="view-room-tenant-name">{getTenantName(record.tenant_id)}</strong>
                                                                      <p className="view-room-tenant-id">
                                                                           ID: {record.tenant_id}
                                                                      </p>
                                                                 </td>
                                                                 <td className="view-room-table-date">
                                                                      <div className="view-room-date-value">{formatDate(record.start_date)}</div>
                                                                      <small className="view-room-date-weekday">
                                                                           {new Date(record.start_date).toLocaleDateString('en-US', {
                                                                                weekday: 'short'
                                                                           })}
                                                                      </small>
                                                                 </td>
                                                                 <td className="view-room-table-date">
                                                                      <div className="view-room-date-value">{formatDate(record.end_date)}</div>
                                                                      {record.end_date && (
                                                                           <small className="view-room-date-weekday">
                                                                                {new Date(record.end_date).toLocaleDateString('en-US', {
                                                                                     weekday: 'short'
                                                                                })}
                                                                           </small>
                                                                      )}
                                                                 </td>
                                                                 <td className="view-room-table-duration">
                                                                      <strong className="view-room-duration-value">{days} days</strong>
                                                                 </td>
                                                                 <td className="view-room-table-status">
                                                                           <span className={`view-room-status-badge ${
                                                                                record.status === 'active'
                                                                                     ? 'view-room-status-active'
                                                                                     : 'view-room-status-inactive'
                                                                           }`}>
                                                                                {record.status === 'active' ? 'Current' : 'Past'}
                                                                           </span>
                                                                 </td>
                                                            </tr>
                                                       );
                                                  })}
                                                  </tbody>
                                             </table>
                                        </div>
                                   ) : (
                                        <div className="view-room-empty-state">
                                             <div className="view-room-empty-icon">
                                                  <FiClock size={48} />
                                             </div>
                                             <h3 className="view-room-empty-title">No History Found</h3>
                                             <p className="view-room-empty-text">
                                                  No occupancy history found for this room.
                                             </p>
                                             <p className="view-room-empty-description">
                                                  This room has never been occupied or history is not available.
                                             </p>
                                        </div>
                                   )}
                              </div>
                         )}
                    </div>

                    {/* Footer */}
                    {/*<div className="view-room-modal-footer">*/}
                    {/*     <div className="view-room-footer-info">*/}
                    {/*          <span className="view-room-footer-tag">*/}
                    {/*               Room ID: {room.room_id}*/}
                    {/*          </span>*/}
                    {/*          <span className="view-room-footer-tag">*/}
                    {/*               Total Records: {roomHistory.length}*/}
                    {/*          </span>*/}
                    {/*          <span className={`view-room-footer-tag ${*/}
                    {/*               currentTenant ? "view-room-footer-active" : "view-room-footer-inactive"*/}
                    {/*          }`}>*/}
                    {/*               Current: {currentTenant ? "Occupied" : "Available"}*/}
                    {/*          </span>*/}
                    {/*     </div>*/}
                    {/*     <button*/}
                    {/*          className="view-room-close-button"*/}
                    {/*          onClick={onClose}*/}
                    {/*     >*/}
                    {/*          Close*/}
                    {/*     </button>*/}
                    {/*</div>*/}
               </div>
          </div>
     );
}