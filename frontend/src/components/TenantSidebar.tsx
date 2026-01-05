import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/sidebar.css';

// Import React Icons
import {
     FiGrid,          // Dashboard
     FiFileText,      // Payment History
     FiTool,          // Maintenance
     FiBell,          // Notifications
     FiLogOut         // Logout
} from 'react-icons/fi';

// Import the logo - MAKE SURE THIS PATH IS CORRECT
import sidebarlogo from "../assets/transparent.png";

export default function TenantSidebar() {
     const auth = useAuth();
     const navigate = useNavigate();
     const location = useLocation();
     const [notificationCount, setNotificationCount] = useState(0);
     const [activeItem, setActiveItem] = useState('');

     const user = JSON.parse(sessionStorage.getItem("bh_user") || "{}");
     const tenantId = user.user_id;

     // Determine active item based on current route
     useEffect(() => {
          const path = location.pathname;
          console.log('Current path:', path); // Debug line

          if (path.includes('dashboard')) {
               setActiveItem('dashboard');
          } else if (path.includes('paymenthistory')) {
               setActiveItem('paymenthistory');
          } else if (path.includes('maintenance')) {
               setActiveItem('maintenance');
          } else if (path.includes('tenantnotification')) {
               setActiveItem('notifications');
          } else {
               setActiveItem('');
          }
     }, [location]);

     // Fetch notifications and count unseen
     const fetchNotifications = async () => {
          try {
               const res = await fetch(`http://localhost:8000/notifications/${tenantId}`);
               const data = await res.json();

               // Count unseen notifications
               const unseenCount = data.filter(n => !n.seen).length;
               setNotificationCount(unseenCount);
          } catch (err) {
               console.error(err);
          }
     };

     // Mark notifications as seen
     const markNotificationsSeen = async () => {
          try {
               await fetch(`http://localhost:8000/notifications/${tenantId}/seen`, {
                    method: "POST"
               });
               setNotificationCount(0);
          } catch (err) {
               console.error(err);
          }
     };

     const handleClickNotification = async () => {
          await markNotificationsSeen(); // mark as seen in backend
          setActiveItem('notifications');
          navigate('tenantnotification');
     };

     const handleLinkClick = (e, itemName) => {
          e.stopPropagation();
          setActiveItem(itemName);
     };

     const handleLogoutClick = () => {
          auth.logout();
          navigate('/');
     };

     useEffect(() => {
          fetchNotifications();
          const interval = setInterval(fetchNotifications, 5000);
          return () => clearInterval(interval);
     }, []);

     return (
          <div className="sidebar">
               {/* Header Section with Logo - SAME AS OWNER */}
               <div className="sidebar-header-logo">
                    <img
                         src={sidebarlogo}
                         alt="Calonia Boarding House Logo"
                         className="sidebar-logo-img"
                    />
               </div>

               {/* Navigation Items */}
               <ul className="sidebar-nav">
                    {/* Dashboard */}
                    <li className={`clickable-li ${activeItem === 'dashboard' ? 'active' : ''}`}>
                         <Link
                              to="dashboard"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'dashboard')}
                         >
                              <FiGrid className="sidebar-icon" />
                              <span className="sidebar-text">Dashboard</span>
                         </Link>
                    </li>

                    {/* Payment History/Information */}
                    <li className={`clickable-li ${activeItem === 'paymenthistory' ? 'active' : ''}`}>
                         <Link
                              to="paymenthistory"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'paymenthistory')}
                         >
                              <FiFileText className="sidebar-icon" />
                              <span className="sidebar-text">Payment History</span>
                         </Link>
                    </li>

                    {/* Maintenance Requests */}
                    <li className={`clickable-li ${activeItem === 'maintenance' ? 'active' : ''}`}>
                         <Link
                              to="maintenance"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'maintenance')}
                         >
                              <FiTool className="sidebar-icon" />
                              <span className="sidebar-text">Maintenance Requests</span>
                         </Link>
                    </li>

                    {/* Notifications */}
                    <li className={`clickable-li notification-li ${activeItem === 'notifications' ? 'active' : ''}`}>
                         <button
                              onClick={handleClickNotification}
                              className="notification-link full-width-button"
                         >
                              <FiBell className="sidebar-icon" />
                              <span className="sidebar-text">Notifications</span>
                              {notificationCount > 0 && (
                                   <span className="notification-badge">{notificationCount}</span>
                              )}
                         </button>
                    </li>
               </ul>

               {/* Logout - Fixed at Bottom - SAME AS OWNER */}
               <div className="sidebar-footer">
                    <li className="clickable-li logout-item">
                         <button
                              className="sidebar-logout full-width-button"
                              onClick={handleLogoutClick}
                         >
                              <FiLogOut className="sidebar-icon" />
                              <span className="sidebar-text">Logout</span>
                         </button>
                    </li>
               </div>
          </div>
     );
}