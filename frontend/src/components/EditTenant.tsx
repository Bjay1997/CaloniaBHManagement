import React, { useState } from "react";
import "../styles/sharemodal.css";
import { FiUser, FiMapPin, FiMail, FiPhone, FiCheck, FiX, FiEdit } from "react-icons/fi";

interface TenantType {
     user_id: number;
     first_name: string;
     last_name: string;
     address: string;
     email: string;
     contact_number: string;
     status: string;
}

interface EditTenantProps {
     tenant: TenantType;
     onCancel: () => void;
     onTenantUpdated: (tenant: TenantType) => void;
}

export default function EditTenant({ tenant, onCancel, onTenantUpdated }: EditTenantProps) {
     const [firstName, setFirstName] = useState(tenant.first_name);
     const [lastName, setLastName] = useState(tenant.last_name);
     const [address, setAddress] = useState(tenant.address);
     const [email, setEmail] = useState(tenant.email);
     const [contactNumber, setContactNumber] = useState(tenant.contact_number);
     const [status, setStatus] = useState(tenant.status);
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState("");
     const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

     // Validation functions
     const validateFirstName = (value: string): string => {
          if (!value.trim()) return "First name is required";
          if (!/^[A-Za-z\s]+$/.test(value)) return "First name can only contain letters and spaces";
          if (value.length < 2) return "First name must be at least 2 characters";
          if (value.length > 50) return "First name cannot exceed 50 characters";
          return "";
     };

     const validateLastName = (value: string): string => {
          if (!value.trim()) return "Last name is required";
          if (!/^[A-Za-z\s]+$/.test(value)) return "Last name can only contain letters and spaces";
          if (value.length < 2) return "Last name must be at least 2 characters";
          if (value.length > 50) return "Last name cannot exceed 50 characters";
          return "";
     };

     const validateAddress = (value: string): string => {
          if (!value.trim()) return "Address is required";
          if (value.length < 5) return "Address must be at least 5 characters";
          if (value.length > 200) return "Address cannot exceed 200 characters";
          return "";
     };

     const validateContactNumber = (value: string): string => {
          if (!value.trim()) return "Contact number is required";
          if (!/^09\d{9}$/.test(value)) return "Contact number must start with 09 and be 11 digits total";
          return "";
     };

     const validateEmail = (value: string): string => {
          if (!value.trim()) return "Email is required";
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(value)) return "Please enter a valid email address";
          if (value.length > 100) return "Email cannot exceed 100 characters";
          return "";
     };

     // Handle input changes with validation
     const handleFirstNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const value = e.target.value;
          setFirstName(value);
          if (fieldErrors.firstName) {
               setFieldErrors(prev => ({ ...prev, firstName: validateFirstName(value) }));
          }
     };

     const handleLastNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const value = e.target.value;
          setLastName(value);
          if (fieldErrors.lastName) {
               setFieldErrors(prev => ({ ...prev, lastName: validateLastName(value) }));
          }
     };

     const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const value = e.target.value;
          setAddress(value);
          if (fieldErrors.address) {
               setFieldErrors(prev => ({ ...prev, address: validateAddress(value) }));
          }
     };

     const handleContactNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          let value = e.target.value;

          // Only allow numbers
          value = value.replace(/\D/g, '');

          // Limit to 11 digits
          if (value.length > 11) {
               value = value.substring(0, 11);
          }

          setContactNumber(value);
          if (fieldErrors.contactNumber) {
               setFieldErrors(prev => ({ ...prev, contactNumber: validateContactNumber(value) }));
          }
     };

     const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const value = e.target.value;
          setEmail(value);
          if (fieldErrors.email) {
               setFieldErrors(prev => ({ ...prev, email: validateEmail(value) }));
          }
     };

     // Validate all fields
     const validateAllFields = (): boolean => {
          const errors = {
               firstName: validateFirstName(firstName),
               lastName: validateLastName(lastName),
               address: validateAddress(address),
               contactNumber: validateContactNumber(contactNumber),
               email: validateEmail(email),
          };

          setFieldErrors(errors);

          // Check if there are any errors
          return Object.values(errors).every(error => error === "");
     };

     const handleSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          setError("");
          setLoading(true);

          // Validate all fields before submission
          if (!validateAllFields()) {
               setLoading(false);
               return;
          }

          const updatedData = {
               first_name: firstName.trim(),
               last_name: lastName.trim(),
               address: address.trim(),
               email: email.trim(),
               contact_number: contactNumber,
               status,
          };

          try {
               const res = await fetch(`http://localhost:8000/tenants/${tenant.user_id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(updatedData),
               });

               if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.detail || "Failed to update tenant");
               }

               const updatedTenant = await res.json();
               onTenantUpdated(updatedTenant);
               onCancel();
          } catch (error: any) {
               setError("Failed to update tenant: " + error.message);
          } finally {
               setLoading(false);
          }
     };

     // Check if form is ready to submit
     const isFormValid = () => {
          return (
               firstName.trim() &&
               lastName.trim() &&
               address.trim() &&
               contactNumber.trim() &&
               email.trim() &&
               !validateFirstName(firstName) &&
               !validateLastName(lastName) &&
               !validateAddress(address) &&
               !validateContactNumber(contactNumber) &&
               !validateEmail(email)
          );
     };

     // Check if form has been modified
     const isFormModified = () => {
          return (
               firstName !== tenant.first_name ||
               lastName !== tenant.last_name ||
               address !== tenant.address ||
               contactNumber !== tenant.contact_number ||
               email !== tenant.email ||
               status !== tenant.status
          );
     };

     return (
          <div className="shared-modal-overlay">
               <div className="shared-modal-container">
                    <div className="shared-modal-header-edittenant">
                         <div className="shared-modal-header-content">
                              <FiEdit className="shared-modal-header-icon" />
                              <div>
                                   <h2>Edit Tenant</h2>
                                   <p className="shared-modal-subtitle">Update tenant information</p>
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
                              {/* First Name */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiUser className="shared-form-label-icon" />
                                        First Name
                                   </label>
                                   <input
                                        type="text"
                                        value={firstName}
                                        onChange={handleFirstNameChange}
                                        onBlur={() => setFieldErrors(prev => ({ ...prev, firstName: validateFirstName(firstName) }))}
                                        required
                                        className={`shared-form-input ${fieldErrors.firstName ? 'shared-form-input-error' : ''}`}
                                        placeholder="Enter first name"
                                        maxLength={50}
                                   />
                                   {fieldErrors.firstName && (
                                        <p className="shared-form-error-text">{fieldErrors.firstName}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     Letters and spaces only, 2-50 characters*/}
                                   {/*</p>*/}
                              </div>

                              {/* Last Name */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiUser className="shared-form-label-icon" />
                                        Last Name
                                   </label>
                                   <input
                                        type="text"
                                        value={lastName}
                                        onChange={handleLastNameChange}
                                        onBlur={() => setFieldErrors(prev => ({ ...prev, lastName: validateLastName(lastName) }))}
                                        required
                                        className={`shared-form-input ${fieldErrors.lastName ? 'shared-form-input-error' : ''}`}
                                        placeholder="Enter last name"
                                        maxLength={50}
                                   />
                                   {fieldErrors.lastName && (
                                        <p className="shared-form-error-text">{fieldErrors.lastName}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     Letters and spaces only, 2-50 characters*/}
                                   {/*</p>*/}
                              </div>

                              {/* Address */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiMapPin className="shared-form-label-icon" />
                                        Address
                                   </label>
                                   <input
                                        type="text"
                                        value={address}
                                        onChange={handleAddressChange}
                                        onBlur={() => setFieldErrors(prev => ({ ...prev, address: validateAddress(address) }))}
                                        required
                                        className={`shared-form-input ${fieldErrors.address ? 'shared-form-input-error' : ''}`}
                                        placeholder="Enter complete address"
                                        maxLength={200}
                                   />
                                   {fieldErrors.address && (
                                        <p className="shared-form-error-text">{fieldErrors.address}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     5-200 characters*/}
                                   {/*</p>*/}
                              </div>

                              {/* Email */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiMail className="shared-form-label-icon" />
                                        Email
                                   </label>
                                   <input
                                        type="email"
                                        value={email}
                                        onChange={handleEmailChange}
                                        onBlur={() => setFieldErrors(prev => ({ ...prev, email: validateEmail(email) }))}
                                        required
                                        className={`shared-form-input ${fieldErrors.email ? 'shared-form-input-error' : ''}`}
                                        placeholder="Enter email address"
                                        maxLength={100}
                                   />
                                   {fieldErrors.email && (
                                        <p className="shared-form-error-text">{fieldErrors.email}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     Must be a valid email format*/}
                                   {/*</p>*/}
                              </div>

                              {/* Contact Number */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiPhone className="shared-form-label-icon" />
                                        Contact Number
                                   </label>
                                   <input
                                        type="tel"
                                        value={contactNumber}
                                        onChange={handleContactNumberChange}
                                        onBlur={() => setFieldErrors(prev => ({ ...prev, contactNumber: validateContactNumber(contactNumber) }))}
                                        required
                                        className={`shared-form-input ${fieldErrors.contactNumber ? 'shared-form-input-error' : ''}`}
                                        placeholder="09XXXXXXXXX"
                                        maxLength={11}
                                        pattern="09\d{9}"
                                   />
                                   {fieldErrors.contactNumber && (
                                        <p className="shared-form-error-text">{fieldErrors.contactNumber}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     Must start with 09 and be 11 digits total*/}
                                   {/*</p>*/}
                              </div>

                              {/* Status */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiCheck className="shared-form-label-icon" />
                                        Status
                                   </label>
                                   <select
                                        value={status}
                                        onChange={(e) => setStatus(e.target.value)}
                                        className="shared-form-input"
                                   >
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                   </select>
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     Tenant account status*/}
                                   {/*</p>*/}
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
                                   disabled={loading || !isFormValid() || !isFormModified()}
                                   className="shared-btn edit-tenant-btn"
                              >
                                   <FiCheck className="shared-btn-icon" />
                                   {loading ? "Saving..." : "Save Changes"}
                              </button>
                         </div>
                    </form>
               </div>
          </div>
     );
}