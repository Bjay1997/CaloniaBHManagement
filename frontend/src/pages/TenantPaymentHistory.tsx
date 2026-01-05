import React, { useEffect, useState, useRef } from "react";
import { FiDollarSign, FiCreditCard, FiCalendar, FiCheckCircle, FiDownload, FiPrinter, FiX, FiTrash2 } from "react-icons/fi";
import "../styles/tenant-shared-styles.css";
import "../styles/advancepayment.css";
import { DollarSign, X, Calendar, Upload, FileText, AlertCircle, CheckCircle } from "lucide-react";
interface Payment {
     payment_id: number;
     room_id: number;
     rent_bill: number;
     electricity_bill: number;
     // water_bill: number;
     status: string;
     due_date: string;
     payment_date?: string;
     receipt_img?: string | null;
     has_pending_request?: boolean;
}

interface User {
  user_id: number;
  name: string;
  email: string;
}

export default function TenantPaymentHistory() {
     const [payments, setPayments] = useState<Payment[]>([]);
     const [loading, setLoading] = useState(true);
     const [error, setError] = useState<string | null>(null);
     const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
     const [showReceiptModal, setShowReceiptModal] = useState(false);
     const [showAdvancePayment, setShowAdvancePayment] = useState(false);
     const [roomId, setRoomId] = useState<number | null>(null);
     const [rentAmount, setRentAmount] = useState<number>(0);
     const [deletingPaymentId, setDeletingPaymentId] = useState<number | null>(null);

     const receiptRef = useRef<HTMLDivElement>(null);

     const token = sessionStorage.getItem("bh_token");
     const userStr = sessionStorage.getItem("bh_user");
     const user: User = userStr ? JSON.parse(userStr) : { user_id: 0, name: '', email: '' };
     const tenantId = user.user_id;

     const fetchPayments = async () => {
     try {
          const res = await fetch(`http://localhost:8000/payments/tenant/${tenantId}/all`, {
               headers: { Authorization: `Bearer ${token}` },
          });

          if (res.status === 404) {
               setPayments([]);
               setLoading(false);
               return;
          }

          if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`);

          const data = await res.json();

          const filteredPayments = data.filter((payment: Payment) =>
               payment.status.toLowerCase() !== 'deleted'
          );

          setPayments(filteredPayments);

          if (filteredPayments.length > 0) {
            setRoomId(filteredPayments[0].room_id);
            setRentAmount(filteredPayments[0].rent_bill);
          } else {
            fetchRoomInfo();
          }

     } catch (err: any) {
          console.error(err);
          setError(err.message || "Something went wrong.");
     } finally {
          setLoading(false);
     }
};

     const fetchRoomInfo = async () => {
       try {
         const res = await fetch(`http://localhost:8000/rooms/tenant/${tenantId}`, {
           headers: { Authorization: `Bearer ${token}` },
         });

         if (res.ok) {
           const roomData = await res.json();
           setRoomId(roomData.room_id);
           setRentAmount(roomData.rent_amount || 1600);
         } else {
           setRoomId(1);
           setRentAmount(1600);
         }
       } catch (err) {
         console.error('Failed to fetch room info:', err);
         setRoomId(1);
         setRentAmount(1600);
       }
     };

     // Function to delete a rejected payment
     const deletePayment = async (paymentId: number) => {
          try {
               setDeletingPaymentId(paymentId);

               if (!window.confirm("Are you sure you want to delete this rejected payment? This action cannot be undone.")) {
                    setDeletingPaymentId(null);
                    return;
               }

               const res = await fetch(`http://localhost:8000/payments/${paymentId}`, {
                    method: "DELETE",
                    headers: {
                         "Content-Type": "application/json",
                         Authorization: `Bearer ${token}`,
                    },
               });

               if (!res.ok) {
                    const errorText = await res.text();
                    throw new Error(`Failed to delete payment: ${errorText}`);
               }

               try {
                    await fetch(`http://localhost:8000/payments/requests/by-payment/${paymentId}`, {
                         method: "DELETE",
                         headers: {
                              "Content-Type": "application/json",
                              Authorization: `Bearer ${token}`,
                         },
                    });
               } catch (err) {
                    console.log("Could not delete payment request (optional):", err);
               }

               alert("Rejected payment deleted successfully!");
               setPayments(prev => prev.filter(p => p.payment_id !== paymentId));

          } catch (err: any) {
               console.error(err);
               alert(`Error deleting payment: ${err.message}`);
          } finally {
               setDeletingPaymentId(null);
          }
     };

     const printReceipt = (payment: Payment) => {
          setSelectedPayment(payment);
          setShowReceiptModal(true);

          setTimeout(() => {
               if (receiptRef.current) {
                    const printWindow = window.open('', '_blank');
                    if (printWindow) {
                         printWindow.document.write(`
                            <html>
                              <head>
                                <title>Payment Receipt - ${payment.payment_id}</title>
                                <style>
                                  body { font-family: Arial, sans-serif; margin: 40px; }
                                  .receipt-container { max-width: 600px; margin: 0 auto; }
                                  .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
                                  .header h1 { color: #2196F3; margin-bottom: 5px; }
                                  .receipt-details { margin-bottom: 30px; }
                                  .detail-row { display: flex; justify-content: space-between; margin-bottom: 10px; padding: 8px 0; border-bottom: 1px solid #eee; }
                                  .detail-label { font-weight: bold; color: #555; }
                                  .detail-value { color: #333; }
                                  .amount-row { font-size: 18px; font-weight: bold; background: #f5f5f5; padding: 12px; border-radius: 5px; }
                                  .total-row { font-size: 22px; color: #2196F3; border-top: 2px solid #333; margin-top: 20px; padding-top: 20px; }
                                  .footer { text-align: center; margin-top: 40px; color: #666; font-size: 14px; }
                                  @media print {
                                    body { margin: 0; }
                                    .no-print { display: none; }
                                  }
                                </style>
                              </head>
                              <body>
                                <div class="receipt-container">
                                  ${receiptRef.current.innerHTML}
                                  <div class="footer">
                                    <p>Thank you for your payment!</p>
                                    <p>For inquiries, contact your landlord.</p>
                                    <p>Generated on ${new Date().toLocaleDateString()}</p>
                                  </div>
                                </div>
                                <script>
                                  window.onload = function() {
                                    window.print();
                                    window.onafterprint = function() {
                                      window.close();
                                    };
                                  }
                                </script>
                              </body>
                            </html>
                         `);
                         printWindow.document.close();
                    }
               }
          }, 100);
     };

     const downloadReceipt = (payment: Payment) => {
          setSelectedPayment(payment);
          setShowReceiptModal(true);

          setTimeout(() => {
               if (receiptRef.current) {
                    import('html2canvas').then(html2canvas => {
                         html2canvas.default(receiptRef.current!).then(canvas => {
                              const link = document.createElement('a');
                              link.download = `receipt_${payment.payment_id}_${new Date().toISOString().split('T')[0]}.png`;
                              link.href = canvas.toDataURL('image/png');
                              link.click();
                         });
                    }).catch(err => {
                         console.error('Failed to download receipt:', err);
                         alert('Download failed. Please try printing instead.');
                    });
               }
          }, 100);
     };

     // Helper functions
     const isPaymentRejected = (payment: Payment): boolean => {
          return payment.status.toLowerCase() === 'rejected';
     };

     const isPaymentPaid = (payment: Payment): boolean => {
          return payment.status.toLowerCase() === 'paid';
     };

     const hasPendingRequest = (payment: Payment): boolean => {
          return payment.has_pending_request === true;
     };

     // Advance payment function
     const handleAdvancePayment = async (months: number, receiptFile?: File) => {
          try {
               setLoading(true);

               const formData = new FormData();

               formData.append('tenant_id', tenantId.toString());
               formData.append('months', months.toString());
               formData.append('rent_amount', rentAmount.toString());

               const currentRoomId = roomId || (payments.length > 0 ? payments[0]?.room_id : 1);
               formData.append('room_id', currentRoomId.toString());

                    const currentDate = new Date();
                    const advancePayments = [];
                    // const WATER_BILL = 200; // fixed water bill for advance payments

               for (let i = 0; i < months; i++) {
                    const dueDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + i + 1, 1);
                    const formattedDate = dueDate.toISOString().split('T')[0];

                    advancePayments.push({
                         due_date: formattedDate,
                         amount: rentAmount,
                         electricity_bill: 0,
                         // water_bill: WATER_BILL,
                         rent_bill: rentAmount,
                         status: 'unpaid',
                         payment_date: null
                    });
               }

               const paymentsJson = JSON.stringify(advancePayments);
               formData.append('payments', paymentsJson);

               // // include water_bill as required by backend
               // formData.append('water_bill', WATER_BILL.toString());

               if (receiptFile) {
                    formData.append('receipt', receiptFile);
               }

               const response = await fetch('http://localhost:8000/payments/advance', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                    body: formData,
               });

               const responseText = await response.text();

               if (!response.ok) {
                    let errorDetail = `HTTP ${response.status}: ${response.statusText}`;

                    try {
                         const errorJson = JSON.parse(responseText);
                         errorDetail = errorJson.detail || errorJson.message || JSON.stringify(errorJson);
                    } catch (e) {
                         errorDetail = responseText || errorDetail;
                    }

                    throw new Error(errorDetail);
               }

               const result = JSON.parse(responseText);

               alert(`✅ Advance payment submitted!\n\n${result.message}\n\nCreated ${result.payments?.length || 0} payment(s) with ${result.requests?.length || 0} request(s) for owner approval.`);

               fetchPayments();
               setShowAdvancePayment(false);

          } catch (err: any) {
               console.error('Advance payment error:', err);

               let userMessage = 'Failed to submit advance payment';
               if (err.message.includes('422')) {
                    userMessage = 'Validation error. Please check the data and try again.';
               } else if (err.message.includes('403')) {
                    userMessage = 'Access denied. Please check your permissions.';
               } else if (err.message.includes('404')) {
                    userMessage = 'Endpoint not found. Please contact administrator.';
               } else if (err.message.includes('Network Error')) {
                    userMessage = 'Network error. Please check your connection.';
               } else {
                    userMessage = err.message || 'Unknown error occurred';
               }

               alert(`Error: ${userMessage}`);
          } finally {
               setLoading(false);
          }
     };

     // Advance Payment Modal Component with renamed classes
     const AdvancePaymentModal = () => {
          const [months, setMonths] = useState(1);
          const [receiptFile, setReceiptFile] = useState<File | null>(null);

          const totalAmount = rentAmount * months;

          const handleSubmit = (e: React.FormEvent) => {
               e.preventDefault();
               handleAdvancePayment(months, receiptFile || undefined);
          };

          const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
               const file = e.target.files?.[0];
               if (file) {
                    setReceiptFile(file);
               }
          };

          return (
               <div className="advance-modal-overlay" onClick={() => setShowAdvancePayment(false)}>
                    <div className="advance-modal-container" onClick={(e) => e.stopPropagation()}>
                         {/* Header */}
                         <div className="advance-modal-header">
                              <div className="advance-header-content">
                                   <DollarSign className="advance-header-icon" size={28} />
                                   <div className="advance-header-text">
                                        <h2 className="advance-modal-title">Advance Payment</h2>
                                        <p className="advance-modal-subtitle">Pay for multiple months in advance</p>
                                   </div>
                              </div>
                              <button
                                   className="advance-close-btn"
                                   onClick={() => setShowAdvancePayment(false)}
                                   aria-label="Close"
                              >
                                   <X size={20} />
                              </button>
                         </div>

                         {/* Form Content */}
                         <form onSubmit={handleSubmit} className="advance-form">
                              {/* Months Selection */}
                              <div className="advance-form-group">
                                   <label className="advance-form-label">
                                        <Calendar className="advance-label-icon" size={16} />
                                        Number of Months to Advance Pay
                                   </label>
                                   <select
                                        className="advance-form-select"
                                        value={months}
                                        onChange={(e) => setMonths(parseInt(e.target.value))}
                                        required
                                   >
                                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(num => (
                                             <option key={num} value={num}>
                                                  {num} month{num > 1 ? 's' : ''}
                                             </option>
                                        ))}
                                   </select>
                                   <p className="advance-form-hint">
                                        Select how many months you want to pay in advance
                                   </p>
                              </div>

                              {/* Monthly Rent */}
                              <div className="advance-form-group">
                                   <label className="advance-form-label">Monthly Rent Amount</label>
                                   <div className="advance-readonly-field">
                                        <span className="advance-amount-value">{formatCurrency(rentAmount)}</span>
                                        <span className="advance-amount-label">per month</span>
                                   </div>
                              </div>

                              {/* Total Amount */}
                              <div className="advance-form-group">
                                   <label className="advance-form-label">Total Advance Amount</label>
                                   <div className="advance-total-field">
                                        <DollarSign className="advance-total-icon" size={24} />
                                        <span className="advance-total-amount">{formatCurrency(totalAmount)}</span>
                                   </div>
                                   <p className="advance-form-hint advance-breakdown-hint">
                                        {formatCurrency(rentAmount)} × {months} month{months > 1 ? 's' : ''}
                                   </p>
                              </div>

                              {/* Receipt Upload */}
                              <div className="advance-form-group">
                                   <label className="advance-form-label">
                                        <Upload className="advance-label-icon" size={16} />
                                        Upload Receipt (Optional)
                                   </label>
                                   <div className="advance-file-input-wrapper">
                                        <input
                                             type="file"
                                             id="advance-receipt-upload"
                                             className="advance-file-input"
                                             accept="image/*,.pdf"
                                             onChange={handleFileChange}
                                        />
                                        <label htmlFor="advance-receipt-upload" className="advance-file-label">
                                             <Upload size={20} />
                                             <span>Choose File</span>
                                        </label>
                                   </div>
                                   <p className="advance-form-hint">
                                        Upload proof of payment (JPG, PNG, or PDF, max 5MB)
                                   </p>

                                   {/* File Preview */}
                                   {receiptFile && (
                                        <div className="advance-file-preview">
                                             <div className="advance-file-preview-content">
                                                  <FileText className="advance-file-icon" size={20} />
                                                  <div className="advance-file-info">
                                                       <span className="advance-file-name">{receiptFile.name}</span>
                                                       <span className="advance-file-size">
                                                       {(receiptFile.size / 1024).toFixed(2)} KB
                                                  </span>
                                                  </div>
                                                  <button
                                                       type="button"
                                                       className="advance-file-remove"
                                                       onClick={() => setReceiptFile(null)}
                                                       aria-label="Remove file"
                                                  >
                                                       <X size={16} />
                                                  </button>
                                             </div>
                                        </div>
                                   )}
                              </div>

                              {/* Important Note */}
                              <div className="advance-info-box">
                                   <AlertCircle className="advance-info-icon" size={20} />
                                   <div className="advance-info-content">
                                        <h4 className="advance-info-title">Important Information</h4>
                                        <ul className="advance-info-list">
                                             <li>Advance payments will be created for the next {months} month{months > 1 ? 's' : ''}</li>
                                             <li>Each payment will be set to "unpaid" status initially</li>
                                             <li>Please ensure you have made the payment before submitting</li>
                                             {/*<li>Water bill of ₱200 will be included for each month</li>*/}
                                             <li>Your submission will be sent for owner approval</li>
                                        </ul>
                                   </div>
                              </div>

                              {/* Form Actions */}
                              <div className="advance-form-actions">
                                   <button
                                        type="submit"
                                        className="advance-btn advance-btn-primary"
                                        disabled={loading}
                                   >
                                        {loading ? (
                                             <>
                                                  <div className="advance-btn-spinner"></div>
                                                  Processing...
                                             </>
                                        ) : (
                                             <>
                                                  <CheckCircle size={18} />
                                                  Submit Advance Payment
                                             </>
                                        )}
                                   </button>
                                   <button
                                        type="button"
                                        className="advance-btn advance-btn-secondary"
                                        onClick={() => setShowAdvancePayment(false)}
                                        disabled={loading}
                                   >
                                        Cancel
                                   </button>
                              </div>
                         </form>
                    </div>
               </div>
          );
     };

// Don't forget to import these icons at the top of your file:
// import { DollarSign, X, Calendar, Upload, FileText, AlertCircle, CheckCircle } from "lucide-react";

     const generateReceiptContent = (payment: Payment | null) => {
          if (!payment) return null;

          const totalAmount = calculateTotal(payment);
          const currentDate = new Date().toLocaleDateString('en-US', {
               year: 'numeric',
               month: 'long',
               day: 'numeric',
               hour: '2-digit',
               minute: '2-digit'
          });

          return (
               <div className="tenant-receipt-content" ref={receiptRef}>
                    <div className="tenant-receipt-header">
                         <h1>PAYMENT RECEIPT</h1>
                         <p>Calonia Boarding House</p>
                         <p>Official Receipt</p>
                    </div>

                    <div className="tenant-grid-2 tenant-receipt-info">
                         <div className="tenant-form-group">
                              <label className="tenant-form-label">Receipt No:</label>
                              <div className="tenant-display-input">
                                   #{payment.payment_id}
                              </div>
                         </div>
                         <div className="tenant-form-group">
                              <label className="tenant-form-label">Date Issued:</label>
                              <div className="tenant-display-input">
                                   {currentDate}
                              </div>
                         </div>
                    </div>

                    <div className="tenant-receipt-section">
                         <h3>Tenant Information</h3>
                         <div className="tenant-grid-2">
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Tenant Name:</label>
                                   <div className="tenant-display-input">
                                        {user.name}
                                   </div>
                              </div>
                              <div className="tenant-form-group">
                                   <label className="tenant-form-label">Room No:</label>
                                   <div className="tenant-display-input">
                                        Room {payment.room_id}
                                   </div>
                              </div>
                         </div>
                    </div>

                    <div className="tenant-receipt-section">
                         <h3>Payment Details</h3>
                         <div className="tenant-payment-breakdown">
                              <div className="tenant-payment-breakdown-item">
                                   <span className="tenant-payment-breakdown-label">Rent:</span>
                                   <span className="tenant-payment-breakdown-value">{formatCurrency(payment.rent_bill)}</span>
                              </div>
                              <div className="tenant-payment-breakdown-item">
                                   <span className="tenant-payment-breakdown-label">Electricity:</span>
                                   <span className="tenant-payment-breakdown-value">{formatCurrency(payment.electricity_bill)}</span>
                              </div>
                              {/*<div className="tenant-payment-breakdown-item">*/}
                              {/*     <span className="tenant-payment-breakdown-label">Water:</span>*/}
                              {/*     <span className="tenant-payment-breakdown-value">{formatCurrency(payment.water_bill)}</span>*/}
                              {/*</div>*/}
                              <div className="tenant-payment-breakdown-item tenant-payment-total">
                                   <span className="tenant-payment-breakdown-label">Total Amount:</span>
                                   <span className="tenant-payment-breakdown-value tenant-payment-breakdown-total">
                                        {formatCurrency(totalAmount)}
                                   </span>
                              </div>
                         </div>
                    </div>

                    <div className="tenant-grid-2 tenant-receipt-status">
                         <div className="tenant-form-group">
                              <label className="tenant-form-label">Payment Status:</label>
                              <div className="tenant-display-input">
                                   <span className={`tenant-status-badge ${
                                        payment.status.toLowerCase() === 'paid' ? 'tenant-status-active' :
                                             payment.status.toLowerCase() === 'pending' ? 'tenant-status-pending' :
                                                  payment.status.toLowerCase() === 'rejected' ? 'tenant-status-rejected' :
                                                  'tenant-status-inactive'
                                   }`}>
                                        {payment.status.toUpperCase()}
                                        {hasPendingRequest(payment) && " (Awaiting Approval)"}
                                   </span>
                              </div>
                         </div>
                         <div className="tenant-form-group">
                              <label className="tenant-form-label">Due Date:</label>
                              <div className="tenant-display-input">
                                   {formatDate(payment.due_date)}
                              </div>
                         </div>
                    </div>

                    {payment.payment_date && (
                         <div className="tenant-form-group tenant-receipt-payment-date">
                              <label className="tenant-form-label">Payment Date:</label>
                              <div className="tenant-display-input">
                                   {formatDate(payment.payment_date)}
                              </div>
                         </div>
                    )}

                    <div className="tenant-receipt-footer">
                         <p>This is an official receipt for boarding house payment.</p>
                         <p>Please keep this receipt for your records.</p>
                    </div>
               </div>
          );
     };

     useEffect(() => {
          if (tenantId) fetchPayments();
     }, [tenantId]);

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

     const calculateTotal = (payment: Payment) => {
          return payment.rent_bill + payment.electricity_bill ;
     };

     // Payment row component - Simplified (viewing only)
     const PaymentRow = ({ payment }: { payment: Payment }) => {
          const totalAmount = calculateTotal(payment);
          const isRejected = isPaymentRejected(payment);
          const hasPending = hasPendingRequest(payment);

          return (
               <tr key={payment.payment_id}>
                    <td><strong>Room {payment.room_id}</strong></td>
                    <td>{formatCurrency(payment.rent_bill)}</td>
                    <td>{formatCurrency(payment.electricity_bill)}</td>
                    {/*<td>{formatCurrency(payment.water_bill)}</td>*/}
                    <td><strong>{formatCurrency(totalAmount)}</strong></td>
                    <td>
                         <span className={`tenant-status-badge ${
                              payment.status.toLowerCase() === 'paid' ? 'tenant-status-active' :
                                   payment.status.toLowerCase() === 'pending' ? 'tenant-status-pending' :
                                        payment.status.toLowerCase() === 'rejected' ? 'tenant-status-rejected' :
                                        payment.status.toLowerCase() === 'unpaid' ? 'tenant-status-unpaid' :
                                        'tenant-status-inactive'
                         }`}>
                              {payment.status.toUpperCase()}
                              {hasPending && " (Awaiting Approval)"}
                         </span>
                    </td>
                    <td>{formatDate(payment.due_date)}</td>
                    <td>{payment.payment_date ? formatDate(payment.payment_date) : "-"}</td>
                    <td>
                         <div className="tenant-action-buttons">
                              {/* Show "Delete" button for rejected payments */}
                              {isRejected && (
                                   <button
                                        className="tenant-btn tenant-btn-danger tenant-btn-sm"
                                        onClick={() => deletePayment(payment.payment_id)}
                                        disabled={deletingPaymentId === payment.payment_id}
                                   >
                                        <FiTrash2 />
                                        {deletingPaymentId === payment.payment_id ? 'Deleting...' : 'Delete'}
                                   </button>
                              )}

                              {/* Print and Download buttons */}
                              <button
                                   className="tenant-btn tenant-btn-secondary tenant-btn-sm"
                                   onClick={() => printReceipt(payment)}
                              >
                                   <FiPrinter /> Print
                              </button>
                              <button
                                   className="tenant-btn tenant-btn-secondary tenant-btn-sm"
                                   onClick={() => downloadReceipt(payment)}
                              >
                                   <FiDownload /> Download
                              </button>
                         </div>
                    </td>
               </tr>
          );
     };

     if (loading) return (
          <div className="tenant-container">
               <div className="tenant-empty-state">
                    <div className="tenant-empty-state-icon">⌛</div>
                    <p className="tenant-empty-state-text">Loading payment history...</p>
               </div>
          </div>
     );

     if (error) return (
          <div className="tenant-container">
               <div className="tenant-notification tenant-notification-error">
                    <FiCheckCircle /> Error: {error}
               </div>
          </div>
     );

     return (
          <div className="tenant-container">
               <div className="tenant-page-header">
                    <div className="tenant-page-header-flex">
                         <div className="tenant-header-content">
                              <FiCreditCard className="tenant-header-icon" />
                              <div>
                                   <h1>Payment History</h1>
                                   {/*<p className="tenant-page-subtitle">View and manage your payment records</p>*/}
                              </div>
                         </div>

                         <button
                           className="tenant-btn tenant-btn-primary"
                           onClick={() => setShowAdvancePayment(true)}
                           disabled={!roomId || rentAmount === 0}
                         >
                              <FiDollarSign /> Advance Pay
                         </button>
                    </div>
               </div>

               <div className="tenant-cards-grid">
                    <div className="tenant-card tenant-card-blue">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">{payments.length}</h3>
                                   <div className="tenant-icon-container">
                                        <FiCreditCard className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Total Records</h4>
                              <p className="tenant-card-subtitle">All payment transactions</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-green">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {payments.filter(p => p.status.toLowerCase() === 'paid').length}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiCheckCircle className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Paid Payments</h4>
                              <p className="tenant-card-subtitle">Successfully completed</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-orange">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {payments.filter(p => p.status.toLowerCase() === 'pending' || p.status.toLowerCase() === 'unpaid').length}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiCalendar className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Pending Payments</h4>
                              <p className="tenant-card-subtitle">Awaiting payment</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-red">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {payments.filter(p => p.status.toLowerCase() === 'rejected').length}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiX className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Rejected Payments</h4>
                              <p className="tenant-card-subtitle">Need attention</p>
                         </div>
                    </div>
               </div>

               <div className="tenant-details-section">
                    <h2><FiCreditCard className="tenant-header-icon" /> Payment History</h2>

                    {payments.length === 0 ? (
                         <div className="tenant-empty-state">
                              <div className="tenant-empty-state-icon">💰</div>
                              <p className="tenant-empty-state-text">No payment records found.</p>
                              <p className="tenant-page-subtitle">Your payment history will appear here once you have transactions.</p>
                         </div>
                    ) : (
                         <div className="tenant-table-container">
                              <table className="tenant-table">
                                   <thead>
                                   <tr>
                                        <th>Room ID</th>
                                        <th>Rent</th>
                                        <th>Electricity</th>
                                        {/*<th>Water</th>*/}
                                        <th>Total</th>
                                        <th>Status</th>
                                        <th>Due Date</th>
                                        <th>Payment Date</th>
                                        <th>Actions</th>
                                   </tr>
                                   </thead>
                                   <tbody>
                                   {payments.map((p) => (
                                        <PaymentRow key={p.payment_id} payment={p} />
                                   ))}
                                   </tbody>
                              </table>
                         </div>
                    )}

                    {payments.length > 0 && (
                         <div className="tenant-payment-summary">
                              <h3><FiDollarSign className="tenant-header-icon" /> Payment Summary</h3>
                              <div className="tenant-grid-4">
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Total Amount Paid:</label>
                                        <div className="tenant-display-input">
                                             {formatCurrency(
                                                  payments
                                                       .filter(p => p.status.toLowerCase() === 'paid')
                                                       .reduce((sum, p) => sum + calculateTotal(p), 0)
                                             )}
                                        </div>
                                   </div>
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Total Pending:</label>
                                        <div className="tenant-display-input">
                                             {formatCurrency(
                                                  payments
                                                       .filter(p => p.status.toLowerCase() === 'pending' || p.status.toLowerCase() === 'unpaid')
                                                       .reduce((sum, p) => sum + calculateTotal(p), 0)
                                             )}
                                        </div>
                                   </div>
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Total Rejected:</label>
                                        <div className="tenant-display-input">
                                             {formatCurrency(
                                                  payments
                                                       .filter(p => p.status.toLowerCase() === 'rejected')
                                                       .reduce((sum, p) => sum + calculateTotal(p), 0)
                                             )}
                                        </div>
                                   </div>
                                   <div className="tenant-form-group">
                                        <label className="tenant-form-label">Overall Total:</label>
                                        <div className="tenant-display-input">
                                             {formatCurrency(
                                                  payments.reduce((sum, p) => sum + calculateTotal(p), 0)
                                             )}
                                        </div>
                                   </div>
                              </div>
                         </div>
                    )}
               </div>

               {/* Advance Payment Modal */}
               {showAdvancePayment && <AdvancePaymentModal />}

               {/* Receipt Modal */}
               {showReceiptModal && selectedPayment && (
                    <div className="tenant-modal-overlay">
                         <div className="tenant-modal-content">
                              <button
                                   className="tenant-btn tenant-btn-danger tenant-modal-close-btn"
                                   onClick={() => setShowReceiptModal(false)}
                              >
                                   <FiX /> Close
                              </button>

                              {generateReceiptContent(selectedPayment)}

                              <div className="tenant-form-actions">
                                   <button
                                        className="tenant-btn tenant-btn-primary"
                                        onClick={() => printReceipt(selectedPayment)}
                                   >
                                        <FiPrinter /> Print Receipt
                                   </button>
                                   <button
                                        className="tenant-btn tenant-btn-secondary"
                                        onClick={() => downloadReceipt(selectedPayment)}
                                   >
                                        <FiDownload /> Download as Image
                                   </button>
                                   <button
                                        className="tenant-btn"
                                        onClick={() => setShowReceiptModal(false)}
                                   >
                                        Cancel
                                   </button>
                              </div>
                         </div>
                       </div>
               )}
          </div>
     );
}