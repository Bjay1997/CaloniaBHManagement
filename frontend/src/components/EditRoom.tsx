import React, { useState, useRef, useEffect } from "react";
import { FiHome, FiUser, FiSearch, FiCheck, FiX, FiChevronDown, FiDollarSign } from "react-icons/fi";
import "../styles/sharemodal.css";

interface TenantType {
     user_id: number;
     first_name: string;
     last_name: string;
     status: string; // Added status field to filter blacklisted tenants
}

interface RoomType {
     room_id: number;
     room_number: string;
     status: string;
     user_id?: number | null;
     deposit_id?: number | null;
}

interface DepositType {
     deposit_id: number;
     room_id: number;
     tenant_id: number;
     amount: number;
     paid_date: string;
     refund_date: string | null;
     refund_amount: number | null;
     status: 'active' | 'refunded' | 'forfeited';
     created_at: string;
     updated_at: string;
}

interface Props {
     room: RoomType;
     tenants: TenantType[];
     rooms: RoomType[];
     onCancel: () => void;
     onRoomUpdated: (updatedRoom: RoomType) => void;
}

export default function EditRoom({ room, tenants, rooms, onCancel, onRoomUpdated }: Props) {
     const [roomNumber, setRoomNumber] = useState(room.room_number);
     const [selectedTenant, setSelectedTenant] = useState<number | "">(room.user_id || "");
     const [depositAmount, setDepositAmount] = useState<number>(1600);
     const [searchTerm, setSearchTerm] = useState("");
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState("");
     const [showSearchDropdown, setShowSearchDropdown] = useState(false);
     const [showTenantDropdown, setShowTenantDropdown] = useState(false);
     const [existingDeposit, setExistingDeposit] = useState<DepositType | null>(null);

     const searchDropdownRef = useRef<HTMLDivElement>(null);
     const searchRef = useRef<HTMLDivElement>(null);
     const tenantDropdownRef = useRef<HTMLDivElement>(null);
     const tenantRef = useRef<HTMLDivElement>(null);

     // Fetch existing deposit on component mount
     useEffect(() => {
          if (room.deposit_id) {
               fetchExistingDeposit();
          }
     }, [room.deposit_id]);

     // Close dropdowns when clicking outside
     useEffect(() => {
          const handleClickOutside = (event: MouseEvent) => {
               if (
                    searchDropdownRef.current &&
                    !searchDropdownRef.current.contains(event.target as Node) &&
                    searchRef.current &&
                    !searchRef.current.contains(event.target as Node)
               ) {
                    setShowSearchDropdown(false);
               }

               if (
                    tenantDropdownRef.current &&
                    !tenantDropdownRef.current.contains(event.target as Node) &&
                    tenantRef.current &&
                    !tenantRef.current.contains(event.target as Node)
               ) {
                    setShowTenantDropdown(false);
               }
          };

          document.addEventListener("mousedown", handleClickOutside);
          return () => document.removeEventListener("mousedown", handleClickOutside);
     }, []);

     // Fetch existing deposit
     const fetchExistingDeposit = async () => {
          try {
               const res = await fetch(`http://localhost:8000/deposits/${room.deposit_id}`);
               if (res.ok) {
                    const depositData = await res.json();
                    if (depositData) {
                         setExistingDeposit(depositData);
                    }
               }
          } catch (err) {
               console.error("Failed to fetch deposit:", err);
          }
     };

     // Collect ALL IDs assigned to ANY room (except current room)
     const assignedTenantIds = rooms
          .filter(r => r.user_id != null && r.room_id !== room.room_id) // Exclude current room's tenant
          .map(r => String(r.user_id));

     // Filter available tenants - only show active tenants (not blacklisted or inactive)
     const availableTenants = tenants.filter(t => {
          // Only show active tenants (not blacklisted or inactive)
          if (t.status !== 'active') return false;
          
          // Allow current tenant even if assigned elsewhere (they're already in this room)
          if (t.user_id === room.user_id) return true;
          
          // Don't show tenants already assigned to other rooms
          return !assignedTenantIds.includes(String(t.user_id));
     });

     // Search Logic
     const filteredTenants = searchTerm
          ? availableTenants.filter(t =>
               `${t.first_name} ${t.last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
          )
          : availableTenants;

     const handleSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          setLoading(true);
          setError("");

          try {
               // Ask what to do with deposit if tenant is being removed
               let depositAction = 'default';

               if (room.user_id && selectedTenant === "") {
                    // Tenant is being removed
                    const response = await new Promise<string>((resolve) => {
                         const modal = window.confirm(
                              `What should happen to the deposit?\n\n` +
                              `Click OK to refund deposit (normal move-out)\n` +
                              `Click Cancel to forfeit deposit (contract violation)`
                         );
                         resolve(modal ? 'refund' : 'forfeit');
                    });
                    depositAction = response;
               } else if (room.user_id && room.user_id !== selectedTenant) {
                    // Tenant is being replaced
                    depositAction = 'refund'; // Default to refund when replacing tenant
               }

               // Prepare room update data
               const roomData: any = {
                    room_number: roomNumber,
                    user_id: selectedTenant === "" ? 0 : selectedTenant,
                    deposit_amount: 1600,
                    deposit_action: depositAction,
               };

               // Update room
               const roomRes = await fetch(`http://localhost:8000/rooms/${room.room_id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(roomData),
               });

               if (!roomRes.ok) {
                    const errData = await roomRes.json();
                    throw new Error(errData.detail || "Failed to update room");
               }

               const updatedRoom = await roomRes.json();

               // Show success message
               if (selectedTenant === "") {
                    const previousTenant = tenants.find(t => t.user_id === room.user_id);
                    const tenantName = previousTenant
                         ? `${previousTenant.first_name} ${previousTenant.last_name}`
                         : "Tenant";

                    if (depositAction === 'refund') {
                         alert(`${tenantName} has been removed from the room. Their deposit has been marked for refund.`);
                    } else {
                         alert(`${tenantName} has been removed from the room. Their deposit has been forfeited.`);
                    }
               } else if (room.user_id && room.user_id !== selectedTenant) {
                    const oldTenant = tenants.find(t => t.user_id === room.user_id);
                    const newTenant = tenants.find(t => t.user_id === selectedTenant);
                    const oldTenantName = oldTenant
                         ? `${oldTenant.first_name} ${oldTenant.last_name}`
                         : "Previous tenant";
                    const newTenantName = newTenant
                         ? `${newTenant.first_name} ${newTenant.last_name}`
                         : "New tenant";

                    alert(`${oldTenantName} has been replaced by ${newTenantName}. The previous deposit has been refunded and a new deposit created.`);
               } else {
                    alert("Room has been updated successfully.");
               }

               onRoomUpdated(updatedRoom);
          } catch (err: any) {
               setError(err.message || "Failed to update room");
          } finally {
               setLoading(false);
          }
     };

     const getRoomStatus = () => {
          if (selectedTenant === "") return "Available";
          return "Occupied";
     };

     const handleTenantSelect = (tenantId: number, firstName: string, lastName: string) => {
          setSelectedTenant(tenantId);
          setSearchTerm(`${firstName} ${lastName}`);
          setShowSearchDropdown(false);
          setShowTenantDropdown(false);
          setDepositAmount(1600);
     };

     const handleSearchChange = (value: string) => {
          setSearchTerm(value);
          if (value.trim()) {
               setShowSearchDropdown(true);
          } else {
               setShowSearchDropdown(false);
          }
     };

     const handleClearSearch = () => {
          setSearchTerm("");
          setShowSearchDropdown(false);
     };

     const handleClearSelection = () => {
          setSelectedTenant("");
          setSearchTerm("");
          setShowTenantDropdown(false);
          setShowSearchDropdown(false);
          setDepositAmount(1600);
          setExistingDeposit(null);
     };

     // Get selected tenant name
     const getSelectedTenantName = () => {
          if (!selectedTenant) return "";
          const tenant = tenants.find(t => t.user_id === selectedTenant);
          return tenant ? `${tenant.first_name} ${tenant.last_name}` : "";
     };

     // Get selected tenant status
     const getSelectedTenantStatus = () => {
          if (!selectedTenant) return "";
          const tenant = tenants.find(t => t.user_id === selectedTenant);
          return tenant ? tenant.status : "";
     };

     // Toggle tenant dropdown
     const toggleTenantDropdown = () => {
          setShowTenantDropdown(!showTenantDropdown);
          setShowSearchDropdown(false);
     };

     // Format date for display
     const formatDate = (dateString: string) => {
          if (!dateString) return "";
          const date = new Date(dateString);
          return date.toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'short',
               day: 'numeric'
          });
     };

     // Check if deposit has been paid
     const isDepositPaid = () => {
          return existingDeposit && existingDeposit.status === 'active' && existingDeposit.paid_date;
     };

     // Get count of active vs blacklisted tenants
     const getTenantStats = () => {
          const activeTenantsCount = tenants.filter(t => t.status === 'active').length;
          const blacklistedTenantsCount = tenants.filter(t => t.status === 'blacklisted').length;
          const inactiveTenantsCount = tenants.filter(t => t.status === 'inactive').length;
          
          return {
               active: activeTenantsCount,
               blacklisted: blacklistedTenantsCount,
               inactive: inactiveTenantsCount,
               total: tenants.length
          };
     };

     const tenantStats = getTenantStats();

     return (
          <div className="shared-modal-overlay">
               <div className="shared-modal-container shared-modal-container-md">
                    <div className="shared-modal-header-edittenant">
                         <div className="shared-modal-header-content">
                              <FiHome className="shared-modal-header-icon" />
                              <div>
                                   <h2>Edit Room</h2>
                                   <p className="shared-modal-subtitle">
                                        Update room information and assign active tenants only
                                   </p>
                              </div>
                         </div>
                         <button className="shared-modal-close-btn" onClick={onCancel}>
                              <FiX />
                         </button>
                    </div>

                    {error && (
                         <div className="shared-modal-error">
                              <span>{error}</span>
                         </div>
                    )}

                    <form onSubmit={handleSubmit} className="shared-modal-form">
                         <div className="shared-modal-form-grid">
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiHome className="shared-form-label-icon" />
                                        Room Number
                                   </label>
                                   <input
                                        type="text"
                                        value={roomNumber}
                                        onChange={(e) => setRoomNumber(e.target.value)}
                                        required
                                        className="shared-form-input"
                                        placeholder="Enter room number"
                                   />
                                   <p className="shared-form-help-text">
                                        Current: <strong>{room.room_number}</strong>
                                   </p>
                              </div>

                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiUser className="shared-form-label-icon" />
                                        Current Status
                                   </label>
                                   <div className={`shared-status-tag ${
                                        getRoomStatus() === "Available" ? "shared-status-active" : "shared-status-inactive"
                                   }`}>
                                        {getRoomStatus()}
                                   </div>
                                   <p className="shared-form-help-text">
                                        Status updates based on tenant assignment
                                   </p>
                              </div>

                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiDollarSign className="shared-form-label-icon" />
                                        Security Deposit (₱)
                                   </label>
                                   <div className="shared-form-input-currency">
                                        <input
                                             type="number"
                                             value={depositAmount}
                                             readOnly
                                             className="shared-form-input"
                                             disabled={selectedTenant === ""}
                                             required={selectedTenant !== ""}
                                        />
                                   </div>
                                   <p className="shared-form-help-text">
                                        {selectedTenant === ""
                                             ? "Fixed security deposit of ₱1,600 applied when assigning tenant"
                                             : `Fixed Security Deposit: ₱${depositAmount.toLocaleString()}`
                                        }
                                        {existingDeposit?.paid_date && (
                                             <span> | Paid on: {formatDate(existingDeposit.paid_date)}</span>
                                        )}
                                   </p>
                              </div>

                             

                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiSearch className="shared-form-label-icon" />
                                        Search Tenant
                                   </label>
                                   <div className="relative" ref={searchRef}>
                                        <div className="search-input-container">
                                             <input
                                                  type="text"
                                                  placeholder="Search active tenant by name..."
                                                  value={searchTerm}
                                                  onChange={(e) => handleSearchChange(e.target.value)}
                                                  onFocus={() => searchTerm.trim() && setShowSearchDropdown(true)}
                                                  className="shared-form-input pr-10"
                                             />
                                             {searchTerm && (
                                                  <button
                                                       type="button"
                                                       onClick={handleClearSearch}
                                                       className="search-clear-btn"
                                                       title="Clear search"
                                                  >
                                                       <FiX size={16} />
                                                  </button>
                                             )}
                                        </div>

                                        {showSearchDropdown && searchTerm && (
                                             <div
                                                  ref={searchDropdownRef}
                                                  className="tenant-search-dropdown"
                                             >
                                                  {filteredTenants.length > 0 ? (
                                                       <>
                                                            <div className="dropdown-header">
                                                                 <span className="dropdown-title">Search Results (Active Only)</span>
                                                                 <span className="dropdown-count">{filteredTenants.length} found</span>
                                                            </div>
                                                            <div className="dropdown-list">
                                                                 {filteredTenants.map((tenant) => (
                                                                      <div
                                                                           key={tenant.user_id}
                                                                           className={`dropdown-item ${
                                                                                selectedTenant === tenant.user_id ? "dropdown-item-selected" : ""
                                                                           }`}
                                                                           onClick={() => handleTenantSelect(
                                                                                tenant.user_id,
                                                                                tenant.first_name,
                                                                                tenant.last_name
                                                                           )}
                                                                      >
                                                                           <div className="dropdown-item-content">
                                                                <span className="dropdown-item-name">
                                                                    {tenant.first_name} {tenant.last_name}
                                                                </span>
                                                                                {tenant.user_id === room.user_id && (
                                                                                     <span className="dropdown-item-badge">Current</span>
                                                                                )}
                                                                           </div>
                                                                      </div>
                                                                 ))}
                                                            </div>
                                                       </>
                                                  ) : (
                                                       <div className="dropdown-empty">
                                                            <span className="dropdown-empty-text">
                                                                 No active tenants found matching "{searchTerm}"
                                                            </span>
                                                            <span className="dropdown-empty-subtext">
                                                                 Try another name or check if tenant is blacklisted
                                                            </span>
                                                       </div>
                                                  )}
                                             </div>
                                        )}
                                   </div>
                                   <p className="shared-form-help-text">
                                        Search for active tenants only (blacklisted tenants are hidden)
                                   </p>
                              </div>

                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiUser className="shared-form-label-icon" />
                                        Select Tenant
                                   </label>
                                   <div className="relative" ref={tenantRef}>
                                        <div
                                             className="tenant-select-display"
                                             onClick={toggleTenantDropdown}
                                        >
                                             {selectedTenant ? (
                                                  <div className="selected-tenant-info">
                                                       <div className="selected-tenant-details">
                                                            <span className="selected-tenant-name">
                                                                 {getSelectedTenantName()}
                                                            </span>
                                                     
                                                       </div>
                                                       <div className="selected-tenant-actions">
                                                            <button
                                                                 type="button"
                                                                 onClick={(e) => {
                                                                      e.stopPropagation();
                                                                      handleClearSelection();
                                                                 }}
                                                                 className="tenant-clear-btn"
                                                                 title="Remove tenant"
                                                            >
                                                                 <FiX size={14} />
                                                            </button>
                                                            <FiChevronDown className={`dropdown-chevron ${showTenantDropdown ? 'rotate-180' : ''}`} />
                                                       </div>
                                                  </div>
                                             ) : (
                                                  <div className="no-tenant-selected">
                                                       <span>Click to select an active tenant...</span>
                                                       <FiChevronDown className={`dropdown-chevron ${showTenantDropdown ? 'rotate-180' : ''}`} />
                                                  </div>
                                             )}
                                        </div>

                                        {showTenantDropdown && (
                                             <div
                                                  ref={tenantDropdownRef}
                                                  className="tenant-select-dropdown"
                                             >
                                                  <div className="dropdown-header">
                                                       <span className="dropdown-title">Available Active Tenants</span>
                                                       <span className="dropdown-count">{availableTenants.length} available</span>
                                                  </div>
                                                  <div className="dropdown-list">
                                                       <div
                                                            className={`dropdown-item ${selectedTenant === "" ? "dropdown-item-selected" : ""}`}
                                                            onClick={() => {
                                                                 setSelectedTenant("");
                                                                 setSearchTerm("");
                                                                 setShowTenantDropdown(false);
                                                                 setDepositAmount(1600);
                                                            }}
                                                       >
                                                            <div className="dropdown-item-content">
                                                                <span className="dropdown-item-name">
                                                                    No tenant (Room Available)
                                                                </span>
                                                            </div>
                                                       </div>
                                                       {availableTenants.map((tenant) => (
                                                            <div
                                                                 key={tenant.user_id}
                                                                 className={`dropdown-item ${
                                                                      selectedTenant === tenant.user_id ? "dropdown-item-selected" : ""
                                                                 }`}
                                                                 onClick={() => handleTenantSelect(
                                                                      tenant.user_id,
                                                                      tenant.first_name,
                                                                      tenant.last_name
                                                                 )}
                                                            >
                                                                 <div className="dropdown-item-content">
                                                                      <div className="dropdown-item-main">
                                                                           <span className="dropdown-item-name">
                                                                                {tenant.first_name} {tenant.last_name}
                                                                           </span>
                                                                           {tenant.user_id === room.user_id && (
                                                                                <span className="dropdown-item-badge">Current</span>
                                                                           )}
                                                                      </div>
                                                                
                                                                 </div>
                                                            </div>
                                                       ))}
                                                  </div>
                                              
                                             </div>
                                        )}
                                   </div>
                                   <p className="shared-form-help-text">
                                        {selectedTenant === ""
                                             ? "Room will be marked as Available"
                                             : "Room will be marked as Occupied by active tenant"}
                                   </p>
                              </div>
                         </div>

                         <div className="shared-modal-info">
                              <div className="shared-status-info">
                                   <span className="shared-status-tag">
                                        Room ID: {room.room_id}
                                   </span>
                                   <span className={`shared-status-tag ${
                                        getRoomStatus() === "Available" ? "shared-status-active" : "shared-status-inactive"
                                   }`}>
                                        Status: {getRoomStatus()}
                                   </span>
                                   <span className="shared-status-tag">
                                        Tenant: {selectedTenant === "" ? "None" : getSelectedTenantName()}
                                   </span>
                                   {selectedTenant !== "" && depositAmount > 0 && (
                                        <span className={`shared-status-tag ${
                                             isDepositPaid() ? "shared-status-active" : "shared-status-pending"
                                        }`}>
                                             Deposit: ₱{depositAmount.toLocaleString()}
                                             {isDepositPaid() ? " ✓" : " ⏰"}
                                        </span>
                                   )}
                                   {selectedTenant !== "" && (
                                        <span className="shared-status-tag tenant-status-active">
                                             Tenant Status: Active
                                        </span>
                                   )}
                              </div>
                         </div>

                         <div className="shared-modal-actions">
                              <button
                                   type="button"
                                   onClick={onCancel}
                                   className="shared-btn"
                              >
                                   Cancel
                              </button>
                              <button
                                   type="submit"
                                   disabled={loading}
                                   className="shared-btn edit-tenant-btn"
                              >
                                   {loading ? (
                                        <>
                                             <span className="shared-btn-loading"></span>
                                             Updating...
                                        </>
                                   ) : (
                                        <>
                                             <FiCheck className="shared-btn-icon" />
                                             Update Room
                                        </>
                                   )}
                              </button>
                         </div>
                    </form>
               </div>
          </div>
     );
}

