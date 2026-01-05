import React, { useEffect, useState } from "react";
import "../styles/sharedlayoutstyle.css";
import "../styles/sharedstyle.css";
import AddingRooms from "../components/AddingRooms";
import EditRoom from "../components/EditRoom";
import ViewRooms from "../components/ViewRooms";
import { FaHome, FaArrowRight } from "react-icons/fa";
import { FiHome, FiEye, FiTrash2, FiRefreshCw } from "react-icons/fi";

export default function Rooms() {
     const [boardingHouses, setBoardingHouses] = useState<any[]>([]);
     const [selectedHouse, setSelectedHouse] = useState<any>(null);
     const [showAddRoom, setShowAddRoom] = useState(false);
     const [editingRoom, setEditingRoom] = useState<any>(null);
     const [tenants, setTenants] = useState<any[]>([]);
     const [roomFilter, setRoomFilter] = useState<string | null>(null);
     const [showDeleteOptions, setShowDeleteOptions] = useState(false);
     const [roomToDelete, setRoomToDelete] = useState<any>(null);
     const [showRoomHistory, setShowRoomHistory] = useState(false);
     const [selectedRoomForHistory, setSelectedRoomForHistory] = useState<any>(null);

     // Pagination states
     const [currentPage, setCurrentPage] = useState(1);
     const roomsPerPage = 10;

     // Fetch all boarding houses
     useEffect(() => {
          async function fetchBoardingHouses() {
               try {
                    const res = await fetch("http://localhost:8000/boardinghouses");
                    const data = await res.json();
                    setBoardingHouses(data);
               } catch (err) {
                    console.error("Error fetching boarding houses:", err);
               }
          }
          fetchBoardingHouses();
     }, []);

     // Fetch all tenants
     useEffect(() => {
          async function fetchTenants() {
               try {
                    const res = await fetch("http://localhost:8000/tenants/");
                    const data = await res.json();
                    setTenants(data);
               } catch (err) {
                    console.error("Error fetching tenants:", err);
               }
          }
          fetchTenants();
     }, []);

     // Fetch rooms for a selected boarding house
     const fetchRooms = async (bh_id: number) => {
          try {
               const res = await fetch(`http://localhost:8000/rooms/${bh_id}`);
               const data = await res.json();
               setSelectedHouse((prev: any) => ({ ...prev, rooms: data }));
               setCurrentPage(1);
               setRoomFilter(null);
          } catch (err) {
               console.error("Error fetching rooms:", err);
               setSelectedHouse((prev: any) => ({ ...prev, rooms: [] }));
          }
     };

     const handleRoomUpdated = (updatedRoom: any) => {
          setSelectedHouse((prev: any) => ({
               ...prev,
               rooms: prev.rooms.map((r: any) =>
                    r.room_id === updatedRoom.room_id ? updatedRoom : r
               ),
          }));
          setEditingRoom(null);
     };

     // Handle soft delete (mark as Maintenance or Archived)
     const handleSoftDelete = async () => {
          if (!roomToDelete) return;

          try {
               const response = await fetch(
                    `http://localhost:8000/rooms/${roomToDelete.room_id}/status`,
                    {
                         method: "PATCH",
                         headers: {
                              "Content-Type": "application/json",
                         },
                         body: JSON.stringify({ 
                              status: "Archived", 
                              is_active: false 
                         })
                    }
               );

               if (response.ok) {
                    // Update room status in state
                    setSelectedHouse((prev: any) => ({
                         ...prev,
                         rooms: prev.rooms.map((r: any) =>
                              r.room_id === roomToDelete.room_id
                                   ? { 
                                        ...r, 
                                        status: "Archived",
                                        is_active: false 
                                   }
                                   : r
                         ),
                    }));
                    setShowDeleteOptions(false);
                    setRoomToDelete(null);
               }
          } catch (err) {
               console.error("Error soft deleting room:", err);
          }
     };

     // Handle hard delete (completely remove)
     const handleHardDelete = async () => {
          if (!roomToDelete) return;

          try {
               const response = await fetch(
                    `http://localhost:8000/rooms/${roomToDelete.room_id}`,
                    {
                         method: "DELETE",
                    }
               );

               if (response.ok) {
                    // Remove room from state
                    setSelectedHouse((prev: any) => ({
                         ...prev,
                         rooms: prev.rooms.filter(
                              (r: any) => r.room_id !== roomToDelete.room_id
                         ),
                    }));
                    setShowDeleteOptions(false);
                    setRoomToDelete(null);
               }
          } catch (err) {
               console.error("Error hard deleting room:", err);
          }
     };

     // Handle restore room (mark as Available)
     const handleRestoreRoom = async (room: any) => {
          try {
               const response = await fetch(
                    `http://localhost:8000/rooms/${room.room_id}/status`,
                    {
                         method: "PATCH",
                         headers: {
                              "Content-Type": "application/json",
                         },
                         body: JSON.stringify({ 
                              status: "Available", 
                              is_active: true 
                         })
                    }
               );

               if (response.ok) {
                    // Update room status in state
                    setSelectedHouse((prev: any) => ({
                         ...prev,
                         rooms: prev.rooms.map((r: any) =>
                              r.room_id === room.room_id
                                   ? { 
                                        ...r, 
                                        status: "Available",
                                        is_active: true 
                                   }
                                   : r
                         ),
                    }));
               }
          } catch (err) {
               console.error("Error restoring room:", err);
          }
     };

     // Show room history
     const handleViewRoomHistory = (room: any) => {
          setSelectedRoomForHistory(room);
          setShowRoomHistory(true);
     };

     // Apply filter BEFORE slicing for pagination
     const filteredRooms = selectedHouse?.rooms?.filter((r: any) => {
          // Exclude archived rooms from main view by default
          if (r.status === "Archived" && roomFilter !== "Archived") return false;
          
          return roomFilter ? r.status === roomFilter : r.status !== "Archived";
     }) || [];

     // Pagination Computation
     const indexOfLastRoom = currentPage * roomsPerPage;
     const indexOfFirstRoom = indexOfLastRoom - roomsPerPage;
     const currentRooms = filteredRooms.slice(indexOfFirstRoom, indexOfLastRoom);

     const totalPages = Math.ceil(filteredRooms.length / roomsPerPage) || 1;

     return (
          <>
               {/* Delete Options Modal */}
               {showDeleteOptions && roomToDelete && (
                    <div className="shared-modal-overlay">
                         <div className="shared-modal">
                              <div className="shared-modal-header">
                                   <h3>Delete Room - {roomToDelete.room_number}</h3>
                              </div>
                              <div className="shared-modal-body">
                                   <div className="delete-options-container">
                                        <div 
                                             className="delete-option-card"
                                             onClick={() => handleSoftDelete()}
                                        >
                                             <div className="delete-option-header">
                                                  <h4>Archive Room</h4>
                                                  <span className="soft-delete-badge">Recommended</span>
                                             </div>
                                             <p className="delete-option-description">
                                                  Mark room as archived. The room will be hidden from active listings but all data will be preserved.
                                             </p>
                                             <ul className="delete-option-features">
                                                  <li className="soft-delete-feature">Room status changed to "Archived"</li>
                                                  <li className="soft-delete-feature">All room data preserved</li>
                                                  <li className="soft-delete-feature">Can be restored to "Available" anytime</li>
                                                  <li className="soft-delete-feature">Maintains room history and records</li>
                                             </ul>
                                             <div className="delete-option-footer">
                                                  <button className="shared-btn shared-btn-warning">
                                                       Archive Room
                                                  </button>
                                             </div>
                                        </div>

                                        <div 
                                             className="delete-option-card delete-option-danger"
                                             onClick={() => handleHardDelete()}
                                        >
                                             <div className="delete-option-header">
                                                  <h4>Permanent Delete</h4>
                                                  <span className="hard-delete-badge">Dangerous</span>
                                             </div>
                                             <p className="delete-option-description">
                                                  Permanently delete room and all associated data. This action cannot be undone.
                                             </p>
                                             {roomToDelete.status === "Occupied" && (
                                                  <div className="alert alert-warning" style={{
                                                       backgroundColor: '#fff3cd',
                                                       border: '1px solid #ffc107',
                                                       borderRadius: '4px',
                                                       padding: '10px',
                                                       marginBottom: '15px'
                                                  }}>
                                                       <strong>⚠️ Warning:</strong> This room is currently occupied by a tenant.
                                                  </div>
                                             )}
                                             <ul className="delete-option-features">
                                                  <li className="hard-delete-feature">Room completely removed from system</li>
                                                  <li className="hard-delete-feature">All room data and history deleted</li>
                                                  <li className="hard-delete-feature">Cannot be recovered</li>
                                                  <li className="hard-delete-feature">Use only for test/duplicate rooms</li>
                                             </ul>
                                             <div className="delete-option-footer">
                                                  <button className="shared-btn shared-btn-danger">
                                                       Delete Permanently
                                                  </button>
                                             </div>
                                        </div>
                                   </div>
                              </div>
                              <div className="shared-modal-footer">
                                   <button
                                        className="shared-btn"
                                        onClick={() => {
                                             setShowDeleteOptions(false);
                                             setRoomToDelete(null);
                                        }}
                                   >
                                        Cancel
                                   </button>
                              </div>
                         </div>
                    </div>
               )}

               {/* Room History Modal */}
               {showRoomHistory && selectedRoomForHistory && (
                    <ViewRooms
                         room={selectedRoomForHistory}
                         tenants={tenants}
                         onClose={() => {
                              setShowRoomHistory(false);
                              setSelectedRoomForHistory(null);
                         }}
                    />
               )}

               <div className="dashboard-wrapper">
                    <div className="shared-container">
                         {!selectedHouse ? (
                              <div>
                                   <div className="shared-page-header">
                                        <h1>
                                             <FiHome className="shared-header-icon" /> Boarding House
                                        </h1>
                                        <p className="boarding-house-subtitle">
                                             Choose a boarding house to manage rooms
                                        </p>
                                   </div>
                                   <div className="shared-cards-grid">
                                        {boardingHouses.map((house) => (
                                             <div
                                                  className="shared-card card-blue"
                                                  key={house.bh_id}
                                                  onClick={() => {
                                                       setSelectedHouse(house);
                                                       fetchRooms(house.bh_id);
                                                  }}
                                                  style={{ cursor: "pointer" }}
                                             >
                                                  <div className="shared-card-content">
                                                       <div className="shared-number-icon-container">
                                                            <div className="shared-card-text-container">
                                                                 <h2 className="shared-roomcard-title">
                                                                      {house.bh_name} <br/>
                                                                      {house.location} &nbsp; <br/>

                                                                 </h2>
                                                            </div>
                                                            <div className="shared-icon-container">
                                                                 <FaHome className="shared-card-icon" />
                                                            </div>

                                                       </div>
                                                       <p className="shared-card-subtitle">
                                                            Click to view and manage rooms
                                                       </p>
                                                  </div>
                                             </div>
                                        ))}

                                        {boardingHouses.length === 0 && (
                                             <div className="shared-empty-state">
                                                  <p>No boarding houses available. Please add one first.</p>
                                             </div>
                                        )}
                                   </div>
                              </div>
                         ) : (
                              <div>
                                   {/* Fixed Header with proper button sizing */}
                                   <div className="shared-page-header-flex">
                                        <div className="shared-header-content">
                                             <button
                                                  className="shared-btn"
                                                  onClick={() => setSelectedHouse(null)}
                                                  style={{
                                                       padding: "8px 20px",
                                                       display: "flex",
                                                       alignItems: "center",
                                                       gap: "8px"
                                                  }}
                                             >
                                                  <FaArrowRight style={{ transform: "rotate(180deg)" }} />
                                                  Back
                                             </button>
                                             <div>
                                                  <h1 style={{
                                                       margin: "0",
                                                       fontSize: "24px",
                                                       fontWeight: "600",
                                                       color: "#333"
                                                  }}>
                                                       {selectedHouse.bh_name}
                                                  </h1>
                                             </div>
                                        </div>
                                        <button
                                             className="shared-btn shared-btn-primary"
                                             onClick={() => {
                                                  setShowAddRoom(true);
                                                  setEditingRoom(null);
                                             }}
                                             style={{
                                                  padding: "10px 24px",
                                                  fontSize: "16px",
                                                  fontWeight: "500"
                                             }}
                                        >
                                             Add Room
                                        </button>
                                   </div>

                                   {/* Status Cards - Added Archived filter */}
                                   <div
                                        className="shared-cards-grid shared-grid-5"
                                        style={{ marginTop: "30px" }}
                                   >
                                        <div
                                             className={`shared-card card-green ${
                                                  !roomFilter ? "active-filter" : ""
                                             }`}
                                             onClick={() => setRoomFilter(null)}
                                             style={{ cursor: "pointer" }}
                                        >
                                             <div className="shared-card-content">
                                                  <div className="shared-number-icon-container">
                                                       <p className="shared-count-number">
                                                            {selectedHouse.rooms ? 
                                                                 selectedHouse.rooms.filter((r: any) => r.status !== "Archived").length 
                                                                 : 0}
                                                       </p>
                                                  </div>
                                                  <h2 className="shared-roomcard-title">Active Rooms</h2>
                                             </div>
                                        </div>

                                        <div
                                             className={`shared-card card-blue ${
                                                  roomFilter === "Available" ? "active-filter" : ""
                                             }`}
                                             onClick={() => setRoomFilter("Available")}
                                             style={{ cursor: "pointer" }}
                                        >
                                             <div className="shared-card-content">
                                                  <div className="shared-number-icon-container">
                                                       <p className="shared-count-number">
                                                            {selectedHouse.rooms
                                                                 ? selectedHouse.rooms.filter(
                                                                      (r: any) => r.status === "Available"
                                                                 ).length
                                                                 : 0}
                                                       </p>
                                                  </div>
                                                  <h2 className="shared-roomcard-title">Available</h2>
                                             </div>
                                        </div>

                                        <div
                                             className={`shared-card card-orange ${
                                                  roomFilter === "Occupied" ? "active-filter" : ""
                                             }`}
                                             onClick={() => setRoomFilter("Occupied")}
                                             style={{ cursor: "pointer" }}
                                        >
                                             <div className="shared-card-content">
                                                  <div className="shared-number-icon-container">
                                                       <p className="shared-count-number">
                                                            {selectedHouse.rooms
                                                                 ? selectedHouse.rooms.filter(
                                                                      (r: any) => r.status === "Occupied"
                                                                 ).length
                                                                 : 0}
                                                       </p>
                                                  </div>
                                                  <h2 className="shared-roomcard-title">Occupied</h2>
                                             </div>
                                        </div>

                                        <div
                                             className={`shared-card card-red ${
                                                  roomFilter === "Maintenance" ? "active-filter" : ""
                                             }`}
                                             onClick={() => setRoomFilter("Maintenance")}
                                             style={{ cursor: "pointer" }}
                                        >
                                             <div className="shared-card-content">
                                                  <div className="shared-number-icon-container">
                                                       <p className="shared-count-number">
                                                            {selectedHouse.rooms
                                                                 ? selectedHouse.rooms.filter(
                                                                      (r: any) => r.status === "Maintenance"
                                                                 ).length
                                                                 : 0}
                                                       </p>
                                                  </div>
                                                  <h2 className="shared-roomcard-title">Maintenance</h2>
                                             </div>
                                        </div>

                                        <div
                                             className={`shared-card card-purple ${
                                                  roomFilter === "Archived" ? "active-filter" : ""
                                             }`}
                                             onClick={() => setRoomFilter("Archived")}
                                             style={{ cursor: "pointer" }}
                                        >
                                             <div className="shared-card-content">
                                                  <div className="shared-number-icon-container">
                                                       <p className="shared-count-number">
                                                            {selectedHouse.rooms
                                                                 ? selectedHouse.rooms.filter(
                                                                      (r: any) => r.status === "Archived"
                                                                 ).length
                                                                 : 0}
                                                       </p>
                                                  </div>
                                                  <h2 className="shared-roomcard-title">Archived</h2>
                                             </div>
                                        </div>
                                   </div>

                                   {/* Add Room Form */}
                                   {showAddRoom && !editingRoom && (
                                        <AddingRooms
                                             bhId={selectedHouse.bh_id}
                                             onCancel={() => setShowAddRoom(false)}
                                             onRoomAdded={(newRoom: any) =>
                                                  setSelectedHouse((prev: any) => ({
                                                       ...prev,
                                                       rooms: [...(prev.rooms || []), newRoom],
                                                  }))
                                             }
                                        />
                                   )}

                                   {/* Edit Room Form */}
                                   {editingRoom && !showAddRoom && (
                                        <EditRoom
                                             room={editingRoom}
                                             rooms={selectedHouse.rooms}
                                             tenants={tenants}
                                             onCancel={() => setEditingRoom(null)}
                                             onRoomUpdated={handleRoomUpdated}
                                        />
                                   )}

                                   {/* Rooms Table - Updated with View button */}
                                   <div className="shared-table-container" style={{ marginTop: "30px" }}>
                                        <table className="shared-table">
                                             <thead>
                                                  <tr>
                                                       <th>Room ID</th>
                                                       <th>Room Number</th>
                                                       <th>Tenant Name</th>
                                                       <th>Status</th>
                                                       <th>Actions</th>
                                                  </tr>
                                             </thead>
                                             <tbody>
                                                  {currentRooms.length > 0 ? (
                                                       currentRooms.map((room: any) => (
                                                            <tr key={room.room_id}>
                                                                 <td>{room.room_id}</td>
                                                                 <td>{room.room_number}</td>
                                                                 <td>
                                                                      {room.user_id
                                                                           ? tenants.find((t) => t.user_id === room.user_id)
                                                                                ?.first_name +
                                                                           " " +
                                                                           tenants.find((t) => t.user_id === room.user_id)
                                                                                ?.last_name
                                                                           : "No tenant assigned"}
                                                                 </td>
                                                                 <td>
                                                                      <span
                                                                           className={`shared-status-badge ${
                                                                                room.status === "Available"
                                                                                     ? "shared-status-active"
                                                                                     : room.status === "Occupied"
                                                                                          ? "shared-status-inactive"
                                                                                          : room.status === "Maintenance"
                                                                                               ? "shared-status-pending"
                                                                                               : "shared-status-archived"
                                                                           }`}
                                                                      >
                                                                           {room.status}
                                                                      </span>
                                                                 </td>
                                                                 <td>
                                                                      <div
                                                                           className="shared-action-buttons"
                                                                           style={{
                                                                                display: "flex",
                                                                                gap: "8px",
                                                                                justifyContent: "flex-start"
                                                                           }}
                                                                      >
                                                                           <button
                                                                                className="shared-btn shared-btn-secondary shared-btn-sm"
                                                                                onClick={() => handleViewRoomHistory(room)}
                                                                                style={{
                                                                                     padding: "6px 16px",
                                                                                     fontSize: "14px",
                                                                                     minWidth: "70px",
                                                                                     display: "flex",
                                                                                     alignItems: "center",
                                                                                     gap: "4px"
                                                                                }}
                                                                                title="View room history"
                                                                           >
                                                                                <FiEye size={14} />
                                                                                View
                                                                           </button>
                                                                           {room.status !== "Archived" && (
                                                                                <button
                                                                                     className="shared-btn shared-btn-edit shared-btn-sm"
                                                                                     onClick={() => {
                                                                                          setEditingRoom(room);
                                                                                          setShowAddRoom(false);
                                                                                     }}
                                                                                     style={{
                                                                                          padding: "6px 16px",
                                                                                          fontSize: "14px",
                                                                                          minWidth: "70px"
                                                                                     }}
                                                                                >
                                                                                     Edit
                                                                                </button>
                                                                           )}
                                                                           {room.status === "Archived" ? (
                                                                                <button
                                                                                     className="shared-btn shared-btn-success shared-btn-sm"
                                                                                     onClick={() => handleRestoreRoom(room)}
                                                                                     style={{
                                                                                          padding: "6px 16px",
                                                                                          fontSize: "14px",
                                                                                          display: "flex",
                                                                                          alignItems: "center",
                                                                                          gap: "4px"
                                                                                     }}
                                                                                     title="Restore room to Available status"
                                                                                >
                                                                                     <FiRefreshCw size={14} />
                                                                                     Restore
                                                                                </button>
                                                                           ) : (
                                                                                <button
                                                                                     className="shared-btn shared-btn-danger shared-btn-sm"
                                                                                     onClick={() => {
                                                                                          setRoomToDelete(room);
                                                                                          setShowDeleteOptions(true);
                                                                                     }}
                                                                                     style={{
                                                                                          padding: "6px 16px",
                                                                                          fontSize: "14px",
                                                                                          minWidth: "70px"
                                                                                     }}
                                                                                >
                                                                                     <FiTrash2 size={14} />
                                                                                     Delete
                                                                                </button>
                                                                           )}
                                                                      </div>
                                                                 </td>
                                                            </tr>
                                                       ))
                                                  ) : (
                                                       <tr>
                                                            <td colSpan={5} style={{ textAlign: "center", padding: "40px" }}>
                                                                 {roomFilter === "Archived" 
                                                                      ? "No archived rooms found" 
                                                                      : "No rooms found"}
                                                            </td>
                                                       </tr>
                                                  )}
                                             </tbody>
                                        </table>
                                   </div>

                                   {/* Pagination Controls */}
                                   {filteredRooms.length > roomsPerPage && (
                                        <div className="shared-pagination">
                                             <div className="shared-pagination-info">
                                                  Showing {indexOfFirstRoom + 1} to{" "}
                                                  {Math.min(indexOfLastRoom, filteredRooms.length)} of{" "}
                                                  {filteredRooms.length} rooms
                                             </div>
                                             <div className="shared-pagination-controls">
                                                  <button
                                                       className="shared-btn"
                                                       disabled={currentPage === 1}
                                                       onClick={() => setCurrentPage((prev) => prev - 1)}
                                                  >
                                                       Previous
                                                  </button>

                                                  <span style={{ margin: "0 12px" }}>
                                                       Page {currentPage} / {totalPages}
                                                  </span>

                                                  <button
                                                       className="shared-btn shared-btn-secondary"
                                                       disabled={currentPage === totalPages}
                                                       onClick={() => setCurrentPage((prev) => prev + 1)}
                                                  >
                                                       Next
                                                  </button>
                                             </div>
                                        </div>
                                   )}
                              </div>
                         )}
                    </div>
               </div>

   
          </>
     );
}