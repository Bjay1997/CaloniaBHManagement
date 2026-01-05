import React, { useEffect, useState } from 'react';
import {
     FiBell,
     FiDollarSign,
     FiTool,
     FiCheckCircle,
     FiEye,
     FiEyeOff,
     FiTrash2,
     FiClock,
     FiMessageSquare,
     FiXCircle // Add this icon for rejections
} from 'react-icons/fi';
import "../styles/tenant-shared-styles.css";

interface TenantNotificationItem {
     id: number;
     type: "payment" | "maintenance" | "reminder" | "rejection"; // Add rejection type
     message: string;
     timestamp: string;
     isRead: boolean;
     metadata?: any;
}

export default function TenantNotification() {
     const [notifications, setNotifications] = useState<TenantNotificationItem[]>([]);
     const [filter, setFilter] = useState("all");
     const [loading, setLoading] = useState(true);
     const [showAll, setShowAll] = useState(false);

     const user = JSON.parse(sessionStorage.getItem("bh_user") || "{}");
     const tenantId = user.user_id;
     const token = sessionStorage.getItem("bh_token");

     // Add this function to fetch payment requests with rejection status
     const fetchPaymentRequests = async () => {
          try {
               const paymentRequestsRes = await fetch(
                    `http://localhost:8000/payments/tenant/${tenantId}/requests`, // Make sure this endpoint exists
                    {
                         headers: { Authorization: `Bearer ${token}` }
                    }
               );
               
               if (paymentRequestsRes.ok) {
                    const paymentRequests = await paymentRequestsRes.json();
                    return paymentRequests;
               }
          } catch (err) {
               console.error("Error fetching payment requests:", err);
          }
          return [];
     };

     // Add this function to mark payment request as seen
     const markPaymentRequestAsSeen = async (requestId: number) => {
          try {
               await fetch(`http://localhost:8000/payments/requests/${requestId}/mark-seen`, {
                    method: "PUT",
                    headers: { 
                         "Content-Type": "application/json",
                         Authorization: `Bearer ${token}`
                    },
               });
          } catch (err) {
               console.error("Error marking payment request as seen:", err);
          }
     };

     const fetchNotifications = async () => {
          try {
               setLoading(true);
               const newNotifications: TenantNotificationItem[] = [];

               // Fetch payment requests for rejection notifications
               try {
                    const paymentRequests = await fetchPaymentRequests();
                    
                    paymentRequests.forEach((request: any) => {
                         if (request.status === "rejected" && !request.tenant_seen) {
                              const month = request.payment?.month || "unknown month";
                              const amount = request.payment?.amount || 0;
                              
                              newNotifications.push({
                                   id: request.request_id,
                                   type: "rejection", // New type for rejections
                                   message: `Your payment request for ${month} (₱${amount}) has been rejected. Please check details and submit again.`,
                                   timestamp: request.updated_at || request.created_at,
                                   isRead: false,
                                   metadata: {
                                        ...request,
                                        isPaymentRequest: true,
                                        action: "retry_payment"
                                   }
                              });
                         } else if (request.status === "approved" && !request.tenant_seen) {
                              const month = request.payment?.month || "unknown month";
                              const amount = request.payment?.amount || 0;
                              
                              newNotifications.push({
                                   id: request.request_id,
                                   type: "payment",
                                   message: `Your payment request for ${month} (₱${amount}) has been approved!`,
                                   timestamp: request.updated_at || request.created_at,
                                   isRead: false,
                                   metadata: {
                                        ...request,
                                        isPaymentRequest: true,
                                        action: "view_receipt"
                                   }
                              });
                         }
                    });
               } catch (err) {
                    console.error("Error processing payment requests:", err);
               }

               // Fetch payments
               try {
                    const paymentRes = await fetch(`http://localhost:8000/payments/${tenantId}`, {
                         headers: { Authorization: `Bearer ${token}` }
                    });
                    if (paymentRes.ok) {
                         const payments = await paymentRes.json();

                         payments.forEach((p: any) => {
                              // Check for rejected payments (from direct payment updates)
                              if (p.status === "rejected") {
                                   const month = p.due_date ? new Date(p.due_date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : "unknown month";
                                   const totalAmount = (p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0);
                                   
                                   newNotifications.push({
                                        id: p.payment_id || p.id,
                                        type: "rejection",
                                        message: `Your payment for ${month} (₱${totalAmount}) has been rejected. Please verify details and try again.`,
                                        timestamp: p.updated_at || p.created_at || new Date().toISOString(),
                                        isRead: false,
                                        metadata: {
                                             ...p,
                                             isDirectPayment: true,
                                             action: "retry_payment"
                                        }
                                   });
                              }
                              else if (p.status === "Paid") {
                                   newNotifications.push({
                                        id: p.payment_id || p.id,
                                        type: "payment",
                                        message: `Payment of ₱${(p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0)} has been confirmed.`,
                                        timestamp: p.payment_date || new Date().toISOString(),
                                        isRead: false,
                                        metadata: p
                                   });
                              } else if (p.status === "pending") {
                                   const dueDate = new Date(p.due_date);
                                   const threeDaysFromNow = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

                                   if (dueDate <= threeDaysFromNow) {
                                        const totalAmount = (p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0);
                                        const dueDateStr = dueDate.toLocaleDateString();

                                        newNotifications.push({
                                             id: p.payment_id || p.id,
                                             type: "reminder",
                                             message: `Payment of ₱${totalAmount} is ${dueDate < new Date() ? 'OVERDUE' : 'due'} on ${dueDateStr}.`,
                                             timestamp: new Date().toISOString(),
                                             isRead: false,
                                             metadata: p
                                        });
                                   }
                              }
                         });
                    }
               } catch (err) {
                    console.error("Error fetching payments:", err);
               }

               // Fetch maintenance
               try {
                    const maintenanceRes = await fetch(`http://localhost:8000/maintenance/${tenantId}`, {
                         headers: { Authorization: `Bearer ${token}` }
                    });
                    if (maintenanceRes.ok) {
                         const maintenance = await maintenanceRes.json();

                         maintenance.forEach((m: any) => {
                              if (m.status === "Completed" || m.status === "resolved") {
                                   newNotifications.push({
                                        id: m.id,
                                        type: "maintenance",
                                        message: `Your maintenance request has been completed.`,
                                        timestamp: m.updated_at || new Date().toISOString(),
                                        isRead: false,
                                        metadata: m
                                   });
                              } else if (m.status === "in-progress") {
                                   newNotifications.push({
                                        id: m.id,
                                        type: "maintenance",
                                        message: `Your maintenance request is now in progress.`,
                                        timestamp: m.updated_at || new Date().toISOString(),
                                        isRead: false,
                                        metadata: m
                                   });
                              }
                         });
                    }
               } catch (err) {
                    console.error("Error fetching maintenance:", err);
               }

               newNotifications.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

               setNotifications(newNotifications);
          } catch (err) {
               console.error("Error fetching notifications:", err);
          } finally {
               setLoading(false);
          }
     };

     const markAsRead = (id: number) => {
          setNotifications(prev => prev.map(notif =>
               notif.id === id ? { ...notif, isRead: true } : notif
          ));
          
          // If it's a payment request notification, mark it as seen on server
          const notification = notifications.find(n => n.id === id);
          if (notification?.metadata?.isPaymentRequest) {
               markPaymentRequestAsSeen(id);
          }
     };

     const markAllAsRead = () => {
          setNotifications(prev => prev.map(notif => ({ ...notif, isRead: true })));
          
          // Mark all payment request notifications as seen on server
          notifications.forEach(notif => {
               if (notif.metadata?.isPaymentRequest && !notif.isRead) {
                    markPaymentRequestAsSeen(notif.id);
               }
          });
     };

     const deleteNotification = (id: number) => {
          setNotifications(prev => prev.filter(notif => notif.id !== id));
     };

     const clearAllNotifications = () => {
          if (window.confirm("Are you sure you want to clear all notifications?")) {
               setNotifications([]);
          }
     };

     useEffect(() => {
          fetchNotifications();
          const interval = setInterval(fetchNotifications, 30000); // Refresh every 30 seconds
          return () => clearInterval(interval);
     }, []);

     const filteredNotifications = notifications.filter(notif => {
          if (filter === "all") return true;
          if (filter === "unread") return !notif.isRead;
          if (filter === "payment") return notif.type === "payment";
          if (filter === "maintenance") return notif.type === "maintenance";
          if (filter === "reminder") return notif.type === "reminder";
          if (filter === "rejection") return notif.type === "rejection"; // Add rejection filter
          return true;
     });

     const displayedNotifications = showAll ? filteredNotifications : filteredNotifications.slice(0, 10);

     const getNotificationIcon = (type: string) => {
          switch (type) {
               case "payment":
                    return <FiDollarSign />;
               case "maintenance":
                    return <FiTool />;
               case "reminder":
                    return <FiClock />;
               case "rejection":
                    return <FiXCircle />; // Icon for rejections
               default:
                    return <FiBell />;
          }
     };

     const getNotificationColor = (type: string) => {
          switch (type) {
               case "payment":
                    return "notification-payment";
               case "maintenance":
                    return "notification-maintenance";
               case "reminder":
                    return "notification-reminder";
               case "rejection":
                    return "notification-rejection"; // CSS class for rejections
               default:
                    return "notification-default";
          }
     };

     const formatTimeAgo = (timestamp: string) => {
          const date = new Date(timestamp);
          const now = new Date();
          const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

          if (diffInSeconds < 60) return "Just now";
          if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
          if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
          if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} days ago`;
          return date.toLocaleDateString();
     };

     const unreadCount = notifications.filter(n => !n.isRead).length;

     if (loading) {
          return (
               <div className="tenant-container">
                    <div className="tenant-empty-state">
                         <div className="tenant-empty-state-icon">🔔</div>
                         <p className="tenant-empty-state-text">Loading notifications...</p>
                    </div>
               </div>
          );
     }

     return (
          <div className="tenant-container">
               <div className="tenant-page-header">
                    <div className="tenant-page-header-flex">
                         <div className="tenant-header-content">
                              <FiBell className="tenant-header-icon" />
                              <div>
                                   <h1>Notifications</h1>
                              </div>
                         </div>
                         <div className="tenant-action-buttons">
                              {unreadCount > 0 && (
                                   <button
                                        className="tenant-btn tenant-btn-primary"
                                        onClick={markAllAsRead}
                                   >
                                        <FiCheckCircle /> Mark All as Read
                                   </button>
                              )}
                              {notifications.length > 0 && (
                                   <button
                                        className="tenant-btn tenant-btn-danger"
                                        onClick={clearAllNotifications}
                                   >
                                        <FiTrash2 /> Clear All
                                   </button>
                              )}
                         </div>
                    </div>
               </div>

               <div className="tenant-cards-grid">
                    <div className="tenant-card tenant-card-blue">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">{notifications.length}</h3>
                                   <div className="tenant-icon-container">
                                        <FiBell className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Total Notifications</h4>
                              <p className="tenant-card-subtitle">All time notifications</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-red">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">{unreadCount}</h3>
                                   <div className="tenant-icon-container">
                                        <FiEyeOff className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Unread</h4>
                              <p className="tenant-card-subtitle">Require your attention</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-green">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {notifications.filter(n => n.type === "payment").length}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiDollarSign className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Payment Alerts</h4>
                              <p className="tenant-card-subtitle">Payment related notifications</p>
                         </div>
                    </div>

                    <div className="tenant-card tenant-card-orange">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {notifications.filter(n => n.type === "maintenance").length}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiTool className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Maintenance Updates</h4>
                              <p className="tenant-card-subtitle">Repair and maintenance alerts</p>
                         </div>
                    </div>

                    {/* Add new card for rejection notifications */}
                    <div className="tenant-card tenant-card-purple">
                         <div className="tenant-card-content">
                              <div className="tenant-number-icon-container">
                                   <h3 className="tenant-count-number">
                                        {notifications.filter(n => n.type === "rejection").length}
                                   </h3>
                                   <div className="tenant-icon-container">
                                        <FiXCircle className="tenant-card-icon" />
                                   </div>
                              </div>
                              <h4 className="tenant-card-title">Rejection Alerts</h4>
                              <p className="tenant-card-subtitle">Payment rejections</p>
                         </div>
                    </div>
               </div>

               <div className="tenant-details-section">
                    <div className="tenant-page-header-flex">
                         <h2><FiMessageSquare className="tenant-header-icon" /> Recent Notifications</h2>

                         <div className="tenant-search-bar">
                              <select
                                   className="tenant-filter-select"
                                   value={filter}
                                   onChange={(e) => setFilter(e.target.value)}
                              >
                                   <option value="all">All Notifications</option>
                                   <option value="unread">Unread Only</option>
                                   <option value="payment">Payment Alerts</option>
                                   <option value="maintenance">Maintenance Updates</option>
                                   <option value="reminder">Reminders</option>
                                   <option value="rejection">Rejection Alerts</option> {/* Add this option */}
                              </select>
                         </div>
                    </div>

                    {notifications.length === 0 ? (
                         <div className="tenant-empty-state">
                              <div className="tenant-empty-state-icon">📭</div>
                              <p className="tenant-empty-state-text">No notifications yet.</p>
                              <p className="tenant-page-subtitle">
                                   You're all caught up! Notifications will appear here for payment confirmations, maintenance updates, payment reminders, and rejection alerts.
                              </p>
                         </div>
                    ) : filteredNotifications.length === 0 ? (
                         <div className="tenant-empty-state">
                              <div className="tenant-empty-state-icon">✅</div>
                              <p className="tenant-empty-state-text">No notifications match your filter.</p>
                              <button
                                   className="tenant-btn tenant-btn-secondary"
                                   onClick={() => setFilter("all")}
                              >
                                   Show All Notifications
                              </button>
                         </div>
                    ) : (
                         <div className="tenant-notification-list">
                              {displayedNotifications.map((notif) => (
                                   <div
                                        key={notif.id}
                                        className={`tenant-notification-item ${!notif.isRead ? 'tenant-clickable' : ''} ${getNotificationColor(notif.type)}`}
                                        onClick={() => !notif.isRead && markAsRead(notif.id)}
                                   >
                                        <div className="tenant-notification-content">
                                             <div className="tenant-notification-header">
                                                  <div className="tenant-notification-icon">
                                                       {getNotificationIcon(notif.type)}
                                                  </div>
                                                  <div className="tenant-notification-message">
                                                       <p className={`tenant-notification-text ${notif.isRead ? 'tenant-notification-read' : 'tenant-notification-unread'}`}>
                                                            {notif.message}
                                                       </p>
                                                       {/* Add action buttons for rejection notifications */}
                                                       {notif.type === "rejection" && notif.metadata?.action === "retry_payment" && (
                                                            <div className="tenant-notification-actions-inline">
                                                                 <button
                                                                      className="tenant-btn tenant-btn-sm tenant-btn-primary"
                                                                      onClick={(e) => {
                                                                           e.stopPropagation();
                                                                           // Navigate to payments page
                                                                           window.location.href = "/tenant/payments";
                                                                      }}
                                                                 >
                                                                      Make New Payment
                                                                 </button>
                                                            </div>
                                                       )}
                                                  </div>
                                                  {!notif.isRead && (
                                                       <span className="tenant-status-badge tenant-status-active tenant-notification-badge">
                                                            New
                                                       </span>
                                                  )}
                                             </div>

                                             <div className="tenant-notification-meta">
                                                  <span className="tenant-notification-time">
                                                       <FiClock size={14} /> {formatTimeAgo(notif.timestamp)}
                                                  </span>
                                                  <span className="tenant-notification-type">
                                                       {notif.type.charAt(0).toUpperCase() + notif.type.slice(1)}
                                                  </span>
                                             </div>
                                        </div>

                                        <div className="tenant-action-buttons tenant-notification-actions">
                                             <button
                                                  className="tenant-btn tenant-btn-sm tenant-btn-secondary"
                                                  onClick={(e) => {
                                                       e.stopPropagation();
                                                       markAsRead(notif.id);
                                                  }}
                                             >
                                                  {notif.isRead ? <FiEye /> : <FiEyeOff />}
                                                  {notif.isRead ? " Read" : " Mark Read"}
                                             </button>
                                             <button
                                                  className="tenant-btn tenant-btn-sm tenant-btn-danger"
                                                  onClick={(e) => {
                                                       e.stopPropagation();
                                                       deleteNotification(notif.id);
                                                  }}
                                             >
                                                  <FiTrash2 /> Delete
                                             </button>
                                        </div>
                                   </div>
                              ))}
                         </div>
                    )}

                    {filteredNotifications.length > 10 && (
                         <div className="tenant-show-more-container">
                              <button
                                   className="tenant-btn tenant-btn-secondary"
                                   onClick={() => setShowAll(!showAll)}
                              >
                                   {showAll ? "Show Less" : `Show All (${filteredNotifications.length})`}
                              </button>
                         </div>
                    )}
               </div>
          </div>
     );
}