import React, { useState } from "react";
import "../styles/sharedlayoutstyle.css";
import "../styles/sharedstyle.css";
import PaymentNotification from "../components/PaymentNotification";
import MaintenanceNotification from "../components/MaintenanceNotification";
import { FiBell, FiDollarSign, FiTool, FiCheckCircle, FiXCircle } from "react-icons/fi";
import { FaPeopleRoof, FaPesoSign } from "react-icons/fa6";


export default function OwnerNotification() {
     // State for managing batch actions
     const [paymentBatchAction, setPaymentBatchAction] = useState(null);
     const [maintenanceBatchAction, setMaintenanceBatchAction] = useState(null);

     // Handle batch actions
     const handleBatchAction = (section, action) => {
          if (section === 'payment') {
               setPaymentBatchAction(action);
               // In a real app, you would pass this to PaymentNotification component
               // or use context/state management
          } else if (section === 'maintenance') {
               setMaintenanceBatchAction(action);
               // In a real app, you would pass this to MaintenanceNotification component
          }

          // Show confirmation or perform action
          console.log(`${action} all ${section} notifications`);

          // Reset after 2 seconds
          setTimeout(() => {
               if (section === 'payment') {
                    setPaymentBatchAction(null);
               } else {
                    setMaintenanceBatchAction(null);
               }
          }, 2000);
     };

     return (
          <div className="dashboard-wrapper">
               <div className="shared-container">
                    {/* Page Header */}
                    <div className="shared-page-header">
                         <h1><FiBell className="shared-header-icon" /> Notifications</h1>
                         {/*<p className="shared-page-subtitle">Review pending requests and updates</p>*/}
                    </div>

                    {/* Notifications Layout */}
                    <div className="notif-layout">
                         {/* Payment Notifications Section */}
                         <div className="notif-section">
                              <div className="notif-section-header">
                                   <div className="notif-header-left">
                                        <FaPesoSign className="shared-header-icon" />
                                        <h2>Payment Notifications</h2>
                                   </div>
                                   <div className="notif-header-right">
                                        <div className="batch-actions">
                                             <button
                                                  className="shared-btn shared-btn-sm shared-btn-success batch-action-btn"
                                                  onClick={() => handleBatchAction('payment', 'approve')}
                                                  disabled={paymentBatchAction === 'approve'}
                                             >
                                                  <FiCheckCircle /> Approve All
                                             </button>
                                             <button
                                                  className="shared-btn shared-btn-sm shared-btn-danger batch-action-btn"
                                                  onClick={() => handleBatchAction('payment', 'reject')}
                                                  disabled={paymentBatchAction === 'reject'}
                                             >
                                                  <FiXCircle /> Reject All
                                             </button>
                                        </div>
                                   </div>
                              </div>
                              <div className="notif-content-wrapper">
                                   {/* Pass batch action state to PaymentNotification */}
                                   <PaymentNotification batchAction={paymentBatchAction} />
                              </div>
                         </div>

                         {/* Maintenance Notifications Section */}
                         <div className="notif-section">
                              <div className="notif-section-header">
                                   <div className="notif-header-left">
                                        <FiTool className="shared-header-icon" />
                                        <h2>Maintenance Notifications</h2>
                                   </div>
                                   {/*<div className="notif-header-right">*/}
                                   {/*     <div className="batch-actions">*/}
                                   {/*          <button*/}
                                   {/*               className="shared-btn shared-btn-sm shared-btn-success batch-action-btn"*/}
                                   {/*               onClick={() => handleBatchAction('maintenance', 'approve')}*/}
                                   {/*               disabled={maintenanceBatchAction === 'approve'}*/}
                                   {/*          >*/}
                                   {/*               <FiCheckCircle /> Approve All*/}
                                   {/*          </button>*/}
                                   {/*          <button*/}
                                   {/*               className="shared-btn shared-btn-sm shared-btn-danger batch-action-btn"*/}
                                   {/*               onClick={() => handleBatchAction('maintenance', 'reject')}*/}
                                   {/*               disabled={maintenanceBatchAction === 'reject'}*/}
                                   {/*          >*/}
                                   {/*               <FiXCircle /> Reject All*/}
                                   {/*          </button>*/}
                                   {/*     </div>*/}
                                   {/*</div>*/}
                              </div>
                              <div className="notif-content-wrapper">
                                   {/* Pass batch action state to MaintenanceNotification */}
                                   <MaintenanceNotification batchAction={maintenanceBatchAction} />
                              </div>
                         </div>
                    </div>
               </div>
          </div>
     );
}