import React, { useEffect, useState } from 'react';
// import "../styles/shared-styles.css";
// import "../styles/layout-styles.css";
import "../styles/sharedlayoutstyle.css";
import "../styles/sharedstyle.css";
import { FiUser, FiMapPin, FiMail, FiPhone, FiLock, FiX } from "react-icons/fi";


import {
     LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { FaPeopleRoof, FaPesoSign } from "react-icons/fa6";
import { MdOutlineBedroomParent } from "react-icons/md";

type Tenant = {
     user_id: number;
     full_name: string;
     status: string;
     room_number?: string;
};

type Room = {
     room_id: number;
     room_number: string;
     user_id: number | null;
     type?: string;
};

type Payment = {
     payment_id: number;
     room_id: number;
     electricity_bill: number;
     water_bill: number;
     rent_bill: number;
     status: string;
     payment_date: string | null;
     due_date: string;
};

export default function Dashboard() {
     const [tenantCount, setTenantCount] = useState(0);
     const [roomCount, setRoomCount] = useState(0);
     const [totalPaid, setTotalPaid] = useState(0);
     const [totalUnpaid, setTotalUnpaid] = useState(0);

     const [tenants, setTenants] = useState<Tenant[]>([]);
     const [rooms, setRooms] = useState<Room[]>([]);
     const [payments, setPayments] = useState<Payment[]>([]);

     const [activeCard, setActiveCard] = useState<string | null>(null);

     // Fetch tenants
     useEffect(() => {
          async function fetchTenants() {
               try {
                    const res = await fetch("http://localhost:8000/tenants/all");
                    const data = await res.json();
                    setTenants(data);
                    setTenantCount(data.length);
               } catch (err) {
                    console.error("Error fetching tenants:", err);
               }
          }
          fetchTenants();
     }, []);

     // Fetch rooms
     useEffect(() => {
          async function fetchRooms() {
               try {
                    const res = await fetch("http://localhost:8000/rooms");
                    const data = await res.json();
                    setRooms(data);
                    setRoomCount(data.length);
               } catch (err) {
                    console.error("Error fetching rooms:", err);
               }
          }
          fetchRooms();
     }, []);

     // Fetch payments
     useEffect(() => {
          async function fetchPayments() {
               try {
                    const res = await fetch("http://localhost:8000/payments");
                    const data = await res.json();
                    setPayments(data);

                    let paid = 0;
                    let unpaid = 0;
                    data.forEach((p: any) => {
                         const amount = (p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0);
                         if (p.status === "Paid") paid += amount;
                         else if (p.status === "Unpaid") unpaid += amount;
                    });

                    setTotalPaid(paid);
                    setTotalUnpaid(unpaid);
               } catch (err) {
                    console.error("Error fetching payments:", err);
               }
          }
          fetchPayments();
     }, []);

     // Prepare data for graphs
     const monthlyPaidData = payments.reduce((acc: any[], p) => {
          if (!p.payment_date || p.status !== "Paid") return acc;
          const month = new Date(p.payment_date).toLocaleString('default', { month: 'short', year: 'numeric' });
          const amount = (p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0);
          const existing = acc.find(a => a.month === month);
          if (existing) existing.paid += amount;
          else acc.push({ month, paid: amount });
          return acc;
     }, []);

     const monthlyUnpaidData = payments.reduce((acc: any[], p) => {
          if (!p.payment_date || p.status !== "Unpaid") return acc;
          const month = new Date(p.due_date).toLocaleString('default', { month: 'short', year: 'numeric' });
          const amount = (p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0);
          const existing = acc.find(a => a.month === month);
          if (existing) existing.unpaid += amount;
          else acc.push({ month, unpaid: amount });
          return acc;
     }, []);

     // Helper data
     const activeTenants = tenants.filter(t => t.status === "active").length;
     const inactiveTenants = tenants.filter(t => t.status !== "active").length;
     const occupiedRooms = rooms.filter(r => r.user_id !== null).length;
     const vacantRooms = rooms.filter(r => r.user_id === null).length;
     const recentTenants = tenants.slice(-5).reverse();
     const recentRooms = rooms.slice(-5).reverse();
     const topUnpaidRooms = rooms.map(r => {
          const roomPayments = payments.filter(p => p.room_id === r.room_id && p.status === "Unpaid");
          const totalUnpaid = roomPayments.reduce((sum, p) => sum + (p.rent_bill || 0) + (p.electricity_bill || 0) + (p.water_bill || 0), 0);
          return { ...r, totalUnpaid };
     }).sort((a, b) => b.totalUnpaid - a.totalUnpaid).slice(0, 5);

     return (
          <div className="dashboard-wrapper">
               <div className="shared-container">
                    <div className="shared-page-header">
                         <h1>Welcome Admin</h1>
                    </div>

                    <div className="shared-cards-grid shared-grid-4">
                         {/* Tenants Card */}
                         <div className="shared-card card-green">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">{tenantCount}</p>
                                        <div className="shared-icon-container">
                                             <FaPeopleRoof className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">Tenants</h2>
                              </div>

                              <p className="shared-card-subtitle ">
                                   <button
                                        className="shared-view-btn"
                                        onClick={() => setActiveCard('tenants')}
                                   >
                                        View Details
                                   </button>
                              </p>

                         </div>

                         {/* Rooms Card */}
                         <div className="shared-card card-blue">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">{roomCount}</p>
                                        <div className="shared-icon-container">
                                             <MdOutlineBedroomParent className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">Rooms</h2>
                              </div>
                              <p className="shared-card-subtitle ">
                                   <button
                                        className="shared-view-btn"
                                        onClick={() => setActiveCard('rooms')}
                                   >
                                        View Details
                                   </button>
                              </p>

                         </div>

                         {/* Paid Collections Card */}
                         <div className="shared-card card-purple">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">{totalPaid.toLocaleString()}</p>
                                        <div className="shared-icon-container">
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">Total Collection</h2>
                              </div>

                              <p className="shared-card-subtitle ">
                                   <button
                                        className="shared-view-btn"
                                        onClick={() => setActiveCard('paid')}
                                   >
                                        View Details
                                   </button>
                              </p>

                         </div>

                         {/* Unpaid Collections Card */}
                         <div className="shared-card card-red">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">{totalUnpaid.toLocaleString()}</p>
                                        <div className="shared-icon-container">
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">Total Collectibles</h2>
                              </div>
                              <p className="shared-card-subtitle ">
                                   <button
                                        className="shared-view-btn"
                                        onClick={() => setActiveCard('unpaid')}
                                   >
                                        View Details
                                   </button>
                              </p>


                         </div>
                    </div>

                    {/* More Info Section */}
                    {/*// Replace your "More Info Section" with this redesigned version:*/}

                    {activeCard && (
                         <div className="info-section-wrapper">
                              <div className="info-section-container">
                                   <button
                                        className="info-section-close"
                                        onClick={() => setActiveCard(null)}
                                   >
                                        ✕
                                   </button>

                                   {activeCard === 'tenants' && (
                                        <div className="info-content">
                                             <div className="info-header">
                                                  {/*<div className="shared-header-icon">*/}
                                                  {/*     <FaPeopleRoof />*/}
                                                  {/*</div>*/}
                                                  <h2 className="info-title">Tenant Overview</h2>
                                             </div>

                                             <div className="info-stats-grid">
                                                  <div className="info-stat-card stat-success">
                                                       <div className="stat-value">{activeTenants}</div>
                                                       <div className="stat-label">Active Tenants</div>
                                                  </div>
                                                  <div className="info-stat-card stat-warning">
                                                       <div className="stat-value">{inactiveTenants}</div>
                                                       <div className="stat-label">Inactive Tenants</div>
                                                  </div>
                                             </div>

                                             <div className="info-list-section">
                                                  <h3 className="info-subtitle">Recently Added Tenants</h3>
                                                  <div className="info-list">
                                                       {recentTenants.map(t => (
                                                            <div key={t.user_id} className="info-list-item">
                                                                 <div className="shared-header-icon">
                                                                      <FiUser/>
                                                                 </div>
                                                                 <div className="list-item-content">
                                                                      <div className="list-item-name">{t.full_name}</div>
                                                                      {/*<div className="list-item-detail">*/}
                                                                      {/*     Room: {t.room_number || 'Not assigned'}*/}
                                                                      {/*</div>*/}
                                                                 </div>
                                                            </div>
                                                       ))}
                                                  </div>
                                             </div>
                                        </div>
                                   )}

                                   {activeCard === 'rooms' && (
                                        <div className="info-content">
                                             <div className="info-header">
                                                  {/*<div className="shared-header-icon">*/}
                                                  {/*     <MdOutlineBedroomParent />*/}
                                                  {/*</div>*/}
                                                  <h2 className="info-title">Room Overview</h2>
                                             </div>

                                             <div className="info-stats-grid">
                                                  <div className="info-stat-card stat-primary">
                                                       <div className="stat-value">{occupiedRooms}</div>
                                                       <div className="stat-label">Occupied Rooms</div>
                                                  </div>
                                                  <div className="info-stat-card stat-secondary">
                                                       <div className="stat-value">{vacantRooms}</div>
                                                       <div className="stat-label">Vacant Rooms</div>
                                                  </div>
                                             </div>

                                             <div className="info-list-section">
                                                  <h3 className="info-subtitle">Recent Rooms</h3>
                                                  <div className="info-list">
                                                       {recentRooms.map(r => (
                                                            <div key={r.room_id} className="info-list-item">
                                                                 <div className="shared-header-icon">
                                                                      <MdOutlineBedroomParent />
                                                                 </div>
                                                                 <div className="list-item-content">
                                                                      <div className="list-item-name">Room {r.room_number}</div>
                                                                      {/*<div className="list-item-detail">*/}
                                                                      {/*     Type: {r.type || 'Standard'}*/}
                                                                      {/*</div>*/}
                                                                 </div>
                                                            </div>
                                                       ))}
                                                  </div>
                                             </div>
                                        </div>
                                   )}

                                   {activeCard === 'paid' && (
                                        <div className="info-content">
                                             <div className="info-header">
                                                  <div className="shared-header-icon ">
                                                       <FaPesoSign />
                                                  </div>
                                                  <h2 className="info-title">Collections Trend</h2>
                                             </div>

                                             <div className="info-chart-wrapper">
                                                  <ResponsiveContainer width="100%" height="100%">
                                                       <LineChart data={monthlyPaidData}>
                                                            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                                                            <XAxis
                                                                 dataKey="month"
                                                                 tick={{ fill: '#666' }}
                                                                 tickLine={{ stroke: '#e0e0e0' }}
                                                            />
                                                            <YAxis
                                                                 tick={{ fill: '#666' }}
                                                                 tickLine={{ stroke: '#e0e0e0' }}
                                                            />
                                                            <Tooltip
                                                                 contentStyle={{
                                                                      background: '#fff',
                                                                      border: '1px solid #e0e0e0',
                                                                      borderRadius: '8px'
                                                                 }}
                                                            />
                                                            <Legend />
                                                            <Line
                                                                 type="monotone"
                                                                 dataKey="paid"
                                                                 stroke="#4CAF50"
                                                                 strokeWidth={3}
                                                                 name="Paid"
                                                                 dot={{ fill: '#4CAF50', r: 5 }}
                                                                 activeDot={{ r: 7 }}
                                                            />
                                                       </LineChart>
                                                  </ResponsiveContainer>
                                             </div>
                                        </div>
                                   )}

                                   {activeCard === 'unpaid' && (
                                        <div className="info-content">
                                             <div className="info-header">
                                                  <div className="shared-header-icon">
                                                       <FaPesoSign />
                                                  </div>
                                                  <h2 className="info-title">Collectibles Trend</h2>
                                             </div>

                                             <div className="info-chart-wrapper">
                                                  <ResponsiveContainer width="100%" height="100%">
                                                       <LineChart data={monthlyUnpaidData}>
                                                            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                                                            <XAxis
                                                                 dataKey="month"
                                                                 tick={{ fill: '#666' }}
                                                                 tickLine={{ stroke: '#e0e0e0' }}
                                                            />
                                                            <YAxis
                                                                 tick={{ fill: '#666' }}
                                                                 tickLine={{ stroke: '#e0e0e0' }}
                                                            />
                                                            <Tooltip
                                                                 contentStyle={{
                                                                      background: '#fff',
                                                                      border: '1px solid #e0e0e0',
                                                                      borderRadius: '8px'
                                                                 }}
                                                            />
                                                            <Legend />
                                                            <Line
                                                                 type="monotone"
                                                                 dataKey="unpaid"
                                                                 stroke="#F44336"
                                                                 strokeWidth={3}
                                                                 name="Unpaid"
                                                                 dot={{ fill: '#F44336', r: 5 }}
                                                                 activeDot={{ r: 7 }}
                                                            />
                                                       </LineChart>
                                                  </ResponsiveContainer>
                                             </div>

                                             <div className="info-list-section">
                                                  <h3 className="info-subtitle">Top Unpaid Rooms</h3>
                                                  <div className="info-list">
                                                       {topUnpaidRooms.map((r, index) => (
                                                            <div key={r.room_id} className="info-list-item unpaid-item">
                                                                 <div className="shared-header-icon">
                                                                      <MdOutlineBedroomParent />
                                                                 </div>
                                                                 <div className="list-item-content">
                                                                      <div className="list-item-name">Room {r.room_number}</div>
                                                                      <div className="list-item-amount">₱{r.totalUnpaid.toLocaleString()}</div>
                                                                 </div>
                                                            </div>
                                                       ))}
                                                  </div>
                                             </div>
                                        </div>
                                   )}
                              </div>
                         </div>
                    )}
               </div>
          </div>
     );
}