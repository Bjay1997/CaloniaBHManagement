import React, { useEffect, useState, useRef } from "react";
import {
     FiUser, FiHome, FiDollarSign, FiEye, FiEyeOff, FiEdit,
     FiSave, FiX, FiKey, FiCalendar, FiPhone, FiMail,
     FiMapPin, FiCheckCircle, FiAlertCircle, FiClipboard,
     FiTool, FiMessageSquare, FiFileText, FiLock, FiCreditCard,
     FiShield, FiBell, FiClock, FiCheck, FiZap, FiUpload, FiImage
} from "react-icons/fi";
import { FaCalculator, FaInfoCircle } from "react-icons/fa";
import "../styles/tenant-shared-styles.css";

export default function TenantDashboard() {
     const [tenant, setTenant] = useState<any>(null);
     const [room, setRoom] = useState<any>(null);
     const [payment, setPayment] = useState<any>(null);
     const [deposits, setDeposits] = useState<any[]>([]);
     const [loadingDeposits, setLoadingDeposits] = useState(false);
     const [isEditingPassword, setIsEditingPassword] = useState(false);
     const [newPassword, setNewPassword] = useState("");
     const [confirmPassword, setConfirmPassword] = useState("");
     const [showNewPassword, setShowNewPassword] = useState(false);
     const [showConfirmPassword, setShowConfirmPassword] = useState(false);
     const [passwordError, setPasswordError] = useState("");
     const [passwordSuccess, setPasswordSuccess] = useState("");
     const [isViewingPassword, setIsViewingPassword] = useState(false);
     
     // New state for electricity verification calculator
     const [showElectricityCalculator, setShowElectricityCalculator] = useState(false);
     const [tenantPreviousReading, setTenantPreviousReading] = useState("");
     const [tenantCurrentReading, setTenantCurrentReading] = useState("");
     const [electricityRate, setElectricityRate] = useState("12.50");
     const [verificationResult, setVerificationResult] = useState<any>(null);
     const [electricityBillFromPayment, setElectricityBillFromPayment] = useState<number>(0);

     // New state for current bill and mark as paid
     const [currentPayment, setCurrentPayment] = useState<any>(null);
     const [showMarkAsPaidModal, setShowMarkAsPaidModal] = useState(false);
     const [receiptFile, setReceiptFile] = useState<File | null>(null);
     const [markingAsPaidId, setMarkingAsPaidId] = useState<number | null>(null);

     const token = sessionStorage.getItem("bh_token");
     const userStr = sessionStorage.getItem("bh_user");
     const user: any = userStr ? JSON.parse(userStr) : { user_id: 0, name: '', email: '' };
     const tenantId = user.user_id;

     const fetchTenantInfo = async () => {
          try {
               const res = await fetch("http://localhost:8000/auth/me", {
                    headers: {
                         Authorization: `Bearer ${token}`,
                    },
               });
               const data = await res.json();
               setTenant(data);

               fetchTenantRoom(data.user_id);
               fetchPaymentStatus(data.user_id);
               fetchTenantDeposits(data.user_id);
               fetchCurrentPayment(data.user_id); // Fetch current payment
          } catch (err) {
               console.error("Error loading tenant:", err);
          }
     };

     const fetchTenantRoom = async (tenantId: number) => {
          try {
               const res = await fetch(`http://localhost:8000/rooms/assigned/${tenantId}`);
               const data = await res.json();
               setRoom(data);
          } catch (err) {
               console.error("Error loading room:", err);
          }
     };

     const fetchPaymentStatus = async (tenantId: number) => {
          try {
               // Fetch from the CURRENT endpoint, not the summary endpoint
               const res = await fetch(`http://localhost:8000/payments/tenant/${tenantId}/current`, {
                    headers: {
                         Authorization: `Bearer ${token}`,
                    },
               });

               if (res.status === 404) {
                    console.log("No current payment found");
                    setPayment(null);
                    setElectricityBillFromPayment(0);
                    return;
               }

               if (!res.ok) throw new Error(`Failed to fetch current payment: ${res.status}`);

               const currentPaymentData = await res.json();
               console.log("Current payment data:", currentPaymentData);

               // Set the electricity bill
               const electricityBill = currentPaymentData.electricity_bill || 0;
               console.log("Setting electricityBillFromPayment to:", electricityBill);
               setElectricityBillFromPayment(electricityBill);

               // Also set the currentPayment state
               setCurrentPayment(currentPaymentData);

          } catch (err) {
               console.error("Error loading current payment:", err);
               setElectricityBillFromPayment(0);
          }
     };

     // NEW: Fetch current payment (this month's bill)
     // Update the fetchCurrentPayment function
     const fetchCurrentPayment = async (tenantId: number) => {
          try {
               const res = await fetch(`http://localhost:8000/payments/tenant/${tenantId}/current`, {
                    headers: {
                         Authorization: `Bearer ${token}`,
                    },
               });

               if (res.status === 404) {
                    setCurrentPayment(null);
                    return;
               }

               if (!res.ok) throw new Error(`Failed to fetch current payment: ${res.status}`);

               const data = await res.json();
               setCurrentPayment(data);

               // Make sure we also update the payment status from the general payment status
               if (payment && payment.current_payment) {
                    setPayment(prev => ({
                         ...prev,
                         current_payment: {
                              ...prev?.current_payment,
                              ...data // Merge the current payment data
                         }
                    }));
               }
          } catch (err) {
               console.error("Error loading current payment:", err);
               setCurrentPayment(null);
          }
     };

     const fetchTenantDeposits = async (tenantId: number) => {
          try {
               setLoadingDeposits(true);
               const res = await fetch(`http://localhost:8000/deposits/tenant/${tenantId}`);
               const data = await res.json();
               setDeposits(data || []);
          } catch (err) {
               console.error("Error loading deposits:", err);
               setDeposits([]);
          } finally {
               setLoadingDeposits(false);
          }
     };

     // Calculate electricity bill
     const calculateElectricityBill = () => {
          const prev = parseFloat(tenantPreviousReading) || 0;
          const curr = parseFloat(tenantCurrentReading) || 0;
          const rate = parseFloat(electricityRate) || 0;
          
          if (curr < prev) return { error: "Current reading cannot be less than previous reading" };
          
          const consumption = curr - prev;
          const exactAmount = consumption * rate;
          const roundedAmount = Math.round(exactAmount);
          
          return {
               previousReading: prev,
               currentReading: curr,
               consumption: consumption,
               rate: rate,
               exactAmount: exactAmount,
               roundedAmount: roundedAmount,
               formula: `(${curr} - ${prev}) × ${rate} = ₱${exactAmount.toFixed(2)} → ₱${roundedAmount}`
          };
     };

     // Verify electricity bill
     const verifyElectricityBill = () => {
          const result = calculateElectricityBill();

          console.log("Verification Debug:");
          console.log("Result from calculateElectricityBill:", result);
          console.log("electricityBillFromPayment:", electricityBillFromPayment);
          console.log("Type of result.roundedAmount:", typeof result.roundedAmount);
          console.log("Type of electricityBillFromPayment:", typeof electricityBillFromPayment);
          console.log("Result.roundedAmount value:", result.roundedAmount);
          console.log("electricityBillFromPayment value:", electricityBillFromPayment);

          if (result.error) {
               setVerificationResult({ error: result.error });
               return;
          }

          // More precise comparison
          const match = result.roundedAmount === electricityBillFromPayment;

          console.log("Match result:", match);

          // If not matching, check with tolerance
          if (!match) {
               const diff = Math.abs(result.roundedAmount - electricityBillFromPayment);
               console.log("Difference:", diff);
               console.log("Are they close?", diff < 0.01);
          }

          setVerificationResult({
               ...result,
               billedAmount: electricityBillFromPayment,
               match: match,
               matchMessage: match
                    ? "✓ Your calculation matches the billed amount!"
                    : "⚠ Your calculation doesn't match the billed amount. Please verify your readings."
          });
     };

     // Handle mark as paid for current payment
     const handleMarkAsPaidClick = () => {
          if (!currentPayment) return;
          setReceiptFile(null);
          setShowMarkAsPaidModal(true);
     };

     const markAsPaid = async () => {
          if (!currentPayment) return;

          try {
               setMarkingAsPaidId(currentPayment.payment_id);

               // First check if there's already a pending request for this payment
               try {
                    const resCheck = await fetch(`http://localhost:8000/payments/requests/check/${currentPayment.payment_id}`, {
                         headers: { Authorization: `Bearer ${token}` },
                    });

                    if (resCheck.ok) {
                         const existingRequest = await resCheck.json();
                         if (existingRequest && existingRequest.status === 'pending') {
                              alert("You already have a pending payment request for this payment.");
                              setMarkingAsPaidId(null);
                              return;
                         }
                    }
               } catch (err) {
                    console.log("Could not check existing requests, proceeding...", err);
               }

               // Create FormData to handle file upload
               const formData = new FormData();

               // Add basic data
               formData.append('tenant_id', tenantId.toString());
               formData.append('payment_id', currentPayment.payment_id.toString());

               // Add receipt file if exists
               if (receiptFile) {
                    formData.append('receipt_img', receiptFile);
               }

               // Create new payment request with receipt
               const res = await fetch(`http://localhost:8000/payments/request-with-receipt`, {
                    method: "POST",
                    headers: {
                         "Authorization": `Bearer ${token}`,
                    },
                    body: formData,
               });

               if (!res.ok) {
                    const errorData = await res.json();
                    throw new Error(errorData.detail || "Failed to create payment request");
               }

               const result = await res.json();

               alert("✅ Payment request with receipt sent to owner for approval.\n\nYou can track the status in your payment history.");

               // IMPORTANT: Update the current payment status to "pending" in local state
               const updatedPayment = {
                    ...currentPayment,
                    status: 'pending', // Change from 'unpaid' to 'pending'
                    has_pending_request: true,
                    receipt_img: result.receipt_url || currentPayment?.receipt_img
               };

               // Update local state
               setCurrentPayment(updatedPayment);

               // Also update in the general payment status
               setPayment(prev => ({
                    ...prev,
                    current_payment: updatedPayment
               }));

               // Refresh the payment data from server to ensure consistency
               fetchCurrentPayment(tenantId);
               fetchPaymentStatus(tenantId);

               // Close the modal
               setShowMarkAsPaidModal(false);
               setReceiptFile(null);

          } catch (err: any) {
               console.error(err);
               alert(`Error: ${err.message}`);
          } finally {
               setMarkingAsPaidId(null);
          }
     };

     const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (file) {
               // Validate file size (max 5MB)
               if (file.size > 5 * 1024 * 1024) {
                    alert("File size must be less than 5MB");
                    return;
               }
               
               // Validate file type
               const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
               if (!allowedTypes.includes(file.type)) {
                    alert("Please upload an image (JPEG, PNG, GIF, WebP) or PDF file");
                    return;
               }
               
               setReceiptFile(file);
          }
     };

     // Mark as Paid Modal Component
     const MarkAsPaidModal = () => {
          if (!currentPayment) return null;
          
          const totalAmount = calculateTotal(currentPayment);
          
          return (
               <div className="tenant-modal-overlay">
                    <div className="tenant-modal-content" style={{ maxWidth: '500px' }}>
                         <div className="tenant-modal-header">
                              <h2><FiCheckCircle /> Mark Current Bill as Paid</h2>
                              <button 
                                   className="tenant-btn tenant-btn-danger tenant-btn-sm" 
                                   onClick={() => {
                                        setShowMarkAsPaidModal(false);
                                        setReceiptFile(null);
                                   }}
                              >
                                   <FiX />
                              </button>
                         </div>
                         
                         <div className="tenant-payment-details-summary">
                              <h4>Current Bill Details:</h4>
                              <div className="tenant-payment-breakdown">
                                   <div className="tenant-payment-breakdown-item">
                                        <span>Room ID:</span>
                                        <span><strong>Room {currentPayment.room_id}</strong></span>
                                   </div>
                                   <div className="tenant-payment-breakdown-item">
                                        <span>Rent:</span>
                                        <span>{formatCurrency(currentPayment.rent_bill)}</span>
                                   </div>
                                   <div className="tenant-payment-breakdown-item">
                                        <span>Electricity:</span>
                                        <span>{formatCurrency(currentPayment.electricity_bill)}</span>
                                   </div>
                                   {/*<div className="tenant-payment-breakdown-item">*/}
                                   {/*     <span>Water:</span>*/}
                                   {/*     <span>{formatCurrency(currentPayment.water_bill)}</span>*/}
                                   {/*</div>*/}
                                   <div className="tenant-payment-breakdown-item tenant-payment-total">
                                        <span>Total Amount:</span>
                                        <span className="tenant-payment-breakdown-total">
                                             <strong>{formatCurrency(totalAmount)}</strong>
                                        </span>
                                   </div>
                                   <div className="tenant-payment-breakdown-item">
                                        <span>Due Date:</span>
                                        <span className="tenant-due-date-warning">
                                             {formatDate(currentPayment.due_date)}
                                        </span>
                                   </div>
                              </div>
                         </div>
                         
                         <div className="tenant-form-group">
                              <label className="tenant-form-label">
                                   <FiUpload /> Upload Receipt Proof (Optional but Recommended)
                              </label>
                              <div className="tenant-receipt-upload-area">
                                   <input
                                        type="file"
                                        id="receipt-upload"
                                        className="tenant-form-file-hidden"
                                        accept="image/*,.pdf"
                                        onChange={handleReceiptFileChange}
                                   />
                                   <label htmlFor="receipt-upload" className="tenant-receipt-upload-label">
                                        <FiImage className="tenant-upload-icon" />
                                        <span className="tenant-upload-text">
                                             {receiptFile ? receiptFile.name : "Click to upload receipt"}
                                        </span>
                                        <span className="tenant-upload-hint">
                                             Upload image or PDF (max 5MB)
                                        </span>
                                   </label>
                                   
                                   {receiptFile && (
                                        <div className="tenant-receipt-preview">
                                             <div className="tenant-receipt-preview-header">
                                                  <span>Uploaded: {receiptFile.name}</span>
                                                  <button 
                                                       type="button" 
                                                       className="tenant-btn tenant-btn-danger tenant-btn-xs"
                                                       onClick={() => setReceiptFile(null)}
                                                  >
                                                       Remove
                                                  </button>
                                             </div>
                                             {receiptFile.type.startsWith('image/') && (
                                                  <div className="tenant-receipt-image-preview">
                                                       <img 
                                                            src={URL.createObjectURL(receiptFile)} 
                                                            alt="Receipt preview" 
                                                            className="tenant-receipt-preview-img"
                                                       />
                                                  </div>
                                             )}
                                        </div>
                                   )}
                              </div>
                              <p className="tenant-form-hint">
                                   Uploading a receipt helps the owner verify your payment faster.
                              </p>
                         </div>
                         
                         <div className="tenant-form-actions">
                              <button 
                                   type="button" 
                                   className="tenant-btn tenant-btn-primary"
                                   onClick={markAsPaid}
                                   disabled={markingAsPaidId === currentPayment.payment_id}
                              >
                                   {markingAsPaidId === currentPayment.payment_id ? (
                                        <>⌛ Sending Request...</>
                                   ) : (
                                        <><FiCheckCircle /> Send Payment Request</>
                                   )}
                              </button>
                              <button 
                                   type="button" 
                                   className="tenant-btn"
                                   onClick={() => {
                                        setShowMarkAsPaidModal(false);
                                        setReceiptFile(null);
                                   }}
                                   disabled={markingAsPaidId === currentPayment.payment_id}
                              >
                                   Cancel
                              </button>
                         </div>
                         
                         <div className="tenant-mark-paid-note">
                              <p><strong>Note:</strong> This will send a payment request to the owner for approval.</p>
                              <p>The owner will review your request and receipt before marking the payment as "Paid".</p>
                         </div>
                    </div>
               </div>
          );
     };

     // Helper functions
     const calculateTotal = (payment: any) => {
          return payment.rent_bill + payment.electricity_bill ;
     };

     const canMarkAsPaid = (payment: any): boolean => {
          if (!payment) return false;

          // Get the status and normalize it
          const status = String(payment.status || '').toLowerCase().trim();

          // Only show "Mark as Paid" if:
          // 1. Status is exactly "unpaid" (not "pending", "paid", "rejected", etc.)
          // 2. No pending request exists
          // 3. Not already marked as paid
          return status === 'unpaid' &&
               !payment.has_pending_request &&
               status !== 'paid' &&
               status !== 'pending' &&
               status !== 'rejected';
     };

     const handlePasswordUpdate = async () => {
          setPasswordError("");
          setPasswordSuccess("");

          if (!newPassword || !confirmPassword) {
               setPasswordError("Both password fields are required");
               return;
          }

          if (newPassword !== confirmPassword) {
               setPasswordError("Passwords do not match");
               return;
          }

          if (newPassword.length < 6) {
               setPasswordError("Password must be at least 6 characters long");
               return;
          }

          try {
               const response = await fetch(`http://localhost:8000/auth/update-password`, {
                    method: "PATCH",
                    headers: {
                         "Content-Type": "application/json",
                         Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                         new_password: newPassword,
                         confirm_password: confirmPassword
                    }),
               });

               const data = await response.json();

               if (response.ok) {
                    setPasswordSuccess("Password updated successfully!");
                    setNewPassword("");
                    setConfirmPassword("");
                    setTimeout(() => {
                         setIsEditingPassword(false);
                         setPasswordSuccess("");
                    }, 2000);
               } else {
                    setPasswordError(data.detail || "Failed to update password");
               }
          } catch (err) {
               console.error("Error updating password:", err);
               setPasswordError("Failed to update password. Please try again.");
          }
     };

     const formatCurrency = (amount: number) => {
          return new Intl.NumberFormat('en-PH', {
               style: 'currency',
               currency: 'PHP',
               minimumFractionDigits: 2
          }).format(amount);
     };

     const formatDate = (dateString: string) => {
          if (!dateString || dateString === "-") return "-";
          const date = new Date(dateString);
          return date.toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'short',
               day: 'numeric'
          });
     };

     const formatDateTime = (dateString: string) => {
          if (!dateString) return "Not set";
          const date = new Date(dateString);
          return date.toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'short',
               day: 'numeric',
               hour: '2-digit',
               minute: '2-digit'
          });
     };

     const getDepositStatusBadge = (status: string) => {
          switch (status) {
               case 'active':
                    return <span className="tenant-status-badge tenant-status-active">Active</span>;
               case 'pending':
                    return <span className="tenant-status-badge tenant-status-pending">Pending</span>;
               case 'refunded':
                    return <span className="tenant-status-badge tenant-status-inactive">Refunded</span>;
               case 'forfeited':
                    return <span className="tenant-status-badge tenant-status-inactive">Forfeited</span>;
               default:
                    return <span className="tenant-status-badge tenant-status-pending">Pending</span>;
          }
     };

     const getTotalDepositAmount = () => {
          if (!deposits.length) return 0;
          return deposits.reduce((total, deposit) => total + parseFloat(deposit.amount), 0);
     };

     const getActiveDeposit = () => {
          return deposits.find(deposit => deposit.status === 'active');
     };

     // Add this useEffect to refresh data when component mounts or when current payment changes
     useEffect(() => {
          if (tenantId) {
               fetchTenantInfo();
          }
     }, [tenantId, showMarkAsPaidModal]); // Refresh when modal closes

     return (
          <div className="tenant-container">
               {/* Mark as Paid Modal */}
               {showMarkAsPaidModal && <MarkAsPaidModal />}

               <div className="tenant-page-header">
                    <div className="tenant-header-content">
                         <FiUser className="tenant-header-icon" />
                         <div>
                              <h1>Welcome, {tenant?.first_name}</h1>
                         </div>
                    </div>
               </div>

               <div className="tenant-cards-grid">
                    <div className="tenant-card tenant-card-green">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {room?.room_number || "N/A"}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiHome className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">My Room</h4>
                              <p className="tenant-card-subtitle">
                                   {room?.status || "No room assigned"}
                              </p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-blue">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {payment ? formatCurrency(payment.balance || 0).replace('₱', '') : "0"}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiDollarSign className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Current Balance</h4>
                              <p className="tenant-card-subtitle">
                                   {payment?.next_due ? `Due: ${formatDate(payment.next_due)}` : "No upcoming payments"}
                              </p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-teal">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {formatCurrency(electricityBillFromPayment).replace('₱', '')}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiZap className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Electricity Bill</h4>
                              <p className="tenant-card-subtitle">
                                   Current billing period
                              </p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-purple">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {formatCurrency(getTotalDepositAmount()).replace('₱', '')}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiShield className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Total Deposit</h4>
                              <p className="tenant-card-subtitle">
                                   {deposits.length > 0
                                        ? `${deposits.length} deposit${deposits.length > 1 ? 's' : ''}`
                                        : "No deposits"}
                              </p>
                         </div>
                    </div>
               </div>

               {/* ELECTRICITY VERIFICATION CALCULATOR SECTION */}
               <div className="tenant-details-section">
                    <div className="tenant-section-header">
                         <h2><FiZap className="tenant-header-icon" /> Electricity Bill Verification</h2>
                         <button
                              className="shared-btn shared-btn-primary"
                              onClick={() => setShowElectricityCalculator(!showElectricityCalculator)}
                         >
                              {showElectricityCalculator ? <FiEyeOff /> : <FaCalculator />}
                              {showElectricityCalculator ? "Hide Calculator" : "Verify Electricity Bill"}
                         </button>
                    </div>
                    
                    {showElectricityCalculator && (
                         <div className="tenant-electricity-calculator">
                              <div className="tenant-calculator-info">
                                   <p>
                                        <FaInfoCircle /> Use this calculator to verify your electricity bill. 
                                        Enter your submeter readings to calculate what you should be billed.
                                   </p>
                              </div>
                              
                              <div className="tenant-grid-3">
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Previous Reading (kWh):</label>
                                        <input
                                             type="number"
                                             value={tenantPreviousReading}
                                             onChange={(e) => setTenantPreviousReading(e.target.value)}
                                             className="tenant-form-input"
                                             placeholder="0"
                                             min="0"
                                             step="0.01"
                                        />
                                        <p className="tenant-form-help-text">Reading from last billing period</p>
                                   </div>
                                   
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Current Reading (kWh):</label>
                                        <input
                                             type="number"
                                             value={tenantCurrentReading}
                                             onChange={(e) => setTenantCurrentReading(e.target.value)}
                                             className="tenant-form-input"
                                             placeholder="0"
                                             min="0"
                                             step="0.01"
                                        />
                                        <p className="tenant-form-help-text">Current submeter reading</p>
                                   </div>
                                   
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Rate per kWh (₱):</label>
                                        <input
                                             type="number"
                                             value={electricityRate}
                                             onChange={(e) => setElectricityRate(e.target.value)}
                                             className="tenant-form-input"
                                             placeholder="12.50"
                                             min="0"
                                             step="0.01"
                                        />
                                        <p className="tenant-form-help-text">Standard electricity rate</p>
                                   </div>
                              </div>
                              
                              <div className="tenant-calculator-actions">
                                   <button
                                        className="tenant-btn tenant-btn-primary"
                                        onClick={verifyElectricityBill}
                                        disabled={!tenantPreviousReading || !tenantCurrentReading}
                                   >
                                        <FaCalculator /> Calculate & Verify
                                   </button> &nbsp;
                                   
                                   <button
                                        className="tenant-btn tenant-btn-secondary"
                                        onClick={() => {
                                             setTenantPreviousReading("");
                                             setTenantCurrentReading("");
                                             setVerificationResult(null);
                                        }}
                                   >
                                        <FiX /> Clear
                                   </button>
                              </div>
                              
                              {verificationResult && (
                                   <div className="tenant-verification-result">
                                        {verificationResult.error ? (
                                             <div className="tenant-notification tenant-notification-error">
                                                  <FiAlertCircle /> {verificationResult.error}
                                             </div>
                                        ) : (
                                             <>
                                                  <div className="tenant-verification-summary">
                                                       <div className="tenant-verification-item">
                                                            <span>Your Calculation:</span>
                                                            <span className="tenant-verification-value">
                                                                 {formatCurrency(verificationResult.roundedAmount)}
                                                            </span>
                                                       </div>
                                                       <div className="tenant-verification-item">
                                                            <span>Billed Amount:</span>
                                                            <span className="tenant-verification-value">
                                                                 {formatCurrency(electricityBillFromPayment)}
                                                            </span>
                                                       </div>
                                                       <div className={`tenant-verification-item tenant-verification-match ${verificationResult.match ? 'match-success' : 'match-warning'}`}>
                                                            <span>Verification Result:</span>
                                                            <span className="tenant-verification-value">
                                                                 {verificationResult.matchMessage}
                                                            </span>
                                                       </div>
                                                  </div>
                                                  
                                                  <div className="tenant-calculation-breakdown">
                                                       <h4>Calculation Breakdown:</h4>
                                                       <div className="tenant-calculation-steps">
                                                            <div>Consumption: {verificationResult.currentReading.toFixed(2)} - {verificationResult.previousReading.toFixed(2)} = {verificationResult.consumption.toFixed(2)} kWh</div>
                                                            <div>Rate: ₱{verificationResult.rate.toFixed(2)} per kWh</div>
                                                            <div>Exact Amount: {verificationResult.consumption.toFixed(2)} × ₱{verificationResult.rate.toFixed(2)} = {formatCurrency(verificationResult.exactAmount)}</div>
                                                            <div>Rounded to nearest peso: {formatCurrency(verificationResult.roundedAmount)}</div>
                                                       </div>
                                                       <div className="tenant-calculation-formula">
                                                            <strong>Formula:</strong> (Current - Previous) × Rate
                                                       </div>
                                                  </div>
                                             </>
                                        )}
                                   </div>
                              )}
                         </div>
                    )}
               </div>

               {/* CURRENT BILL INFORMATION SECTION */}
               <div className="tenant-details-section">
                    {/* <div className="tenant-section-header">
                         <h2><FiCreditCard className="tenant-header-icon" /> Current Month's Bill</h2>
                         {currentPayment && canMarkAsPaid(currentPayment) && (
                              // <button
                              //      className="tenant-btn tenant-btn-primary"
                              //      onClick={handleMarkAsPaidClick}
                              //      disabled={currentPayment.has_pending_request ||
                              //           currentPayment.status?.toLowerCase() === 'pending'}
                              // >
                              //      <FiCheckCircle /> Mark as Paid
                              // </button>
                         )}
                    </div> */}

                    {currentPayment ? (
                         <div className="tenant-current-bill-container">
                              <div className="tenant-current-bill-summary">
                                   <div className="tenant-current-bill-header">
                                        <h3>Bill for {formatDate(currentPayment.due_date)}</h3>
                                        <span className={`tenant-status-badge ${
                                             currentPayment.status?.toLowerCase() === 'paid' ? 'tenant-status-active' :
                                                  currentPayment.status?.toLowerCase() === 'pending' ? 'tenant-status-pending' :
                                                       currentPayment.status?.toLowerCase() === 'rejected' ? 'tenant-status-rejected' :
                                                            currentPayment.has_pending_request ? 'tenant-status-pending' :
                                                                 'tenant-status-inactive'
                                        }`}>
                         {/* Show status clearly */}
                                             {currentPayment.has_pending_request ? "Awaiting Approval" :
                                                  currentPayment.status?.toUpperCase() || "UNPAID"}
                    </span>
                                   </div>
                                   
                                   <div className="tenant-grid-3">
                                        <div className="tenant-form-group">
                                             <label className="tenant-form-label">Room Number:</label>
                                             <div className="tenant-display-input tenant-display-input-large">
                                                  Room {currentPayment.room_id}
                                             </div>
                                        </div>
                                        
                                        <div className="tenant-form-group">
                                             <label className="tenant-form-label">Due Date:</label>
                                             <div className="tenant-display-input tenant-display-input-large">
                                                  {formatDate(currentPayment.due_date)}
                                             </div>
                                        </div>
                                        
                                        <div className="tenant-form-group">
                                             <label className="tenant-form-label">Total Amount:</label>
                                             <div className="tenant-display-input tenant-display-input-large tenant-total-amount">
                                                  <strong>{formatCurrency(calculateTotal(currentPayment))}</strong>
                                             </div>
                                        </div>
                                   </div>
                                   
                                   <div className="tenant-bill-breakdown">
                                        <h4>Bill Breakdown:</h4>
                                        <div className="tenant-payment-breakdown">
                                             <div className="tenant-payment-breakdown-item">
                                                  <span>Rent:</span>
                                                  <span>{formatCurrency(currentPayment.rent_bill)}</span>
                                             </div>
                                             <div className="tenant-payment-breakdown-item">
                                                  <span>Electricity:</span>
                                                  <span>{formatCurrency(currentPayment.electricity_bill)}</span>
                                             </div>
                                             {/*<div className="tenant-payment-breakdown-item">*/}
                                             {/*     <span>Water:</span>*/}
                                             {/*     <span>{formatCurrency(currentPayment.water_bill)}</span>*/}
                                             {/*</div>*/}
                                             <div className="tenant-payment-breakdown-item tenant-payment-total">
                                                  <span>Total Due:</span>
                                                  <span className="tenant-payment-breakdown-total">
                                                       {formatCurrency(calculateTotal(currentPayment))}
                                                  </span>
                                             </div>
                                        </div>
                                   </div>
                                   
                                   {currentPayment.has_pending_request && (
                                        <div className="tenant-notification tenant-notification-info">
                                             <FiClock /> You have a pending payment request for this bill. Awaiting owner approval.
                                        </div>
                                   )}
                                   
                                   {currentPayment.status?.toLowerCase() === 'paid' && (
                                        <div className="tenant-notification tenant-notification-success">
                                             <FiCheckCircle /> This bill has been paid on {currentPayment.payment_date ? formatDate(currentPayment.payment_date) : "a previous date"}.
                                        </div>
                                   )}
                              </div>
                         </div>
                    ) : (
                         <div className="tenant-empty-state">
                              <FiCreditCard className="tenant-empty-state-icon" />
                              <p className="tenant-empty-state-text">No current bill found</p>
                              <p className="tenant-empty-state-subtitle">
                                   You don't have any outstanding bills for this month.
                              </p>
                         </div>
                    )}
               </div>

               {/* Rest of your existing sections remain exactly the same */}
               <div className="tenant-details-section">
                    <h2><FiUser className="tenant-header-icon" /> Personal Information</h2>
                    {tenant ? (
                         <div className="tenant-grid-4">
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Full Name:</label>
                                   <div className="tenant-display-input">
                                        {tenant.first_name} {tenant.last_name}
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Email:</label>
                                   <div className="tenant-display-input">
                                        {tenant.email}
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Phone:</label>
                                   <div className="tenant-display-input">
                                        {tenant.contact_number || "Not provided"}
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Address:</label>
                                   <div className="tenant-display-input">
                                        {tenant.address || "Not provided"}
                                   </div>
                              </div>
                         </div>
                    ) : (
                         <p>Loading profile information...</p>
                    )}
               </div>

               {/* Password Management Section */}
               <div className="tenant-details-section">
                    <h2><FiKey className="tenant-header-icon" /> Password Management</h2>
                    
                    {isEditingPassword ? (
                         <div className="tenant-form-group">
                              <div className="tenant-password-input-wrapper">
                                   <input
                                        type={showNewPassword ? "text" : "password"}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Enter new password"
                                        className="tenant-password-input-with-toggle"
                                   />
                                   <button
                                        type="button"
                                        className="tenant-password-toggle-btn"
                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                        title={showNewPassword ? "Hide password" : "Show password"}
                                   >
                                        {showNewPassword ? <FiEyeOff /> : <FiEye />}
                                   </button>
                              </div>

                              <div className="tenant-password-input-wrapper">
                                   <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Confirm new password"
                                        className="tenant-password-input-with-toggle"
                                   />
                                   <button
                                        type="button"
                                        className="tenant-password-toggle-btn"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        title={showConfirmPassword ? "Hide password" : "Show password"}
                                   >
                                        {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                                   </button>
                              </div>

                              {passwordError && (
                                   <div className="tenant-notification tenant-notification-error">
                                        <FiAlertCircle /> {passwordError}
                                   </div>
                              )}

                              {passwordSuccess && (
                                   <div className="tenant-notification tenant-notification-success">
                                        <FiCheckCircle /> {passwordSuccess}
                                   </div>
                              )}

                              <div className="tenant-form-actions">
                                   <button
                                        className="tenant-btn tenant-btn-primary"
                                        onClick={handlePasswordUpdate}
                                        disabled={!newPassword || !confirmPassword}
                                   >
                                        <FiSave /> Save Password
                                   </button>
                                   <button
                                        className="tenant-btn tenant-btn-secondary"
                                        onClick={() => {
                                             setIsEditingPassword(false);
                                             setNewPassword("");
                                             setConfirmPassword("");
                                             setPasswordError("");
                                             setPasswordSuccess("");
                                        }}
                                   >
                                        <FiX /> Cancel
                                   </button>
                              </div>
                         </div>
                    ) : (
                         <div>
                              <div className="tenant-password-display-container">
                                   <span className="tenant-password-display-text">
                                        {isViewingPassword && tenant ? tenant.password : "••••••••"}
                                   </span>
                                   <div className="tenant-password-actions">
                                        <button
                                             className="tenant-btn tenant-btn-secondary"
                                             onClick={() => setIsViewingPassword(!isViewingPassword)}
                                             title={isViewingPassword ? "Hide password" : "Show password"}
                                        >
                                             {isViewingPassword ? <FiEyeOff /> : <FiEye />}
                                             {isViewingPassword ? " Hide" : " View"}
                                        </button>
                                        <button
                                             className="tenant-btn tenant-btn-warning"
                                             onClick={() => setIsEditingPassword(true)}
                                        >
                                             <FiEdit /> Change Password
                                        </button>
                                   </div>
                              </div>
                              {isViewingPassword && (
                                   <div className="tenant-notification tenant-notification-warning">
                                        <FiAlertCircle /> Your password is visible. Make sure no one is watching.
                                   </div>
                              )}
                         </div>
                    )}
               </div>

               {/* Deposit History Section */}
               <div className="tenant-details-section">
                    <h2><FiShield className="tenant-header-icon" /> Deposit History</h2>

                    {loadingDeposits ? (
                         <p>Loading deposit information...</p>
                    ) : deposits.length > 0 ? (
                         <>
                              <div className="tenant-table-container">
                                   <table className="tenant-table">
                                        <thead>
                                        <tr>
                                             <th>ID</th>
                                             <th>Amount</th>
                                             <th>Status</th>
                                             <th>Paid Date</th>
                                             <th>Refund Date</th>
                                             <th>Refund Amount</th>
                                             <th>Created</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {deposits.map((deposit) => (
                                             <tr key={deposit.deposit_id}>
                                                  <td><strong>{deposit.deposit_id}</strong></td>
                                                  <td><strong>{formatCurrency(deposit.amount)}</strong></td>
                                                  <td>
                                                       <div className="tenant-status-cell">
                                                            {getDepositStatusBadge(deposit.status)}
                                                       </div>
                                                  </td>
                                                  <td>{deposit.paid_date ? formatDate(deposit.paid_date) : "Not Paid"}</td>
                                                  <td>{deposit.refund_date ? formatDate(deposit.refund_date) : "-"}</td>
                                                  <td>
                                                       {deposit.refund_amount
                                                            ? formatCurrency(deposit.refund_amount)
                                                            : "-"
                                                       }
                                                  </td>
                                                  <td>{formatDateTime(deposit.created_at)}</td>
                                             </tr>
                                        ))}
                                        </tbody>
                                   </table>
                              </div>

                              <div className="tenant-payment-breakdown">
                                   <div className="tenant-payment-breakdown-item">
                                        <span className="tenant-payment-breakdown-label">Total Deposits:</span>
                                        <span className="tenant-payment-breakdown-value">
                                             {formatCurrency(getTotalDepositAmount())}
                                        </span>
                                   </div>
                                   <div className="tenant-payment-breakdown-item">
                                        <span className="tenant-payment-breakdown-label">Active Deposits:</span>
                                        <span className="tenant-payment-breakdown-value">
                                             {deposits.filter(d => d.status === 'active').length}
                                        </span>
                                   </div>
                                   <div className="tenant-payment-breakdown-item">
                                        <span className="tenant-payment-breakdown-label">Refunded Amount:</span>
                                        <span className="tenant-payment-breakdown-value">
                                             {formatCurrency(
                                                  deposits
                                                       .filter(d => d.status === 'refunded' && d.refund_amount)
                                                       .reduce((total, d) => total + parseFloat(d.refund_amount), 0)
                                             )}
                                        </span>
                                   </div>
                              </div>
                         </>
                    ) : (
                         <div className="tenant-empty-state">
                              <FiShield className="tenant-empty-state-icon" />
                              <p className="tenant-empty-state-text">No deposit history found</p>
                              <p className="tenant-empty-state-subtitle">
                                   Your deposit information will appear here once you're assigned to a room
                              </p>
                         </div>
                    )}
               </div>

               {payment && (
                    <div className="tenant-details-section">
                         <h2><FiCreditCard className="tenant-header-icon" /> Payment Summary</h2>
                         <div className="tenant-total-amount">
                              {formatCurrency(payment.balance || 0)}
                         </div>
                         <div className="tenant-grid-4">
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Next Due Date:</label>
                                   <div className="tenant-display-input">
                                        {formatDate(payment.next_due)}
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Last Payment:</label>
                                   <div className="tenant-display-input">
                                        {payment.last_payment?.last_amount
                                             ? `${formatCurrency(payment.last_payment.last_amount)} on ${formatDate(payment.last_payment.last_date)}`
                                             : "No payments yet"}
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Payment Status:</label>
                                   <div className="tenant-display-input">
                                        <span className={`tenant-status-badge ${payment.balance > 0 ? 'tenant-status-inactive' : 'tenant-status-active'}`}>
                                             {payment.balance > 0 ? "Pending" : "Paid"}
                                        </span>
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Account Since:</label>
                                   <div className="tenant-display-input">
                                        {formatDate(tenant?.created_at)}
                                   </div>
                              </div>
                         </div>
                    </div>
               )}

 
          </div>
     );
}