import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/sidebar.css';

// Import React Icons
import {
     FiGrid,          // Dashboard
     FiUsers,         // Tenants
     FiHome,          // Boarding Houses
     FiFileText,      // Payment History
     FiDollarSign,    // Payments
     FiTool,          // Maintenance
     FiBell,          // Notifications
     FiBarChart2,     // Reports
     FiLogOut         // Logout
} from 'react-icons/fi';
import { FaPeopleRoof, FaPesoSign } from "react-icons/fa6";


// Import the logo
import sidebarlogo from "../assets/transparent.png";

export default function OwnerSidebar() {
     const auth = useAuth();
     const navigate = useNavigate();
     const location = useLocation();
     const [notificationCount, setNotificationCount] = useState(0);
     const [activeItem, setActiveItem] = useState('');

     const owner = JSON.parse(sessionStorage.getItem("bh_user") || "{}");
     const ownerId = owner.user_id;

     // Determine active item based on current route
     useEffect(() => {
          const path = location.pathname;
          if (path.includes('dashboard')) setActiveItem('dashboard');
          else if (path.includes('tenants')) setActiveItem('tenants');
          else if (path.includes('rooms')) setActiveItem('rooms');
          else if (path.includes('payments') && !path.includes('paymenthistory')) setActiveItem('payments');
          else if (path.includes('paymenthistory')) setActiveItem('paymenthistory');
          else if (path.includes('maintenance')) setActiveItem('maintenance');
          else if (path.includes('ownernotification')) setActiveItem('notifications');
          else if (path.includes('reports')) setActiveItem('reports');
          else setActiveItem('');
     }, [location]);

     const fetchNotifications = async () => {
          try {
               const res = await fetch(`http://localhost:8000/notifications/owner/${ownerId}`);
               const data = await res.json();
               setNotificationCount(data.length);
          } catch (err) {
               console.error(err);
          }
     };

     useEffect(() => {
          fetchNotifications();
          const interval = setInterval(fetchNotifications, 5000);
          return () => clearInterval(interval);
     }, []);

     const handleClickNotification = async () => {
          setNotificationCount(0);
          navigate("ownernotification");
          try {
               await fetch(`http://localhost:8000/notifications/owner/${ownerId}/seen`, {
                    method: "POST",
               });
          } catch (err) {
               console.error(err);
          }
     };

     const handleLinkClick = (e, itemName) => {
          e.stopPropagation();
          setActiveItem(itemName);
     };

     const handleLogoutClick = () => {
          auth.logout();
          navigate('');
     };

     return (
          <div className="sidebar">
               {/* Header Section with Logo */}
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

                    {/* Tenants Profile */}
                    <li className={`clickable-li ${activeItem === 'tenants' ? 'active' : ''}`}>
                         <Link
                              to="tenants"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'tenants')}
                         >
                              <FiUsers className="sidebar-icon" />
                              <span className="sidebar-text">Tenants Profile</span>
                         </Link>
                    </li>

                    {/* Boarding Houses */}
                    <li className={`clickable-li ${activeItem === 'rooms' ? 'active' : ''}`}>
                         <Link
                              to="rooms"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'rooms')}
                         >
                              <FiHome className="sidebar-icon" />
                              <span className="sidebar-text">Boarding Houses</span>
                         </Link>
                    </li>

                    {/* Payments */}
                    <li className={`clickable-li ${activeItem === 'payments' ? 'active' : ''}`}>
                         <Link
                              to="payments"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'payments')}
                         >
                              <FaPesoSign className="sidebar-icon" />
                              <span className="sidebar-text">Payments</span>
                         </Link>
                    </li>

                    {/* Payment History */}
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

                    {/* Maintenance */}
                    <li className={`clickable-li ${activeItem === 'maintenance' ? 'active' : ''}`}>
                         <Link
                              to="maintenance"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'maintenance')}
                         >
                              <FiTool className="sidebar-icon" />
                              <span className="sidebar-text">Maintenance</span>
                         </Link>
                    </li>

                    {/* Notifications */}
                    <li className={`clickable-li notification-li ${activeItem === 'notifications' ? 'active' : ''}`}>
                         <button
                              onClick={() => {
                                   handleClickNotification();
                                   setActiveItem('notifications');
                              }}
                              className="notification-link full-width-button"
                         >
                              <FiBell className="sidebar-icon" />
                              <span className="sidebar-text">Notifications</span>
                              {notificationCount > 0 && (
                                   <span className="notification-badge">{notificationCount}</span>
                              )}
                         </button>
                    </li>

                    {/* Reports */}
                    <li className={`clickable-li ${activeItem === 'reports' ? 'active' : ''}`}>
                         <Link
                              to="reports"
                              className="full-width-link"
                              onClick={(e) => handleLinkClick(e, 'reports')}
                         >
                              <FiBarChart2 className="sidebar-icon" />
                              <span className="sidebar-text">Income Reports</span>
                         </Link>
                    </li>
               </ul>

               {/* Logout - Fixed at Bottom */}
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