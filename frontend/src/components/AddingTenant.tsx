import React, { useState } from "react";
import { FaUserPlus } from "react-icons/fa";
import { FiUser, FiMapPin, FiMail, FiPhone, FiLock, FiX, FiEye, FiEyeOff } from "react-icons/fi";
import "../styles/sharemodal.css";

interface AddingTenantProps {
     onCancel: () => void;
     onTenantAdded: (tenant: any) => void;
}

export default function AddingTenant({ onCancel, onTenantAdded }: AddingTenantProps) {
     const [firstName, setFirstName] = useState("");
     const [lastName, setLastName] = useState("");
     const [address, setAddress] = useState("");
     const [contactNumber, setContactNumber] = useState("");
     const [email, setEmail] = useState("");
     const [password, setPassword] = useState("");
     const [showPassword, setShowPassword] = useState(false);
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

     const validatePassword = (value: string): string => {
          if (!value.trim()) return "Password is required";
          if (value.length < 6) return "Password must be at least 6 characters";
          if (value.length > 50) return "Password cannot exceed 50 characters";
          if (!/(?=.*[A-Z])/.test(value)) return "Password must contain at least one uppercase letter";
          if (!/(?=.*\d)/.test(value)) return "Password must contain at least one number";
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

     const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const value = e.target.value;
          setPassword(value);
          if (fieldErrors.password) {
               setFieldErrors(prev => ({ ...prev, password: validatePassword(value) }));
          }
     };

     // Toggle password visibility
     const togglePasswordVisibility = () => {
          setShowPassword(!showPassword);
     };

     // Validate all fields
     const validateAllFields = (): boolean => {
          const errors = {
               firstName: validateFirstName(firstName),
               lastName: validateLastName(lastName),
               address: validateAddress(address),
               contactNumber: validateContactNumber(contactNumber),
               email: validateEmail(email),
               password: validatePassword(password),
          };

          setFieldErrors(errors);

          // Check if there are any errors
          return Object.values(errors).every(error => error === "");
     };

     const handleSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          setError("");

          // Validate all fields before submission
          if (!validateAllFields()) {
               return;
          }

          setLoading(true);

          try {
               const response = await fetch("http://localhost:8000/auth/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                         first_name: firstName.trim(),
                         last_name: lastName.trim(),
                         address: address.trim(),
                         contact_number: contactNumber,
                         email: email.trim(),
                         password,
                         role: "Tenant",
                         status: "active",
                    }),
               });

               if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || "Failed to add tenant");
               }

               const newTenant = await response.json();
               onTenantAdded(newTenant);
               onCancel();
          } catch (err: any) {
               setError(err.message || "Something went wrong. Please try again.");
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
               password.trim() &&
               !validateFirstName(firstName) &&
               !validateLastName(lastName) &&
               !validateAddress(address) &&
               !validateContactNumber(contactNumber) &&
               !validateEmail(email) &&
               !validatePassword(password)
          );
     };

     return (
          <div className="shared-modal-overlay">
               <div className="shared-modal-container">
                    <div className="shared-modal-header">
                         <div className="shared-modal-header-content">
                              <FaUserPlus className="shared-modal-header-icon" />
                              <div>
                                   <h2>Add New Tenant</h2>
                                   <p className="shared-modal-subtitle">Fill in tenant details below</p>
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
                                        placeholder="Ex: Rogelio@gmail.com"
                                        maxLength={100}
                                   />
                                   {fieldErrors.email && (
                                        <p className="shared-form-error-text">{fieldErrors.email}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     Must be a valid email format*/}
                                   {/*</p>*/}
                              </div>

                              {/* Password */}
                              <div className="shared-form-group">
                                   <label className="shared-form-label">
                                        <FiLock className="shared-form-label-icon" />
                                        Password
                                   </label>
                                   <div className="password-input-wrapper">
                                        <input
                                             type={showPassword ? "text" : "password"}
                                             value={password}
                                             onChange={handlePasswordChange}
                                             onBlur={() => setFieldErrors(prev => ({ ...prev, password: validatePassword(password) }))}
                                             required
                                             className={`shared-form-input ${fieldErrors.password ? 'shared-form-input-error' : ''}`}
                                             placeholder="Create a password"
                                             maxLength={50}
                                        />
                                        <button
                                             type="button"
                                             className="password-toggle-btn"
                                             onClick={togglePasswordVisibility}
                                             aria-label={showPassword ? "Hide password" : "Show password"}
                                        >
                                             {showPassword ? <FiEyeOff /> : <FiEye />}
                                        </button>
                                   </div>
                                   {fieldErrors.password && (
                                        <p className="shared-form-error-text">{fieldErrors.password}</p>
                                   )}
                                   {/*<p className="shared-form-help-text">*/}
                                   {/*     At least 6 characters, 1 uppercase letter, and 1 number*/}
                                   {/*</p>*/}
                              </div>
                         </div>

                         <div className="shared-modal-info">
                              <p className="shared-modal-info-text">
                                   <FiUser className="shared-modal-info-icon" />
                                   Tenant role and active status will be automatically assigned.
                              </p>
                         </div>

                         <div className="shared-modal-actions">
                              <button
                                   type="submit"
                                   disabled={loading || !isFormValid()}
                                   className="shared-btn shared-btn-primary"
                              >
                                   <FaUserPlus className="shared-btn-icon" />
                                   {loading ? "Adding Tenant..." : "Add Tenant"}
                              </button>
                              <button
                                   type="button"
                                   onClick={onCancel}
                                   className="shared-btn"
                              >
                                   Cancel
                              </button>
                         </div>
                    </form>
               </div>
          </div>
     );
}