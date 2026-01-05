import React, { useEffect, useState } from "react";
import "../styles/sharedlayoutstyle.css";
import "../styles/sharedstyle.css";
import {
     FiTool, FiCheckCircle, FiClock, FiAlertCircle,
     FiImage, FiEye, FiSettings, FiHome, FiX, FiUser
} from "react-icons/fi";

interface RoomInfo {
     room_id: number;
     room_number: string;
     status: string;
     user_id?: number;
}

interface TenantInfo {
     user_id: number;
     first_name: string;
     last_name: string;
     email: string;
     contact_number: string;
}

interface MaintenanceRequestType {
     id: number;
     tenant_id: number;
     room_id: number;
     message: string;
     image_path?: string | null;
     status: string;
     created_at: string;
     updated_at?: string;
     room_info?: RoomInfo;
     tenant_info?: TenantInfo;
}

export default function Maintenance() {
     const [requests, setRequests] = useState<MaintenanceRequestType[]>([]);
     const [loading, setLoading] = useState(true);
     const [error, setError] = useState<string | null>(null);
     const [selectedRequest, setSelectedRequest] = useState<MaintenanceRequestType | null>(null);
     const [showActionModal, setShowActionModal] = useState(false);
     const [actionType, setActionType] = useState<'start' | 'complete' | null>(null);
     const [updating, setUpdating] = useState(false);
     const [roomInfo, setRoomInfo] = useState<Record<number, RoomInfo>>({});

     const token = sessionStorage.getItem("bh_token");
     const highlightedId = Number(sessionStorage.getItem("clickedMaintenanceId") || 0);

     // Fetch maintenance requests
     const fetchMaintenanceRequests = async () => {
          try {
               const res = await fetch("http://localhost:8000/maintenance/requests", {
                    headers: { Authorization: `Bearer ${token}` },
               });

               if (!res.ok) throw new Error("Failed to fetch maintenance requests");

               const data = await res.json();
               console.log("API Response:", data); // Debug log

               if (Array.isArray(data)) {
                    setRequests(data);

                    // Build roomInfo map from the room_info in each request
                    const roomInfoMap: Record<number, RoomInfo> = {};
                    data.forEach((req: MaintenanceRequestType) => {
                         if (req.room_info) {
                              roomInfoMap[req.room_id] = req.room_info;
                         }
                    });
                    setRoomInfo(roomInfoMap);
               } else {
                    setRequests([]);
               }
          } catch (err: any) {
               console.error(err);
               setError(err.message || "Something went wrong.");
          } finally {
               setLoading(false);
          }
     };

     useEffect(() => {
          fetchMaintenanceRequests();
          sessionStorage.removeItem("clickedMaintenanceId");
     }, []);

     // Handle action modal
     const openActionModal = (request: MaintenanceRequestType, type: 'start' | 'complete') => {
          setSelectedRequest(request);
          setActionType(type);
          setShowActionModal(true);
     };

     // Handle start maintenance (automatically sets room to Maintenance status)
     const handleStartMaintenance = async () => {
          if (!selectedRequest) return;

          try {
               setUpdating(true);

               // Update maintenance request status to "in_progress"
               const res1 = await fetch(`http://localhost:8000/maintenance/requests/${selectedRequest.id}/status`, {
                    method: "PATCH",
                    headers: {
                         Authorization: `Bearer ${token}`,
                         "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: "in_progress" }),
               });

               if (!res1.ok) throw new Error("Failed to start maintenance request");

               // Update room status to "Maintenance"
               const res2 = await fetch(`http://localhost:8000/rooms/${selectedRequest.room_id}/status`, {
                    method: "PATCH",
                    headers: {
                         Authorization: `Bearer ${token}`,
                         "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: "Maintenance" }),
               });

               if (!res2.ok) throw new Error("Failed to update room status");

               // Refresh the data
               await fetchMaintenanceRequests();

               setShowActionModal(false);
               alert("Maintenance started! Room status has been set to 'Maintenance'.");
          } catch (err) {
               console.error(err);
               alert("Error starting maintenance");
          } finally {
               setUpdating(false);
          }
     };

     // Handle complete maintenance (automatically sets room back to appropriate status)
     const handleCompleteMaintenance = async () => {
          if (!selectedRequest) return;

          try {
               setUpdating(true);

               const res = await fetch(`http://localhost:8000/maintenance/requests/${selectedRequest.id}/complete`, {
                    method: "POST",
                    headers: {
                         Authorization: `Bearer ${token}`,
                         "Content-Type": "application/json",
                    },
               });

               if (!res.ok) {
                    const errorData = await res.json();
                    throw new Error(errorData.detail || "Failed to complete maintenance");
               }

               const result = await res.json();

               // Refresh the data
               await fetchMaintenanceRequests();

               setShowActionModal(false);
               alert(`Maintenance completed! ${result.message || "Room status has been updated."}`);
          } catch (err: any) {
               console.error(err);
               alert(`Error completing maintenance: ${err.message}`);
          } finally {
               setUpdating(false);
          }
     };

     // Get status icon
     const getStatusIcon = (status: string) => {
          switch (status.toLowerCase()) {
               case 'completed':
                    return <FiCheckCircle className="shared-status-icon" style={{ color: '#4CAF50' }} />;
               case 'in_progress':
               case 'in progress':
                    return <FiSettings className="shared-status-icon" style={{ color: '#FF9800' }} />;
               case 'maintenance':
                    return <FiHome className="shared-status-icon" style={{ color: '#F44336' }} />;
               case 'pending':
                    return <FiClock className="shared-status-icon" style={{ color: '#FF9800' }} />;
               default:
                    return <FiAlertCircle className="shared-status-icon" style={{ color: '#9E9E9E' }} />;
          }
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

     // Get available actions based on status
     const getAvailableActions = (request: MaintenanceRequestType) => {
          const status = request.status.toLowerCase();
          const actions = [];
          const room = request.room_info || roomInfo[request.room_id];

          if (status === 'pending') {
               actions.push({
                    type: 'start',
                    label: 'Start Maintenance',
                    icon: <FiSettings />,
                    color: 'orange',
                    description: 'Start maintenance and set room to Maintenance status'
               });
          } else if (status === 'in_progress' || status === 'in progress' || status === 'maintenance') {
               const hasTenant = room && room.user_id;
               const newStatus = hasTenant ? 'Occupied' : 'Available';

               actions.push({
                    type: 'complete',
                    label: 'Mark as Complete',
                    icon: <FiCheckCircle />,
                    color: 'green',
                    description: `Complete maintenance and set room to ${newStatus}`
               });
          }

          return actions;
     };

     // Action Modal Component
     const ActionModal = () => {
          if (!selectedRequest || !actionType) return null;

          const room = selectedRequest.room_info || roomInfo[selectedRequest.room_id];
          const hasTenant = room && room.user_id;
          const newRoomStatus = actionType === 'complete' ? (hasTenant ? 'Occupied' : 'Available') : 'Maintenance';

          const modalConfigs = {
               start: {
                    title: "Start Maintenance",
                    icon: <FiSettings />,
                    message: "Start maintenance for this request?",
                    details: [
                         "This will:",
                         "1. Mark maintenance request as 'In Progress'",
                         "2. Set room status to 'Maintenance' (room will be unavailable)"
                    ],
                    buttonText: "Start Maintenance",
                    buttonClass: "shared-btn-warning",
                    action: handleStartMaintenance
               },
               complete: {
                    title: "Complete Maintenance",
                    icon: <FiCheckCircle />,
                    message: "Mark this maintenance as completed?",
                    details: [
                         "This will:",
                         "1. Mark maintenance request as 'Completed'",
                         `2. Set room status to '${newRoomStatus}' (room will be ${hasTenant ? 'occupied by tenant' : 'available for rent'})`
                    ],
                    buttonText: "Complete Maintenance",
                    buttonClass: "shared-btn-primary",
                    action: handleCompleteMaintenance
               }
          };

          const config = modalConfigs[actionType];

          return (
               <div className="shared-modal-overlay">
                    <div className="shared-modal" style={{ maxWidth: '500px' }}>
                         <div className="shared-modal-header">
                              <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                   {config.icon} {config.title}
                              </h3>
                              <button
                                   className="shared-btn shared-btn-danger shared-btn-sm"
                                   onClick={() => setShowActionModal(false)}
                                   disabled={updating}
                              >
                                   <FiX />
                              </button>
                         </div>

                         <div className="shared-modal-body">
                              <div className="maintenance-request-details">
                                   <div className="request-detail-item">
                                        <span className="detail-label">Request ID:</span>
                                        <span className="detail-value">#{selectedRequest.id}</span>
                                   </div>
                                   <div className="request-detail-item">
                                        <span className="detail-label">Room:</span>
                                        <span className="detail-value">
                                             Room {selectedRequest.room_id}
                                             {room && ` (${room.room_number})`}
                                        </span>
                                   </div>
                                   <div className="request-detail-item">
                                        <span className="detail-label">Tenant:</span>
                                        <span className="detail-value">
                                             {selectedRequest.tenant_info ? (
                                                  <>
                                                       <FiUser style={{ marginRight: '5px' }} />
                                                       {selectedRequest.tenant_info.first_name} {selectedRequest.tenant_info.last_name}
                                                  </>
                                             ) : 'No tenant assigned'}
                                        </span>
                                   </div>
                                   <div className="request-detail-item">
                                        <span className="detail-label">Current Room Status:</span>
                                        <span className="detail-value">
                                             <span className={`shared-status-badge ${
                                                  room?.status === 'Available' ? 'shared-status-active' :
                                                       room?.status === 'Occupied' ? 'shared-status-inactive' :
                                                            room?.status === 'Maintenance' ? 'shared-status-danger' :
                                                                 'shared-status-pending'
                                             }`}>
                                                  {room?.status || 'Unknown'}
                                             </span>
                                        </span>
                                   </div>
                                   <div className="request-detail-item">
                                        <span className="detail-label">Request Status:</span>
                                        <span className="detail-value">
                                             <span className={`shared-status-badge ${
                                                  selectedRequest.status.toLowerCase() === 'completed' ? 'shared-status-active' :
                                                       selectedRequest.status.toLowerCase() === 'in_progress' ? 'shared-status-warning' :
                                                            selectedRequest.status.toLowerCase() === 'maintenance' ? 'shared-status-danger' :
                                                                 'shared-status-pending'
                                             }`}>
                                                  {selectedRequest.status}
                                             </span>
                                        </span>
                                   </div>
                                   <div className="request-detail-item">
                                        <span className="detail-label">Message:</span>
                                        <span className="detail-value">{selectedRequest.message}</span>
                                   </div>
                              </div>

                              <div className="action-confirmation">
                                   <h4>{config.message}</h4>
                                   <div className="action-details">
                                        {config.details.map((detail, index) => (
                                             <p key={index} className="detail-point">
                                                  {detail}
                                             </p>
                                        ))}
                                   </div>
                                   <div className="room-status-change">
                                        <strong>Room status will change to:</strong>
                                        <span className={`shared-status-badge ${newRoomStatus === 'Available' ? 'shared-status-active' : newRoomStatus === 'Occupied' ? 'shared-status-inactive' : 'shared-status-danger'}`}>
                                             {newRoomStatus}
                                        </span>
                                   </div>
                              </div>
                         </div>

                         <div className="shared-modal-footer">
                              <button
                                   className="shared-btn"
                                   onClick={() => setShowActionModal(false)}
                                   disabled={updating}
                              >
                                   Cancel
                              </button>
                              <button
                                   className={`shared-btn ${config.buttonClass}`}
                                   onClick={config.action}
                                   disabled={updating}
                              >
                                   {updating ? 'Processing...' : config.buttonText}
                              </button>
                         </div>
                    </div>
               </div>
          );
     };

     // Get room status badge
     const getRoomStatusBadge = (request: MaintenanceRequestType) => {
          const room = request.room_info || roomInfo[request.room_id];
          if (!room) return null;

          return (
               <span className={`shared-status-badge ${
                    room.status === 'Available' ? 'shared-status-active' :
                         room.status === 'Occupied' ? 'shared-status-inactive' :
                              room.status === 'Maintenance' ? 'shared-status-danger' :
                                   'shared-status-pending'
               }`}>
                    {room.status}
               </span>
          );
     };

     if (loading) return (
          <div className="dashboard-wrapper">
               <div className="shared-container">
                    <div className="shared-page-header">
                         <h1><FiTool /> Maintenance Requests</h1>
                    </div>
                    <div className="shared-empty-state">
                         <FiTool className="shared-empty-state-icon" />
                         <p className="shared-empty-state-text">Loading maintenance requests...</p>
                    </div>
               </div>
          </div>
     );

     if (error) return (
          <div className="dashboard-wrapper">
               <div className="shared-container">
                    <div className="shared-page-header">
                         <h1><FiTool /> Maintenance Requests</h1>
                    </div>
                    <div className="shared-empty-state">
                         <FiAlertCircle className="shared-empty-state-icon" style={{ color: '#F44336' }} />
                         <p className="shared-empty-state-text">Error: {error}</p>
                         <button
                              className="shared-btn shared-btn-primary"
                              onClick={fetchMaintenanceRequests}
                         >
                              Retry
                         </button>
                    </div>
               </div>
          </div>
     );

     return (
          <>
               {/* Action Modal */}
               {showActionModal && <ActionModal />}

               <div className="dashboard-wrapper">
                    <div className="shared-container">
                         {/* Page Header */}
                         <div className="shared-page-header">
                              <h1><FiTool className="shared-header-icon" /> Maintenance Requests</h1>
                         </div>

                         {/* Summary Cards */}
                         <div className="shared-cards-grid shared-grid-4">
                              <div className="shared-card card-blue">
                                   <div className="shared-card-content">
                                        <div className="shared-number-icon-container">
                                             <p className="shared-count-number">{requests.length}</p>
                                             <div className="shared-icon-container">
                                                  <FiTool className="shared-card-icon" />
                                             </div>
                                        </div>
                                        <h2 className="shared-card-title">Total Requests</h2>
                                   </div>
                              </div>

                              <div className="shared-card card-orange">
                                   <div className="shared-card-content">
                                        <div className="shared-number-icon-container">
                                             <p className="shared-count-number">
                                                  {requests.filter(req => req.status.toLowerCase() === 'pending').length}
                                             </p>
                                             <div className="shared-icon-container">
                                                  <FiClock className="shared-card-icon" />
                                             </div>
                                        </div>
                                        <h2 className="shared-card-title">Pending</h2>
                                   </div>
                              </div>

                              <div className="shared-card card-teal">
                                   <div className="shared-card-content">
                                        <div className="shared-number-icon-container">
                                             <p className="shared-count-number">
                                                  {requests.filter(req =>
                                                       req.status.toLowerCase() === 'in_progress' ||
                                                       req.status.toLowerCase() === 'in progress' ||
                                                       req.status.toLowerCase() === 'maintenance'
                                                  ).length}
                                             </p>
                                             <div className="shared-icon-container">
                                                  <FiSettings className="shared-card-icon" />
                                             </div>
                                        </div>
                                        <h2 className="shared-card-title">In Progress</h2>
                                   </div>
                              </div>

                              <div className="shared-card card-green">
                                   <div className="shared-card-content">
                                        <div className="shared-number-icon-container">
                                             <p className="shared-count-number">
                                                  {requests.filter(req => req.status.toLowerCase() === 'completed').length}
                                             </p>
                                             <div className="shared-icon-container">
                                                  <FiCheckCircle className="shared-card-icon" />
                                             </div>
                                        </div>
                                        <h2 className="shared-card-title">Completed</h2>
                                   </div>
                              </div>
                         </div>

                         {/* Maintenance Requests List */}
                         {requests.length === 0 ? (
                              <div className="shared-empty-state">
                                   <FiTool className="shared-empty-state-icon" />
                                   <p className="shared-empty-state-text">No maintenance requests found</p>
                                   <p style={{ color: '#666', fontSize: '0.9rem', marginTop: '10px' }}>
                                        When tenants submit maintenance requests, they'll appear here.
                                   </p>
                              </div>
                         ) : (
                              <div className="shared-table-container">
                                   <table className="shared-table">
                                        <thead>
                                        <tr>
                                             <th>ID</th>
                                             <th>Tenant</th>
                                             <th>Room</th>
                                             <th>Room Status</th>
                                             <th>Message</th>
                                             <th>Image</th>
                                             <th>Request Status</th>
                                             <th>Date Requested</th>
                                             <th>Actions</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {requests.map(req => {
                                             const isHighlighted = req.id === highlightedId;
                                             const availableActions = getAvailableActions(req);
                                             const room = req.room_info || roomInfo[req.room_id];

                                             return (
                                                  <tr
                                                       key={req.id}
                                                       className={isHighlighted ? 'shared-row-highlighted' : ''}
                                                  >
                                                       <td>#{req.id}</td>
                                                       <td>
                                                            {req.tenant_info ? (
                                                                 <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                                      {/* <FiUser size={12} /> */}
                                                                      <span>{req.tenant_info.first_name} {req.tenant_info.last_name}</span>
                                                                 </div>
                                                            ) : 'No tenant'}
                                                       </td>
                                                       <td>
                                                            {/* <strong>Room {req.room_id}</strong> */}
                                                            {room && ` ${room.room_number}`}
                                                       </td>
                                                       <td>
                                                            {getRoomStatusBadge(req)}
                                                       </td>
                                                       <td>
                                                            <div className="shared-message-cell">
                                                                 <p className="shared-message-text">{req.message}</p>
                                                            </div>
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
                                                                 <div className="shared-no-image">
                                                                      <FiImage className="shared-no-image-icon" />
                                                                      <span>No image</span>
                                                                 </div>
                                                            )}
                                                       </td>
                                                       <td>
                                                            <div className="shared-status-cell">
                                                                 {getStatusIcon(req.status)}
                                                                 <span className={`shared-status-badge ${
                                                                      req.status.toLowerCase() === 'completed' ? 'shared-status-active' :
                                                                           req.status.toLowerCase() === 'in_progress' || req.status.toLowerCase() === 'in progress' ? 'shared-status-warning' :
                                                                                req.status.toLowerCase() === 'maintenance' ? 'shared-status-danger' :
                                                                                     'shared-status-inactive'
                                                                 }`}>
                                                                      {req.status.replace('_', ' ').toUpperCase()}
                                                                 </span>
                                                            </div>
                                                       </td>
                                                       <td>{formatDate(req.created_at)}</td>
                                                       <td>
                                                            <div className="shared-action-buttons">
                                                                 {availableActions.length > 0 ? (
                                                                      <div className="action-buttons-container">
                                                                           {availableActions.map((action, index) => (
                                                                                <button
                                                                                     key={index}
                                                                                     className={`shared-btn shared-btn-sm ${
                                                                                          action.color === 'orange' ? 'shared-btn-warning' :
                                                                                               'shared-btn-primary'
                                                                                     }`}
                                                                                     onClick={() => openActionModal(req, action.type)}
                                                                                     style={{
                                                                                          marginBottom: '4px',
                                                                                          minWidth: '140px',
                                                                                          display: 'flex',
                                                                                          flexDirection: 'column',
                                                                                          alignItems: 'center',
                                                                                          gap: '2px'
                                                                                     }}
                                                                                     title={action.description}
                                                                                >
                                                                                     <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                                          {action.icon} {action.label}
                                                                                     </div>
                                                                                     <small style={{ fontSize: '0.7rem', opacity: 0.8 }}>
                                                                                          {action.description}
                                                                                     </small>
                                                                                </button>
                                                                           ))}
                                                                      </div>
                                                                 ) : (
                                                                      <span className="shared-status-badge shared-status-active">
                                                                           No actions available
                                                                      </span>
                                                                 )}
                                                            </div>
                                                       </td>
                                                  </tr>
                                             );
                                        })}
                                        </tbody>
                                   </table>
                              </div>
                         )}

                         {/* Highlighted Request Notification */}
                         {highlightedId > 0 && (
                              <div className="shared-notification">
                                   <FiAlertCircle />
                                   <span>You clicked on a maintenance request notification. It's highlighted below.</span>
                              </div>
                         )}
                    </div>
               </div>
          </>
     );
}