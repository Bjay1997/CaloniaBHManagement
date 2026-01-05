import React, { useState } from 'react';
import { FiCalendar, FiUpload, FiDollarSign, FiX, FiDroplet } from 'react-icons/fi';
// import "../styles/advancepayment.css";

interface AdvancePaymentProps {
     tenantId: number;
     roomId: number;
     rentAmount: number;
     onClose: () => void;
     onSuccess: () => void;
}

export default function AdvancePayment({ tenantId, roomId, rentAmount, onClose, onSuccess }: AdvancePaymentProps) {
     const [months, setMonths] = useState(1);
     const [receiptFile, setReceiptFile] = useState<File | null>(null);
     const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState<string | null>(null);

     const token = sessionStorage.getItem("bh_token");

     // Fixed water bill amount
     const WATER_BILL = 200;
     // Fixed electricity bill (0 for advance payments)
     const ELECTRICITY_BILL = 0;

     const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (file) {
               setReceiptFile(file);
               const reader = new FileReader();
               reader.onloadend = () => {
                    setReceiptPreview(reader.result as string);
               };
               reader.readAsDataURL(file);
          }
     };

     const removeReceipt = () => {
          setReceiptFile(null);
          setReceiptPreview(null);
     };

     const calculateAdvancePayment = () => {
          const currentDate = new Date();
          const payments = [];

          for (let i = 0; i < months; i++) {
               const dueDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + i + 1, 1);
               const formattedDate = dueDate.toISOString().split('T')[0];

               const totalMonthly = rentAmount + ELECTRICITY_BILL + WATER_BILL;

               payments.push({
                    due_date: formattedDate,
                    amount: totalMonthly, // Total amount for the month
                    electricity_bill: ELECTRICITY_BILL,
                    water_bill: WATER_BILL,
                    rent_bill: rentAmount,
                    status: 'unpaid', // Changed from 'paid' to 'unpaid' since owner needs to approve
                    payment_date: null // Will be set when owner approves
               });
          }

          return payments;
     };

     const handleSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          setError(null);
          setLoading(true);

          try {
               const advancePayments = calculateAdvancePayment();
               const formData = new FormData();

               // Add receipt if exists
               if (receiptFile) {
                    formData.append('receipt', receiptFile);
               }

               formData.append('tenant_id', tenantId.toString());
               formData.append('room_id', roomId.toString());
               formData.append('months', months.toString());
               formData.append('rent_amount', rentAmount.toString());
               formData.append('water_bill', WATER_BILL.toString());

               formData.append('payments', JSON.stringify(advancePayments));

               const response = await fetch('http://localhost:8000/payments/advance', {
                    method: 'POST',
                    headers: {
                         'Authorization': `Bearer ${token}`,
                    },
                    body: formData,
               });

               if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.detail || 'Failed to process advance payment');
               }

               const result = await response.json();
               alert(`Advance payment submitted successfully! ${result.message}`);
               onSuccess();
               onClose();
          } catch (err: any) {
               console.error('Advance payment error:', err);
               setError(err.message || 'Failed to submit advance payment');
          } finally {
               setLoading(false);
          }
     };

     const monthlyTotal = rentAmount + ELECTRICITY_BILL + WATER_BILL;
     const totalAmount = monthlyTotal * months;

     return (
          <div className="advance-payment-modal-overlay">
               <div className="advance-payment-modal-container">
                    <div className="advance-payment-modal-header">
                         <div className="advance-payment-header-content">
                              <FiDollarSign className="advance-payment-header-icon" size={28} />
                              <div className="advance-payment-header-text">
                                   <h2 className="advance-payment-title">Advance Payment</h2>
                                   <p className="advance-payment-subtitle">Pay multiple months in advance</p>
                              </div>
                         </div>
                         <button className="advance-payment-close-btn" onClick={onClose} aria-label="Close">
                              <FiX size={20} />
                         </button>
                    </div>

                    <form onSubmit={handleSubmit} className="advance-payment-form">
                         <div className="advance-payment-form-group">
                              <label className="advance-payment-form-label">
                                   <FiCalendar className="advance-payment-label-icon" />
                                   Number of Months to Advance Pay
                              </label>
                              <select
                                   className="advance-payment-form-select"
                                   value={months}
                                   onChange={(e) => setMonths(parseInt(e.target.value))}
                                   required
                              >
                                   {[1, 2, 3, 4, 5, 6].map(num => (
                                        <option key={num} value={num}>{num} month{num > 1 ? 's' : ''}</option>
                                   ))}
                              </select>
                              <p className="advance-payment-form-hint">Select how many months you want to pay in advance</p>
                         </div>

                         {/* Monthly Breakdown */}
                         <div className="advance-payment-breakdown-container">
                              <label className="advance-payment-form-label">Monthly Bill Breakdown</label>
                              <div className="advance-payment-breakdown">
                                   <div className="advance-payment-breakdown-item">
                                        <span className="advance-payment-breakdown-label">Rent:</span>
                                        <span className="advance-payment-breakdown-value">
                  {formatCurrency(rentAmount)}
                </span>
                                   </div>
                                   <div className="advance-payment-breakdown-item">
                <span className="advance-payment-breakdown-label">
                  <FiDroplet className="advance-payment-icon" />
                  Water Bill:
                </span>
                                        <span className="advance-payment-breakdown-value">
                  {formatCurrency(WATER_BILL)}
                </span>
                                   </div>
                                   <div className="advance-payment-breakdown-item">
                                        <span className="advance-payment-breakdown-label">Electricity Bill:</span>
                                        <span className="advance-payment-breakdown-value">
                  {formatCurrency(ELECTRICITY_BILL)}
                </span>
                                   </div>
                                   <div className="advance-payment-breakdown-item advance-payment-breakdown-total">
                                        <span className="advance-payment-breakdown-label">Total per Month:</span>
                                        <span className="advance-payment-breakdown-value advance-payment-total-value">
                  <strong>{formatCurrency(monthlyTotal)}</strong>
                </span>
                                   </div>
                              </div>
                         </div>

                         <div className="advance-payment-total-container">
                              <label className="advance-payment-form-label">
                                   Total Advance Amount ({months} month{months > 1 ? 's' : ''})
                              </label>
                              <div className="advance-payment-total-amount">
                                   <strong>{formatCurrency(totalAmount)}</strong>
                              </div>
                              <p className="advance-payment-total-description">
                                   {formatCurrency(monthlyTotal)} × {months} month{months > 1 ? 's' : ''} = {formatCurrency(totalAmount)}
                              </p>
                         </div>

                         <div className="advance-payment-upload-container">
                              <label className="advance-payment-form-label">
                                   <FiUpload className="advance-payment-label-icon" />
                                   Upload Receipt (Optional)
                              </label>
                              <input
                                   type="file"
                                   className="advance-payment-file-input"
                                   accept="image/*,.pdf"
                                   onChange={handleFileChange}
                                   id="receipt-upload"
                              />
                              <label htmlFor="receipt-upload" className="advance-payment-file-label">
                                   <FiUpload className="advance-payment-file-icon" />
                                   <span className="advance-payment-file-text">Choose file</span>
                              </label>
                              <p className="advance-payment-form-hint">Upload proof of payment (image or PDF)</p>

                              {receiptPreview && (
                                   <div className="advance-payment-receipt-preview">
                                        <div className="advance-payment-receipt-header">
                                             <span className="advance-payment-receipt-title">Uploaded Receipt</span>
                                             <button
                                                  type="button"
                                                  className="advance-payment-remove-btn"
                                                  onClick={removeReceipt}
                                             >
                                                  Remove
                                             </button>
                                        </div>
                                        {receiptFile?.type.startsWith('image/') ? (
                                             <div className="advance-payment-receipt-image-container">
                                                  <img
                                                       src={receiptPreview}
                                                       alt="Receipt preview"
                                                       className="advance-payment-receipt-image"
                                                  />
                                             </div>
                                        ) : (
                                             <div className="advance-payment-receipt-file">
                                                  <FiUpload size={24} className="advance-payment-receipt-file-icon" />
                                                  <span className="advance-payment-receipt-file-name">{receiptFile?.name}</span>
                                             </div>
                                        )}
                                   </div>
                              )}
                         </div>

                         {error && (
                              <div className="advance-payment-error-message">
                                   <span className="advance-payment-error-text">{error}</span>
                              </div>
                         )}

                         <div className="advance-payment-actions">
                              <button
                                   type="submit"
                                   className="advance-payment-submit-btn"
                                   disabled={loading}
                              >
                                   {loading ? 'Processing...' : 'Submit Advance Payment'}
                              </button>
                              <button
                                   type="button"
                                   className="advance-payment-cancel-btn"
                                   onClick={onClose}
                                   disabled={loading}
                              >
                                   Cancel
                              </button>
                         </div>
                    </form>

                    <div className="advance-payment-note">
                         <p className="advance-payment-note-title"><strong>Note:</strong> Advance payments will be created for the next {months} month(s) with:</p>
                         <ul className="advance-payment-note-list">
                              <li className="advance-payment-note-item">Rent: {formatCurrency(rentAmount)} per month</li>
                              <li className="advance-payment-note-item">Water: {formatCurrency(WATER_BILL)} per month (fixed)</li>
                              <li className="advance-payment-note-item">Electricity: {formatCurrency(ELECTRICITY_BILL)} (to be calculated monthly)</li>
                              <li className="advance-payment-note-item">Status set to "unpaid" awaiting owner approval</li>
                         </ul>
                         <p className="advance-payment-note-text">A payment request will be created for each month. Please ensure you have made the payment before submitting.</p>
                    </div>
               </div>
          </div>
     );
}

// Helper function to format currency
function formatCurrency(amount: number): string {
     return new Intl.NumberFormat('en-PH', {
          style: 'currency',
          currency: 'PHP',
          minimumFractionDigits: 2
     }).format(amount);
}