import React, { useEffect, useState } from "react";
import "../styles/sharedstyle.css";
import { FiDollarSign, FiCheck, FiX, FiEye, FiCalendar, FiFileText, FiDownload, FiAlertCircle, FiImage } from "react-icons/fi";

interface PaymentRequest {
     month: string;
     request_id: number;
     tenant_name: string;
     room_number: string;
     due_date: string;
     receipt_img?: string | null;
}

interface AdvancePayment {
     payment_id: number;
     tenant_name: string;
     room_number: string;
     due_date: string;
     amount: number;
     receipt_img: string | null;
     payment_date: string | null;
     status: string;
     electricity_bill: number;
     water_bill: number;
     rent_bill: number;
     created_at: string;
}

interface PaymentNotificationProps {
     batchAction?: 'approve' | 'reject' | null;
}

// Helper function to get proper receipt URL
const getReceiptUrl = (receiptPath: string | null | undefined): string | null => {
     if (!receiptPath) return null;

     // Debug: log what we're getting
     console.log("Receipt path from backend:", receiptPath);

     // If already a full URL, return as-is
     if (receiptPath.startsWith('http')) {
          return receiptPath;
     }

     // Remove any leading slash
     const cleanPath = receiptPath.startsWith('/') ? receiptPath.substring(1) : receiptPath;

     // Construct full URL
     const fullUrl = `http://localhost:8000/uploads/${cleanPath}`;
     console.log("Constructed full URL:", fullUrl);

     return fullUrl;
};

export default function PaymentNotification({ batchAction }: PaymentNotificationProps) {
     const [requests, setRequests] = useState<PaymentRequest[]>([]);
     const [advancePayments, setAdvancePayments] = useState<AdvancePayment[]>([]);
     const [loading, setLoading] = useState(true);
     const [error, setError] = useState<string | null>(null);
     const [selectedPayment, setSelectedPayment] = useState<AdvancePayment | null>(null);
     const [showPaymentDetails, setShowPaymentDetails] = useState(false);
     const [receiptPreview, setReceiptPreview] = useState<{url: string, name: string} | null>(null);
     const [processingBatch, setProcessingBatch] = useState<boolean>(false);

     const token = sessionStorage.getItem("bh_token");

     // Fetch payment requests (regular payment confirmations)
     const fetchPaymentRequests = async () => {
          try {
               const res = await fetch("http://localhost:8000/payments/requests/pending", {
                    headers: {
                         "Content-Type": "application/json",
                         Authorization: `Bearer ${token}`
                    },
               });

               if (!res.ok) {
                    console.log("Payment requests endpoint failed, using empty array");
                    setRequests([]);
                    return;
               }

               const data = await res.json();
               console.log("Fetched payment requests:", data);
               if (Array.isArray(data)) {
                    setRequests(data);
               } else {
                    setRequests([]);
               }
          } catch (err: any) {
               console.error("Error fetching payment requests:", err);
               setRequests([]);
          }
     };

     // Fetch advance payments that need approval
     const fetchAdvancePayments = async () => {
          try {
               const res = await fetch("http://localhost:8000/payments/pending", {
                    headers: {
                         "Content-Type": "application/json",
                         Authorization: `Bearer ${token}`
                    },
               });

               if (res.ok) {
                    const pendingPayments = await res.json();
                    console.log("Pending payments:", pendingPayments);

                    if (pendingPayments.length > 0) {
                         const paymentsWithInfo: AdvancePayment[] = [];

                         for (const payment of pendingPayments) {
                              try {
                                   let roomInfo = null;
                                   let tenantInfo = null;

                                   const roomRes = await fetch(`http://localhost:8000/rooms/${payment.room_id}`, {
                                        headers: { "Content-Type": "application/json" },
                                   });

                                   if (roomRes.ok) {
                                        roomInfo = await roomRes.json();

                                        if (roomInfo.user_id) {
                                             const tenantRes = await fetch(`http://localhost:8000/users/${roomInfo.user_id}`, {
                                                  headers: { "Content-Type": "application/json" },
                                             });

                                             if (tenantRes.ok) {
                                                  tenantInfo = await tenantRes.json();
                                             }
                                        }
                                   }

                                   paymentsWithInfo.push({
                                        payment_id: payment.payment_id,
                                        tenant_name: tenantInfo ? `${tenantInfo.first_name} ${tenantInfo.last_name}` : `Tenant for Room ${payment.room_id}`,
                                        room_number: roomInfo?.room_number || `Room ${payment.room_id}`,
                                        due_date: payment.due_date,
                                        amount: payment.rent_bill + payment.electricity_bill + payment.water_bill,
                                        receipt_img: payment.receipt_img,
                                        payment_date: payment.payment_date,
                                        status: payment.status,
                                        electricity_bill: payment.electricity_bill,
                                        water_bill: payment.water_bill,
                                        rent_bill: payment.rent_bill,
                                        created_at: payment.created_at
                                   });
                              } catch (err) {
                                   console.error("Error fetching payment details:", err);
                                   paymentsWithInfo.push({
                                        payment_id: payment.payment_id,
                                        tenant_name: `Tenant for Room ${payment.room_id}`,
                                        room_number: `Room ${payment.room_id}`,
                                        due_date: payment.due_date,
                                        amount: payment.rent_bill + payment.electricity_bill + payment.water_bill,
                                        receipt_img: payment.receipt_img,
                                        payment_date: payment.payment_date,
                                        status: payment.status,
                                        electricity_bill: payment.electricity_bill,
                                        water_bill: payment.water_bill,
                                        rent_bill: payment.rent_bill,
                                        created_at: payment.created_at
                                   });
                              }
                         }

                         setAdvancePayments(paymentsWithInfo);
                    } else {
                         setAdvancePayments([]);
                    }
               } else {
                    console.log("Payments endpoint failed");
                    setAdvancePayments([]);
               }
          } catch (err: any) {
               console.error('Error fetching advance payments:', err);
               setAdvancePayments([]);
          }
     };

     // Handle batch approve/reject all payments
     const handleBatchAction = async (action: 'approve' | 'reject') => {
          if (processingBatch) return;

          const totalItems = requests.length + advancePayments.length;
          if (totalItems === 0) {
               alert("No pending payments to process");
               return;
          }

          if (!window.confirm(`Are you sure you want to ${action} all ${totalItems} pending payments?`)) {
               return;
          }

          setProcessingBatch(true);

          try {
               const results = {
                    success: 0,
                    failed: 0,
                    errors: [] as string[]
               };

               // Process regular payment requests
               for (const req of requests) {
                    try {
                         const endpoint = action === 'approve'
                              ? `http://localhost:8000/payments/requests/${req.request_id}/approve`
                              : `http://localhost:8000/payments/requests/${req.request_id}/reject`;

                         const res = await fetch(endpoint, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                         });

                         if (res.ok) {
                              results.success++;
                         } else {
                              results.failed++;
                              const errorText = await res.text();
                              results.errors.push(`Request ${req.request_id}: ${errorText}`);
                         }
                    } catch (err: any) {
                         results.failed++;
                         results.errors.push(`Request ${req.request_id}: ${err.message}`);
                    }
               }

               // Process advance payments
               for (const payment of advancePayments) {
                    try {
                         const endpoint = `http://localhost:8000/payments/${payment.payment_id}/${action}`;

                         const res = await fetch(endpoint, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                         });

                         if (res.ok) {
                              results.success++;
                         } else {
                              results.failed++;
                              const errorText = await res.text();
                              results.errors.push(`Payment ${payment.payment_id}: ${errorText}`);
                         }
                    } catch (err: any) {
                         results.failed++;
                         results.errors.push(`Payment ${payment.payment_id}: ${err.message}`);
                    }
               }

               // Show results
               if (results.failed === 0) {
                    alert(`Successfully ${action === 'approve' ? 'approved' : 'rejected'} all ${results.success} payments!`);
               } else {
                    alert(`Processed ${results.success} payments successfully, ${results.failed} failed.\n\nErrors:\n${results.errors.join('\n')}`);
               }

               // Refresh data
               await fetchAllData();

          } catch (err: any) {
               console.error("Batch action error:", err);
               alert(`Error processing batch action: ${err.message}`);
          } finally {
               setProcessingBatch(false);
          }
     };

     // Handle confirm for regular payment requests
     const handleConfirm = async (id: number, approve: boolean) => {
          try {
               if (approve) {
                    const endpoint = `http://localhost:8000/payments/requests/${id}/approve`;

                    const res = await fetch(endpoint, {
                         method: "POST",
                         headers: {
                              "Content-Type": "application/json",
                         },
                    });

                    if (!res.ok) {
                         const errorText = await res.text();
                         throw new Error(`Action failed: ${errorText}`);
                    }

                    alert('Payment request approved successfully!');
               } else {
                    const endpoint = `http://localhost:8000/payments/requests/${id}/reject`;

                    const res = await fetch(endpoint, {
                         method: "POST",
                         headers: {
                              "Content-Type": "application/json",
                         },
                    });

                    if (!res.ok) {
                         const errorText = await res.text();
                         throw new Error(`Failed to reject payment request: ${errorText}`);
                    }

                    alert('Payment request rejected successfully! Tenant will be notified.');
               }

               fetchPaymentRequests();
          } catch (err) {
               console.error(err);
               alert("Error processing request");
          }
     };

     // Handle advance payment approval
     const handleAdvancePaymentConfirm = async (paymentId: number, approve: boolean) => {
          try {
               if (approve) {
                    const updateRes = await fetch(`http://localhost:8000/payments/${paymentId}/approve`, {
                         method: "PUT",
                         headers: {
                              "Content-Type": "application/json",
                         },
                    });

                    if (!updateRes.ok) {
                         const errorText = await updateRes.text();
                         throw new Error(`Failed to update payment: ${errorText}`);
                    }

                    alert('Advance payment approved successfully!');
               } else {
                    const updateRes = await fetch(`http://localhost:8000/payments/${paymentId}/reject`, {
                         method: "PUT",
                         headers: {
                              "Content-Type": "application/json",
                         },
                    });

                    if (!updateRes.ok) {
                         const errorText = await updateRes.text();
                         throw new Error(`Failed to reject payment: ${errorText}`);
                    }

                    alert('Advance payment rejected! Tenant will be notified.');
               }

               fetchAdvancePayments();
          } catch (err: any) {
               console.error(err);
               alert(`Error: ${err.message}`);
          }
     };

     // View payment details
     const viewPaymentDetails = (payment: AdvancePayment) => {
          setSelectedPayment(payment);
          setShowPaymentDetails(true);
     };

     // Show receipt preview
     const showReceiptPreview = (receiptUrl: string | null, fileName: string) => {
          if (!receiptUrl) {
               alert("No receipt available");
               return;
          }

          const fullUrl = getReceiptUrl(receiptUrl);
          console.log("Preview URL:", fullUrl);

          // Test if image loads before showing
          const testImg = new Image();
          testImg.onload = () => {
               console.log("Image loads successfully, showing preview");
               setReceiptPreview({
                    url: fullUrl,
                    name: fileName || 'receipt'
               });
          };
          testImg.onerror = () => {
               console.error("Failed to load image:", fullUrl);
               alert(`Cannot load receipt image. Please check the URL:\n${fullUrl}`);
          };
          testImg.src = fullUrl;
     };

     // Close receipt preview
     const closeReceiptPreview = () => {
          setReceiptPreview(null);
     };

     // Download receipt
     const downloadReceipt = (receiptUrl: string | null, fileName: string) => {
          if (!receiptUrl) {
               alert("No receipt available to download");
               return;
          }

          const fullUrl = getReceiptUrl(receiptUrl);
          console.log("Download URL:", fullUrl);

          const link = document.createElement('a');
          link.href = fullUrl;
          link.download = fileName || 'receipt';
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
     };

     const fetchAllData = async () => {
          setLoading(true);
          setError(null);

          await Promise.all([
               fetchPaymentRequests(),
               fetchAdvancePayments()
          ]);
          setLoading(false);
     };

     // Effect for batch action from parent
     useEffect(() => {
          if (batchAction) {
               handleBatchAction(batchAction);
          }
     }, [batchAction]);

     useEffect(() => {
          fetchAllData();
          const interval = setInterval(fetchAllData, 30000);
          return () => clearInterval(interval);
     }, []);

     const totalNotifications = requests.length + advancePayments.length;

     // Format currency
     const formatCurrency = (amount: number) => {
          return new Intl.NumberFormat('en-PH', {
               style: 'currency',
               currency: 'PHP',
               minimumFractionDigits: 0
          }).format(amount);
     };

     // Format date
     const formatDate = (dateString: string | null) => {
          if (!dateString) return "Not specified";
          try {
               const date = new Date(dateString);
               return date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
               });
          } catch (err) {
               return dateString;
          }
     };

     // Check if file is an image
     const isImageFile = (fileName: string | null) => {
          if (!fileName) return false;
          return fileName.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/i);
     };

     // Debug function to check receipt URLs
     const debugReceiptUrls = () => {
          console.log("=== DEBUG RECEIPT URLS ===");

          // Check regular requests
          requests.forEach((req, index) => {
               console.log(`Request ${index} (ID: ${req.request_id}):`);
               console.log("  - Path from backend:", req.receipt_img);
               console.log("  - Full URL:", getReceiptUrl(req.receipt_img));
          });

          // Check advance payments
          advancePayments.forEach((payment, index) => {
               console.log(`Advance Payment ${index} (ID: ${payment.payment_id}):`);
               console.log("  - Path from backend:", payment.receipt_img);
               console.log("  - Full URL:", getReceiptUrl(payment.receipt_img));
          });
     };

     // Loading state
     if (loading) return (
          <div className="shared-notification-card">
               <div className="shared-notification-header">
                    <FiDollarSign className="shared-notification-icon" />
                    <h3>Payment Notifications</h3>
                    <span className="shared-notification-count">Loading...</span>
               </div>
               <div className="shared-empty-state">
                    <div className="shared-loading-spinner"></div>
                    <p className="shared-empty-state-text">Loading notifications...</p>
               </div>
          </div>
     );

     return (
          <>
               <div className="shared-notification-card">
                    {/* Debug button - you can remove this after testing */}
                    <button
                         onClick={debugReceiptUrls}
                         className="shared-btn shared-btn-sm shared-btn-secondary"
                         style={{ marginBottom: '10px', fontSize: '12px', padding: '5px 10px' }}
                    >
                         Debug Receipt URLs
                    </button>

                    {/* Batch Action Confirmation */}
                    {processingBatch && (
                         <div className="batch-action-confirmation batch-confirm-processing">
                              <div className="shared-loading-spinner"></div>
                              <span>Processing batch action...</span>
                         </div>
                    )}

                    {totalNotifications === 0 ? (
                         <div className="shared-empty-state">
                              <p className="shared-empty-state-text">No payment notifications pending</p>
                         </div>
                    ) : (
                         <div className="shared-notification-list">
                              {/* Regular Payment Requests */}
                              {requests.length > 0 && (
                                   <div className="shared-notification-section">
                                        <div className="notif-section-subheader">
                                             <h4>Payment Confirmations</h4>
                                             <span className="notif-subheader-count">{requests.length} pending</span>
                                        </div>
                                        {requests.map(req => (
                                             <div key={req.request_id} className="shared-notification-item">
                                                  <div className="shared-notification-content">
                                                       <p>
                                                            Tenant <strong>{req.tenant_name}</strong> in Room <strong>{req.room_number}</strong>
                                                            wants to mark payment for <strong>{req.month}</strong> as paid.
                                                       </p>
                                                       <div className="shared-notification-meta">
                                                            <span><FiCalendar /> Due: {formatDate(req.due_date)}</span>
                                                       </div>

                                                       {/* Show receipt for regular payment requests if available */}
                                                       {req.receipt_img && (
                                                            <div className="shared-receipt-preview-inline">
                                                                 <div className="shared-receipt-preview-header">
                                                                      <FiImage size={14} />
                                                                      <span>Receipt Attached:</span>
                                                                 </div>
                                                                 <div className="shared-receipt-thumbnail-container">
                                                                      {isImageFile(req.receipt_img) ? (
                                                                           <img
                                                                                src={getReceiptUrl(req.receipt_img)}
                                                                                alt="Receipt thumbnail"
                                                                                className="shared-receipt-thumbnail"
                                                                                onClick={() => showReceiptPreview(req.receipt_img || null, `receipt_${req.request_id}`)}
                                                                                onError={(e) => {
                                                                                     console.error("Failed to load thumbnail:", e.currentTarget.src);
                                                                                     e.currentTarget.style.display = 'none';
                                                                                     // Show fallback
                                                                                     const parent = e.currentTarget.parentElement;
                                                                                     if (parent) {
                                                                                          parent.innerHTML = `
                                                                                               <div class="shared-receipt-file-thumbnail">
                                                                                                    <FiFileText size={24} />
                                                                                                    <span>Image not available</span>
                                                                                               </div>
                                                                                          `;
                                                                                     }
                                                                                }}
                                                                           />
                                                                      ) : (
                                                                           <div
                                                                                className="shared-receipt-file-thumbnail"
                                                                                onClick={() => showReceiptPreview(req.receipt_img || null, `receipt_${req.request_id}`)}
                                                                           >
                                                                                <FiFileText size={24} />
                                                                                <span>View Receipt</span>
                                                                           </div>
                                                                      )}
                                                                      <button
                                                                           className="shared-btn shared-btn-sm shared-btn-secondary shared-receipt-download-btn"
                                                                           onClick={() => downloadReceipt(req.receipt_img || null, `receipt_${req.request_id}`)}
                                                                      >
                                                                           <FiDownload size={12} />
                                                                      </button>
                                                                 </div>
                                                            </div>
                                                       )}
                                                  </div>
                                                  <div className="shared-action-buttons">
                                                       <button
                                                            className="shared-btn shared-btn-primary shared-btn-sm"
                                                            onClick={() => handleConfirm(req.request_id, true)}
                                                            disabled={processingBatch}
                                                       >
                                                            <FiCheck /> Approve
                                                       </button>
                                                       <button
                                                            className="shared-btn shared-btn-danger shared-btn-sm"
                                                            onClick={() => handleConfirm(req.request_id, false)}
                                                            disabled={processingBatch}
                                                       >
                                                            <FiX /> Reject
                                                       </button>
                                                  </div>
                                             </div>
                                        ))}
                                   </div>
                              )}

                              {/* Advance Payments */}
                              {advancePayments.length > 0 && (
                                   <div className="shared-notification-section">
                                        <div className="notif-section-subheader">
                                             <h4>Advance Payments Pending Approval</h4>
                                             <span className="notif-subheader-count">{advancePayments.length} pending</span>
                                        </div>
                                        {advancePayments.map(payment => (
                                             <div key={payment.payment_id} className="shared-notification-item">
                                                  <div className="shared-notification-content">
                                                       <p>
                                                            <strong>{payment.tenant_name}</strong> in Room <strong>{payment.room_number}</strong>
                                                            submitted an advance payment.
                                                       </p>
                                                       <div className="shared-notification-meta">
                                                            <span><FiCalendar /> Due: {formatDate(payment.due_date)}</span>
                                                            <span><FiDollarSign /> Amount: {formatCurrency(payment.amount)}</span>
                                                            <span>Submitted: {formatDate(payment.created_at)}</span>
                                                       </div>

                                                       {/* Show receipt for advance payments */}
                                                       {payment.receipt_img && (
                                                            <div className="shared-receipt-preview-inline">
                                                                 <div className="shared-receipt-preview-header">
                                                                      <FiImage size={14} />
                                                                      <span>Payment Receipt:</span>
                                                                 </div>
                                                                 <div className="shared-receipt-thumbnail-container">
                                                                      {isImageFile(payment.receipt_img) ? (
                                                                           <img
                                                                                src={getReceiptUrl(payment.receipt_img)}
                                                                                alt="Receipt thumbnail"
                                                                                className="shared-receipt-thumbnail"
                                                                                onClick={() => showReceiptPreview(payment.receipt_img, `receipt_${payment.payment_id}`)}
                                                                                onError={(e) => {
                                                                                     console.error("Failed to load thumbnail:", e.currentTarget.src);
                                                                                     e.currentTarget.style.display = 'none';
                                                                                     // Show fallback
                                                                                     const parent = e.currentTarget.parentElement;
                                                                                     if (parent) {
                                                                                          parent.innerHTML = `
                                                                                               <div class="shared-receipt-file-thumbnail">
                                                                                                    <FiFileText size={24} />
                                                                                                    <span>Image not available</span>
                                                                                               </div>
                                                                                          `;
                                                                                     }
                                                                                }}
                                                                           />
                                                                      ) : (
                                                                           <div
                                                                                className="shared-receipt-file-thumbnail"
                                                                                onClick={() => showReceiptPreview(payment.receipt_img, `receipt_${payment.payment_id}`)}
                                                                           >
                                                                                <FiFileText size={24} />
                                                                                <span>View Receipt</span>
                                                                           </div>
                                                                      )}
                                                                      <button
                                                                           className="shared-btn shared-btn-sm shared-btn-secondary shared-receipt-download-btn"
                                                                           onClick={() => downloadReceipt(payment.receipt_img, `receipt_${payment.payment_id}.${payment.receipt_img?.split('.').pop()}`)}
                                                                      >
                                                                           <FiDownload size={12} />
                                                                      </button>
                                                                 </div>
                                                            </div>
                                                       )}
                                                  </div>
                                                  <div className="shared-action-buttons">
                                                       <button
                                                            className="shared-btn shared-btn-secondary shared-btn-sm"
                                                            onClick={() => viewPaymentDetails(payment)}
                                                            disabled={processingBatch}
                                                       >
                                                            <FiEye /> Details
                                                       </button>
                                                       <button
                                                            className="shared-btn shared-btn-primary shared-btn-sm"
                                                            onClick={() => handleAdvancePaymentConfirm(payment.payment_id, true)}
                                                            disabled={processingBatch}
                                                       >
                                                            <FiCheck /> Approve
                                                       </button>
                                                       <button
                                                            className="shared-btn shared-btn-danger shared-btn-sm"
                                                            onClick={() => handleAdvancePaymentConfirm(payment.payment_id, false)}
                                                            disabled={processingBatch}
                                                       >
                                                            <FiX /> Reject
                                                       </button>
                                                  </div>
                                             </div>
                                        ))}
                                   </div>
                              )}
                         </div>
                    )}
               </div>

               {/* Receipt Preview Modal */}
               {receiptPreview && (
                    <div className="shared-modal-overlay" onClick={closeReceiptPreview}>
                         <div className="shared-modal shared-modal-lg" onClick={(e) => e.stopPropagation()}>
                              <div className="shared-modal-header">
                                   <div className="shared-modal-header-content">
                                        <div className="shared-modal-header-icon-container">
                                             <FiImage className="shared-modal-header-icon" size={28} />
                                        </div>
                                        <div>
                                             <h2>Receipt Preview</h2>
                                             <p className="shared-modal-subtitle">
                                                  {receiptPreview.name}
                                             </p>
                                        </div>
                                   </div>
                                   <button
                                        className="shared-modal-close-btn"
                                        onClick={closeReceiptPreview}
                                        aria-label="Close"
                                   >
                                        <FiX size={20} />
                                   </button>
                              </div>

                              <div className="shared-modal-body">
                                   <div className="shared-receipt-full-preview">
                                        <img
                                             src={receiptPreview.url}
                                             alt="Receipt"
                                             className="shared-receipt-full-image"
                                             onError={(e) => {
                                                  console.error("Failed to load preview image:", e.currentTarget.src);
                                                  (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="%23666" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
                                             }}
                                        />
                                   </div>
                              </div>

                              <div className="shared-modal-footer">
                                   <div className="shared-action-buttons">
                                        <button
                                             className="shared-btn shared-btn-primary"
                                             onClick={() => {
                                                  const link = document.createElement('a');
                                                  link.href = receiptPreview.url;
                                                  link.download = receiptPreview.name;
                                                  link.click();
                                             }}
                                        >
                                             <FiDownload /> Download
                                        </button>
                                        <button
                                             className="shared-btn"
                                             onClick={closeReceiptPreview}
                                        >
                                             Close
                                        </button>
                                   </div>
                              </div>
                         </div>
                    </div>
               )}

               {/* Payment Details Modal */}
               {showPaymentDetails && selectedPayment && (
                    <div className="shared-modal-overlay">
                         <div className="shared-modal shared-modal-lg">
                              <div className="shared-modal-header">
                                   <div className="shared-modal-header-content">
                                        <div className="shared-modal-header-icon-container">
                                             <FiDollarSign className="shared-modal-header-icon" size={28} />
                                        </div>
                                        <div>
                                             <h2>Advance Payment Details</h2>
                                             <p className="shared-modal-subtitle">
                                                  Payment ID: {selectedPayment.payment_id} • Status: {selectedPayment.status}
                                             </p>
                                        </div>
                                   </div>
                                   <button
                                        className="shared-modal-close-btn"
                                        onClick={() => setShowPaymentDetails(false)}
                                        aria-label="Close"
                                   >
                                        <FiX size={20} />
                                   </button>
                              </div>

                              <div className="shared-modal-body">
                                   <div className="shared-info-grid">
                                        <div className="shared-info-item">
                                             <label>Tenant Name</label>
                                             <p><strong>{selectedPayment.tenant_name}</strong></p>
                                        </div>
                                        <div className="shared-info-item">
                                             <label>Room Number</label>
                                             <p><strong>{selectedPayment.room_number}</strong></p>
                                        </div>
                                        <div className="shared-info-item">
                                             <label>Payment Amount</label>
                                             <p className="shared-amount-text">{formatCurrency(selectedPayment.amount)}</p>
                                        </div>
                                        <div className="shared-info-item">
                                             <label>Due Date</label>
                                             <p>{formatDate(selectedPayment.due_date)}</p>
                                        </div>
                                        <div className="shared-info-item">
                                             <label>Submitted On</label>
                                             <p>{formatDate(selectedPayment.created_at)}</p>
                                        </div>
                                        <div className="shared-info-item">
                                             <label>Payment Type</label>
                                             <p><span className="shared-status-badge shared-status-pending">Advance Payment</span></p>
                                        </div>
                                   </div>

                                   <div className="shared-payment-breakdown">
                                        <h3>Payment Breakdown</h3>
                                        <div className="shared-breakdown-list">
                                             <div className="shared-breakdown-item">
                                                  <span>Rent</span>
                                                  <span>{formatCurrency(selectedPayment.rent_bill)}</span>
                                             </div>
                                             <div className="shared-breakdown-item">
                                                  <span>Electricity</span>
                                                  <span>{formatCurrency(selectedPayment.electricity_bill)}</span>
                                             </div>
                                             <div className="shared-breakdown-item">
                                                  <span>Water</span>
                                                  <span>{formatCurrency(selectedPayment.water_bill)}</span>
                                             </div>
                                             <div className="shared-breakdown-item shared-breakdown-total">
                                                  <span><strong>Total Amount</strong></span>
                                                  <span><strong>{formatCurrency(selectedPayment.amount)}</strong></span>
                                             </div>
                                        </div>
                                   </div>

                                   {/* Receipt Section */}
                                   {selectedPayment.receipt_img ? (
                                        <div className="shared-receipt-section">
                                             <h3>Payment Receipt</h3>
                                             <div className="shared-receipt-container">
                                                  <div className="shared-receipt-preview">
                                                       {isImageFile(selectedPayment.receipt_img) ? (
                                                            <img
                                                                 src={getReceiptUrl(selectedPayment.receipt_img)}
                                                                 alt="Payment Receipt"
                                                                 className="shared-receipt-image"
                                                                 onError={(e) => {
                                                                      console.error("Failed to load receipt image:", e.currentTarget.src);
                                                                      (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="%23666" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
                                                                 }}
                                                            />
                                                       ) : (
                                                            <div className="shared-receipt-file">
                                                                 <FiFileText size={48} />
                                                                 <p>Receipt file uploaded</p>
                                                                 <p className="shared-receipt-filename">
                                                                      {selectedPayment.receipt_img.split('/').pop()}
                                                                 </p>
                                                            </div>
                                                       )}
                                                  </div>
                                                  <div className="shared-receipt-actions">
                                                       <button
                                                            className="shared-btn shared-btn-primary"
                                                            onClick={() => downloadReceipt(selectedPayment.receipt_img, `receipt_${selectedPayment.payment_id}.${selectedPayment.receipt_img?.split('.').pop()}`)}
                                                       >
                                                            <FiDownload /> Download Receipt
                                                       </button>
                                                       {isImageFile(selectedPayment.receipt_img) && (
                                                            <button
                                                                 className="shared-btn shared-btn-secondary"
                                                                 onClick={() => showReceiptPreview(selectedPayment.receipt_img, `receipt_${selectedPayment.payment_id}`)}
                                                            >
                                                                 <FiImage /> View Full Size
                                                            </button>
                                                       )}
                                                  </div>
                                             </div>
                                        </div>
                                   ) : (
                                        <div className="shared-empty-state">
                                             <FiFileText size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
                                             <p style={{ fontSize: '16px', color: '#666' }}>
                                                  No receipt uploaded for this payment
                                             </p>
                                        </div>
                                   )}
                              </div>

                              <div className="shared-modal-footer">
                                   <div className="shared-action-buttons">
                                        <button
                                             className="shared-btn shared-btn-primary"
                                             onClick={() => {
                                                  handleAdvancePaymentConfirm(selectedPayment.payment_id, true);
                                                  setShowPaymentDetails(false);
                                             }}
                                             disabled={processingBatch}
                                        >
                                             <FiCheck /> Approve Payment
                                        </button>
                                        <button
                                             className="shared-btn shared-btn-danger"
                                             onClick={() => {
                                                  handleAdvancePaymentConfirm(selectedPayment.payment_id, false);
                                                  setShowPaymentDetails(false);
                                             }}
                                             disabled={processingBatch}
                                        >
                                             <FiX /> Reject Payment
                                        </button>
                                        <button
                                             className="shared-btn"
                                             onClick={() => setShowPaymentDetails(false)}
                                             disabled={processingBatch}
                                        >
                                             Close
                                        </button>
                                   </div>
                              </div>
                         </div>
                    </div>
               )}
          </>
     );
}