import React, { useState } from "react";
import { FaBed } from "react-icons/fa";
import { FiPlus, FiX, FiHome } from "react-icons/fi";
import "../styles/sharemodal.css";

interface AddingRoomsProps {
     bhId: number;
     onCancel: () => void;
     onRoomAdded: (room: any) => void;
}

export default function AddingRooms({ bhId, onCancel, onRoomAdded }: AddingRoomsProps) {
     const [roomNumber, setRoomNumber] = useState("");
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState("");
     const [validationError, setValidationError] = useState("");

     // Validation function to check if input is a valid number and doesn't start with 0
     const isValidNumber = (value: string): boolean => {
          // Check if it's a non-empty string that contains only digits
          if (!/^\d+$/.test(value) || value === "") {
               return false;
          }

          // Check if it doesn't start with 0
          if (value.startsWith('0')) {
               return false;
          }

          // Additional check: number must be greater than 0
          const numValue = parseInt(value, 10);
          return numValue > 0;
     };

     const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const value = e.target.value;

          // Clear validation error when user starts typing
          if (validationError) {
               setValidationError("");
          }

          // Allow empty input (for backspace/delete)
          if (value === "") {
               setRoomNumber("");
               return;
          }

          // Only set the state if the value is numeric
          if (/^\d*$/.test(value)) {
               // Check if it starts with 0 (and is not just "0")
               if (value.length === 1 && value === "0") {
                    setValidationError("Room number cannot be 0");
                    setRoomNumber(value);
               } else if (value.length > 1 && value.startsWith('0')) {
                    setValidationError("Room number cannot start with 0");
                    setRoomNumber(value);
               } else if (value.length === 1 && parseInt(value, 10) > 0) {
                    // Single digit starting with 1-9
                    setRoomNumber(value);
               } else if (value.length > 1 && /^[1-9]\d*$/.test(value)) {
                    // Multiple digits starting with 1-9
                    setRoomNumber(value);
               } else {
                    // For any other numeric input that's valid
                    setRoomNumber(value);
               }
          } else {
               // Show validation error for non-numeric input
               setValidationError("Room number must contain only digits (0-9)");
          }
     };

     const handleSubmit = async (e: React.FormEvent) => {
          e.preventDefault();

          // Validate before submitting
          if (!roomNumber.trim()) {
               setValidationError("Please enter a room number");
               return;
          }

          if (!isValidNumber(roomNumber)) {
               if (roomNumber === "0") {
                    setValidationError("Room number cannot be 0");
               } else if (roomNumber.startsWith('0')) {
                    setValidationError("Room number cannot start with 0. It must start with 1-9.");
               } else {
                    setValidationError("Please enter a valid room number (digits only, starting with 1-9)");
               }
               return;
          }

          setLoading(true);
          setError("");

          try {
               const response = await fetch("http://localhost:8000/rooms/", {
                    method: "POST",
                    headers: {
                         "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                         bh_id: bhId,
                         room_number: roomNumber,
                         status: "Available",
                         user_id: null,
                    }),
               });

               if (!response.ok) {
                    throw new Error("Failed to create room");
               }

               const newRoom = await response.json();
               onRoomAdded(newRoom);
               onCancel();
          } catch (err) {
               setError("Room Number already existed. Please try again.");
          } finally {
               setLoading(false);
          }
     };

     return (
          <div className="shared-modal-overlay">
               <div className="shared-modal-container">
                    <div className="shared-modal-header">
                         <div className="shared-modal-header-content">
                              <FiHome className="shared-modal-header-icon" />
                              <div>
                                   <h2>Add New Room</h2>
                                   <p className="shared-modal-subtitle">Enter room details</p>
                              </div>
                         </div>
                         <button className="shared-modal-close-btn" onClick={onCancel}>
                              <FiX />
                         </button>
                    </div>

                    {(error || validationError) && (
                         <div className="shared-modal-error">
                              <span>{error || validationError}</span>
                         </div>
                    )}

                    <form onSubmit={handleSubmit} className="shared-modal-form">
                         <div className="shared-form-group">
                              <label className="shared-form-label">
                                   <FaBed className="shared-form-label-icon" />
                                   Room Number
                              </label>
                              <input
                                   type="text"
                                   value={roomNumber}
                                   onChange={handleInputChange}
                                   required
                                   className="shared-form-input"
                                   placeholder="Enter room number (must start with 1-9)"
                                   autoFocus
                                   inputMode="numeric"
                                   pattern="[1-9][0-9]*"
                              />
                              <p className="shared-form-help-text">
                                   Room will be set to "Available" status by default.
                                   Only numbers allowed, must start with 1-9 (not 0).
                              </p>
                         </div>

                         <div className="shared-modal-info">
                              <div className="shared-status-info">
              <span className="shared-status-tag shared-status-active">
                Status: Available
              </span>
                                   <span className="shared-status-tag">
                Boarding House ID: {bhId}
              </span>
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
                                   disabled={loading || !roomNumber.trim() || !isValidNumber(roomNumber)}
                                   className="shared-btn shared-btn-primary"
                              >
                                   <FiPlus className="shared-btn-icon" />
                                   {loading ? "Adding..." : "Add Room"}
                              </button>
                         </div>
                    </form>
               </div>
          </div>
     );
}