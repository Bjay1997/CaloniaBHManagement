import React, { useState, useEffect } from 'react';
import '../styles/sharedlayoutstyle.css'; // Use the shared CSS
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FiDollarSign, FiFileText, FiHome, FiUsers } from 'react-icons/fi';
import { FaPeopleRoof, FaPesoSign } from "react-icons/fa6";
import { MdOutlineElectricBolt } from "react-icons/md";


const ReportsPage = () => {
     // State management
     const [activeTab, setActiveTab] = useState('revenue');
     const [dateRange, setDateRange] = useState({
          start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
          end: new Date().toISOString().split('T')[0]
     });
     const [filters, setFilters] = useState({
          boardingHouse: '',
          paymentStatus: '',
          tenantType: ''
     });
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState('');

     // Report data states with initial values
     const [revenueSummary, setRevenueSummary] = useState({
          total_rent: 0,
          total_electricity: 0,
          total_revenue: 0,
          total_payments: 0
     });
     const [utilityTrends, setUtilityTrends] = useState([]);
     const [rentCollection, setRentCollection] = useState([]);
     const [profitLoss, setProfitLoss] = useState(null);
     const [occupancyData, setOccupancyData] = useState({
          total_rooms: 0,
          occupied_rooms: 0,
          vacant_rooms: 0,
          occupancy_rate: 0
     });
     const [vacancyReport, setVacancyReport] = useState([]);

     // Safe formatting functions
     const formatCurrency = (value) => {
          if (value === null || value === undefined || isNaN(value)) {
               return '₱0';
          }
          return `₱${parseFloat(value).toLocaleString()}`;
     };

     const formatNumber = (value) => {
          if (value === null || value === undefined || isNaN(value)) {
               return '0';
          }
          return parseFloat(value).toLocaleString();
     };

     const formatPercentage = (value) => {
          if (value === null || value === undefined || isNaN(value)) {
               return '0%';
          }
          return `${parseFloat(value).toFixed(2)}%`;
     };

     // Fetch API wrapper with error handling
     const fetchData = async (endpoint, params = {}) => {
          try {
               // Build query string
               const queryParams = new URLSearchParams();
               Object.entries(params).forEach(([key, value]) => {
                    if (value !== undefined && value !== null && value !== '') {
                         // Convert date format from YYYY-MM-DD to MM-DD-YYYY
                         if ((key === 'start_date' || key === 'end_date') && value) {
                              const [year, month, day] = value.split('-');
                              value = `${month}-${day}-${year}`;
                         }
                         queryParams.append(key, value);
                    }
               });

               const url = `http://localhost:8000/api/reports/${endpoint}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;

               console.log('Fetching from:', url);

               const response = await fetch(url);

               if (!response.ok) {
                    const errorText = await response.text();
                    console.error('API Error Response:', errorText);
                    throw new Error(`HTTP error! status: ${response.status}`);
               }

               const data = await response.json();
               return data;
          } catch (error) {
               console.error(`Error fetching ${endpoint}:`, error);
               throw error;
          }
     };

     // Fetch reports based on active tab
     const fetchReports = async () => {
          setLoading(true);
          setError('');

          try {
               const params = {
                    start_date: dateRange.start,
                    end_date: dateRange.end,
                    bh_id: filters.boardingHouse || undefined,
                    status: filters.paymentStatus || undefined
               };

               switch (activeTab) {
                    case 'revenue':
                         // Fetch revenue summary
                         try {
                              const revenueData = await fetchData('revenue-summary', params);
                              setRevenueSummary(revenueData || {
                                   total_rent: 0,
                                   total_electricity: 0,
                                   total_revenue: 0,
                                   total_payments: 0
                              });
                         } catch (err) {
                              console.error('Error fetching revenue summary:', err);
                              setRevenueSummary({
                                   total_rent: 0,
                                   total_electricity: 0,
                                   total_revenue: 0,
                                   total_payments: 0
                              });
                         }

                         // Fetch utility trends
                         try {
                              const utilityData = await fetchData('utility-consumption', params);
                              setUtilityTrends(utilityData || []);
                         } catch (err) {
                              console.error('Error fetching utility trends:', err);
                              setUtilityTrends([]);
                         }
                         break;

                    case 'rent':
                         try {
                              const rentData = await fetchData('rent-collection', params);
                              setRentCollection(rentData || []);
                         } catch (err) {
                              console.error('Error fetching rent collection:', err);
                              setRentCollection([]);
                         }
                         break;

                    case 'profit':
                         try {
                              const plData = await fetchData('profit-loss', params);
                              setProfitLoss(plData || {
                                   period: `${dateRange.start} to ${dateRange.end}`,
                                   revenue: { rent: 0, utilities: 0, total: 0 },
                                   expenses: { maintenance: 0, utilities: 0, other: 0, total: 0 },
                                   net_profit_loss: 0,
                                   profit_margin: 0
                              });
                         } catch (err) {
                              console.error('Error fetching profit loss:', err);
                              setProfitLoss({
                                   period: `${dateRange.start} to ${dateRange.end}`,
                                   revenue: { rent: 0, utilities: 0, total: 0 },
                                   expenses: { maintenance: 0, utilities: 0, other: 0, total: 0 },
                                   net_profit_loss: 0,
                                   profit_margin: 0
                              });
                         }
                         break;

                    case 'occupancy':
                         try {
                              const occupancyData = await fetchData('occupancy-rate', params);
                              setOccupancyData(occupancyData || {
                                   total_rooms: 0,
                                   occupied_rooms: 0,
                                   vacant_rooms: 0,
                                   occupancy_rate: 0
                              });
                         } catch (err) {
                              console.error('Error fetching occupancy data:', err);
                              setOccupancyData({
                                   total_rooms: 0,
                                   occupied_rooms: 0,
                                   vacant_rooms: 0,
                                   occupancy_rate: 0
                              });
                         }

                         try {
                              const vacancyData = await fetchData('vacancy-report', params);
                              setVacancyReport(vacancyData || []);
                         } catch (err) {
                              console.error('Error fetching vacancy report:', err);
                              setVacancyReport([]);
                         }
                         break;
               }
          } catch (err) {
               setError(err.message || 'Failed to fetch reports');
               console.error('Error fetching reports:', err);
          } finally {
               setLoading(false);
          }
     };

     // Generate PDF Report
     const generatePDF = () => {
          try {
               const doc = new jsPDF();
               const currentDate = new Date().toLocaleDateString();
               const pageWidth = doc.internal.pageSize.getWidth();

               // Header
               doc.setFontSize(20);
               doc.setTextColor(40, 40, 40);
               doc.text('Calonia Boarding House', pageWidth / 2, 20, { align: 'center' });

               doc.setFontSize(16);
               doc.text(getReportTitle(), pageWidth / 2, 30, { align: 'center' });

               doc.setFontSize(12);
               doc.setTextColor(100, 100, 100);
               doc.text(`Period: ${dateRange.start} to ${dateRange.end}`, 14, 45);
               doc.text(`Generated: ${currentDate}`, 14, 55);

               let yPosition = 70;

               switch (activeTab) {
                    case 'revenue':
                         // Revenue Summary Table
                         doc.setFontSize(14);
                         doc.setTextColor(40, 40, 40);
                         doc.text('Revenue Summary', 14, yPosition);
                         yPosition += 10;

                         const revenueData = [
                              ['Total Rent', formatCurrency(revenueSummary.total_rent)],
                              ['Total Electricity', formatCurrency(revenueSummary.total_electricity)],
                              ['Total Revenue', formatCurrency(revenueSummary.total_revenue)],
                              ['Total Payments', formatNumber(revenueSummary.total_payments)]
                         ];

                         autoTable(doc, {
                              startY: yPosition,
                              head: [['Category', 'Amount']],
                              body: revenueData,
                              theme: 'grid',
                              headStyles: { fillColor: [41, 128, 185] },
                              margin: { left: 14, right: 14 }
                         });

                         yPosition = doc.lastAutoTable.finalY + 15;

                         // Utility Trends Table
                         if (utilityTrends.length > 0) {
                              doc.setFontSize(14);
                              doc.text('Utility Consumption Trends', 14, yPosition);
                              yPosition += 10;

                              const utilityData = utilityTrends.map(item => [
                                   item?.month || 'N/A',
                                   formatCurrency(item?.electricity || 0),
                                   formatNumber(item?.payment_count || 0)
                              ]);

                              autoTable(doc, {
                                   startY: yPosition,
                                   head: [['Month', 'Electricity (₱)', 'Payment Count']],
                                   body: utilityData,
                                   theme: 'grid',
                                   headStyles: { fillColor: [39, 174, 96] },
                                   margin: { left: 14, right: 14 }
                              });
                         }
                         break;

                    case 'rent':
                         if (rentCollection.length > 0) {
                              doc.setFontSize(14);
                              doc.text('Rent Collection Report', 14, yPosition);
                              yPosition += 10;

                              const rentData = rentCollection.map(payment => [
                                   payment?.payment_id || 'N/A',
                                   payment?.tenant_name || 'Unknown',
                                   payment?.room_number || 'N/A',
                                   formatCurrency(payment?.rent_bill || 0),
                                   formatCurrency(payment?.electricity_bill || 0),
                                   formatCurrency(payment?.total_amount || 0),
                                   payment?.status?.toUpperCase() || 'UNKNOWN',
                                   payment?.due_date ? new Date(payment.due_date).toLocaleDateString() : 'N/A',
                                   payment?.payment_date ? new Date(payment.payment_date).toLocaleDateString() : 'Not Paid'
                              ]);

                              autoTable(doc, {
                                   startY: yPosition,
                                   head: [['Payment ID', 'Tenant', 'Room', 'Rent', 'Electricity', 'Total', 'Status', 'Due Date', 'Payment Date']],
                                   body: rentData,
                                   theme: 'grid',
                                   headStyles: { fillColor: [41, 128, 185] },
                                   margin: { left: 14, right: 14 },
                                   columnStyles: {
                                        0: { cellWidth: 20 },
                                        1: { cellWidth: 30 },
                                        2: { cellWidth: 15 },
                                        3: { cellWidth: 20 },
                                        4: { cellWidth: 20 },
                                        5: { cellWidth: 20 },
                                        6: { cellWidth: 20 },
                                        7: { cellWidth: 25 },
                                        8: { cellWidth: 25 }
                                   },
                                   styles: { fontSize: 8 }
                              });
                         }
                         break;

                    case 'profit':
                         if (profitLoss) {
                              doc.setFontSize(14);
                              doc.text('Profit & Loss Statement', 14, yPosition);
                              yPosition += 5;

                              doc.setFontSize(12);
                              doc.text(`Period: ${profitLoss?.period || 'N/A'}`, 14, yPosition);
                              yPosition += 15;

                              // Revenue Section
                              doc.setFontSize(13);
                              doc.text('Revenue', 14, yPosition);
                              yPosition += 8;

                              const revenueDataPdf = [
                                   ['Rent Income', formatCurrency(profitLoss?.revenue?.rent || 0)],
                                   ['Utility Income', formatCurrency(profitLoss?.revenue?.utilities || 0)],
                                   ['TOTAL REVENUE', formatCurrency(profitLoss?.revenue?.total || 0)]
                              ];

                              autoTable(doc, {
                                   startY: yPosition,
                                   body: revenueDataPdf,
                                   theme: 'grid',
                                   headStyles: { fillColor: [39, 174, 96] },
                                   margin: { left: 14, right: 14 },
                                   bodyStyles: { fontSize: 12 },
                                   styles: {
                                        fontSize: 12,
                                        cellPadding: 3,
                                        valign: 'middle'
                                   },
                                   columnStyles: {
                                        0: { fontStyle: 'bold' },
                                        1: { fontStyle: 'bold', halign: 'right' }
                                   },
                                   willDrawCell: function(data) {
                                        if (data.row.index === 2) {
                                             doc.setFillColor(230, 247, 255);
                                             data.cell.styles.fillColor = [230, 247, 255];
                                        }
                                   }
                              });

                              yPosition = doc.lastAutoTable.finalY + 15;

                              // Expenses Section
                              doc.setFontSize(13);
                              doc.text('Expenses', 14, yPosition);
                              yPosition += 8;

                              const expenseData = [
                                   ['Maintenance', formatCurrency(profitLoss?.expenses?.maintenance || 0)],
                                   ['Utilities', formatCurrency(profitLoss?.expenses?.utilities || 0)],
                                   ['Other Expenses', formatCurrency(profitLoss?.expenses?.other || 0)],
                                   ['TOTAL EXPENSES', formatCurrency(profitLoss?.expenses?.total || 0)]
                              ];

                              autoTable(doc, {
                                   startY: yPosition,
                                   body: expenseData,
                                   theme: 'grid',
                                   headStyles: { fillColor: [231, 76, 60] },
                                   margin: { left: 14, right: 14 },
                                   bodyStyles: { fontSize: 12 },
                                   styles: {
                                        fontSize: 12,
                                        cellPadding: 3,
                                        valign: 'middle'
                                   },
                                   columnStyles: {
                                        0: { fontStyle: 'bold' },
                                        1: { fontStyle: 'bold', halign: 'right' }
                                   },
                                   willDrawCell: function(data) {
                                        if (data.row.index === 3) {
                                             doc.setFillColor(255, 230, 230);
                                             data.cell.styles.fillColor = [255, 230, 230];
                                        }
                                   }
                              });

                              yPosition = doc.lastAutoTable.finalY + 15;

                              // Summary Section
                              doc.setFontSize(13);
                              doc.text('Summary', 14, yPosition);
                              yPosition += 8;

                              const netProfitLoss = profitLoss?.net_profit_loss || 0;
                              const summaryColor = netProfitLoss >= 0 ? [39, 174, 96] : [231, 76, 60];

                              const summaryData = [
                                   ['Net ' + (netProfitLoss >= 0 ? 'Profit' : 'Loss'), formatCurrency(Math.abs(netProfitLoss))],
                                   ['Profit Margin', formatPercentage(profitLoss?.profit_margin || 0)]
                              ];

                              autoTable(doc, {
                                   startY: yPosition,
                                   body: summaryData,
                                   theme: 'grid',
                                   margin: { left: 14, right: 14 },
                                   bodyStyles: { fontSize: 12 },
                                   styles: {
                                        fontSize: 12,
                                        cellPadding: 3,
                                        valign: 'middle'
                                   },
                                   columnStyles: {
                                        0: { fontStyle: 'bold' },
                                        1: { fontStyle: 'bold', halign: 'right', textColor: summaryColor }
                                   },
                                   willDrawCell: function(data) {
                                        if (data.row.index === 0) {
                                             data.cell.styles.fillColor = summaryColor;
                                             data.cell.styles.textColor = [255, 255, 255];
                                        }
                                   }
                              });
                         }
                         break;

                    case 'occupancy':
                         // Occupancy Rate
                         doc.setFontSize(14);
                         doc.text('Occupancy Rate', 14, yPosition);
                         yPosition += 10;

                         const occupancyDataPdf = [
                              ['Total Rooms', formatNumber(occupancyData.total_rooms)],
                              ['Occupied Rooms', formatNumber(occupancyData.occupied_rooms)],
                              ['Vacant Rooms', formatNumber(occupancyData.vacant_rooms)],
                              ['Occupancy Rate', formatPercentage(occupancyData.occupancy_rate)]
                         ];

                         autoTable(doc, {
                              startY: yPosition,
                              head: [['Metric', 'Value']],
                              body: occupancyDataPdf,
                              theme: 'grid',
                              headStyles: { fillColor: [155, 89, 182] },
                              margin: { left: 14, right: 14 }
                         });

                         yPosition = doc.lastAutoTable.finalY + 15;

                         // Vacancy Report
                         if (vacancyReport.length > 0) {
                              doc.setFontSize(14);
                              doc.text('Vacancy Report', 14, yPosition);
                              yPosition += 10;

                              const vacancyData = vacancyReport.map(room => [
                                   room?.room_number || 'N/A',
                                   room?.boarding_house || 'N/A',
                                   room?.location || 'N/A',
                                   room?.current_tenant || 'Vacant',
                                   room?.status?.toUpperCase() || 'UNKNOWN',
                                   room?.vacant_since || 'N/A'
                              ]);

                              autoTable(doc, {
                                   startY: yPosition,
                                   head: [['Room', 'Boarding House', 'Location', 'Current Tenant', 'Status', 'Vacant Since']],
                                   body: vacancyData,
                                   theme: 'grid',
                                   headStyles: { fillColor: [241, 196, 15] },
                                   margin: { left: 14, right: 14 },
                                   styles: { fontSize: 9 }
                              });
                         }
                         break;
               }

               // Footer
               const pageCount = doc.internal.getNumberOfPages();
               for (let i = 1; i <= pageCount; i++) {
                    doc.setPage(i);
                    doc.setFontSize(10);
                    doc.setTextColor(150, 150, 150);
                    doc.text('Page ' + i + ' of ' + pageCount, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
               }

               // Save PDF
               doc.save(`${activeTab}_report_${dateRange.start}_to_${dateRange.end}.pdf`);
          } catch (error) {
               console.error('Error generating PDF:', error);
               setError('Failed to generate PDF: ' + error.message);
          }
     };

     // Get report title based on active tab
     const getReportTitle = () => {
          switch (activeTab) {
               case 'revenue': return 'Revenue & Utilities Report';
               case 'rent': return 'Rent Collection Report';
               case 'profit': return 'Profit & Loss Statement';
               case 'occupancy': return 'Occupancy & Vacancy Report';
               default: return 'Report';
          }
     };

     // Print Functionality - COMPLETE FIXED VERSION
     const handlePrint = () => {
          try {
               // Generate the report HTML manually from state data
               const generateReportHTML = () => {
                    let reportHTML = '';

                    switch (activeTab) {
                         case 'revenue':
                              reportHTML = `
                        <div class="report-section">
                            <h2>Revenue Summary</h2>
                            <table class="report-table">
                                <thead>
                                    <tr>
                                        <th>Total Rent</th>
                                        <th>Total Electricity</th>
                                        <th>Total Revenue</th>
                                        <th>Total Payments</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>${formatCurrency(revenueSummary.total_rent)}</td>
                                        <td>${formatCurrency(revenueSummary.total_electricity)}</td>
                                        <td>${formatCurrency(revenueSummary.total_revenue)}</td>
                                        <td>${formatNumber(revenueSummary.total_payments)}</td>
                                    </tr>
                                </tbody>
                            </table>

                            <h2>Utility Consumption Trends</h2>
                            ${utilityTrends && utilityTrends.length > 0 ? `
                                <table class="report-table">
                                    <thead>
                                        <tr>
                                            <th>Month</th>
                                            <th>Electricity (₱)</th>
                                            <th>Payment Count</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${utilityTrends.map((item, index) => `
                                            <tr key="${index}">
                                                <td>${item?.month || 'N/A'}</td>
                                                <td>${formatCurrency(item?.electricity)}</td>
                                                <td>${formatNumber(item?.payment_count)}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            ` : '<p class="no-data">No utility data available for the selected period.</p>'}
                        </div>
                    `;
                              break;

                         case 'rent':
                              reportHTML = `
                        <div class="report-section">
                            <h2>Rent Collection Report</h2>
                            ${rentCollection && rentCollection.length > 0 ? `
                                <div class="table-container">
                                    <table class="report-table">
                                        <thead>
                                            <tr>
                                                <th>Payment ID</th>
                                                <th>Tenant</th>
                                                <th>Room</th>
                                                <th>Rent</th>
                                                <th>Electricity</th>
                                                <th>Total</th>
                                                <th>Status</th>
                                                <th>Due Date</th>
                                                <th>Payment Date</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${rentCollection.map((payment, index) => `
                                                <tr key="${payment?.payment_id || index}">
                                                    <td>${payment?.payment_id || 'N/A'}</td>
                                                    <td>${payment?.tenant_name || 'Unknown'}</td>
                                                    <td>${payment?.room_number || 'N/A'}</td>
                                                    <td>${formatCurrency(payment?.rent_bill)}</td>
                                                    <td>${formatCurrency(payment?.electricity_bill)}</td>
                                                    <td>${formatCurrency(payment?.total_amount)}</td>
                                                    <td>
                                                        <span class="status-badge status-${payment?.status || 'unknown'}">
                                                            ${(payment?.status || 'unknown').toUpperCase()}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        ${payment?.due_date
                                   ? new Date(payment.due_date).toLocaleDateString()
                                   : 'N/A'}
                                                    </td>
                                                    <td>
                                                        ${payment?.payment_date
                                   ? new Date(payment.payment_date).toLocaleDateString()
                                   : 'Not Paid'}
                                                    </td>
                                                </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            ` : '<p class="no-data">No payment records found for the selected filters.</p>'}
                        </div>
                    `;
                              break;

                         case 'profit':
                              if (!profitLoss) {
                                   reportHTML = '<p class="no-data">No profit/loss data available.</p>';
                              } else {
                                   reportHTML = `
                            <div class="report-section">
                                <h2>Profit & Loss Statement</h2>
                                <p class="report-period">Period: ${profitLoss?.period || 'N/A'}</p>

                                <div class="pl-section">
                                    <h3>Revenue</h3>
                                    <table class="report-table">
                                        <thead>
                                            <tr>
                                                <th>Category</th>
                                                <th>Amount (₱)</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>Rent Income</td>
                                                <td>${formatCurrency(profitLoss?.revenue?.rent)}</td>
                                            </tr>
                                            <tr>
                                                <td>Utility Income</td>
                                                <td>${formatCurrency(profitLoss?.revenue?.utilities)}</td>
                                            </tr>
                                            <tr class="total-row">
                                                <td><strong>Total Revenue</strong></td>
                                                <td><strong>${formatCurrency(profitLoss?.revenue?.total)}</strong></td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>

                                <div class="pl-section">
                                    <h3>Expenses</h3>
                                    <table class="report-table">
                                        <thead>
                                            <tr>
                                                <th>Category</th>
                                                <th>Amount (₱)</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>Maintenance</td>
                                                <td>${formatCurrency(profitLoss.expenses?.maintenance)}</td>
                                            </tr>
                                            <tr>
                                                <td>Utilities</td>
                                                <td>${formatCurrency(profitLoss.expenses?.utilities)}</td>
                                            </tr>
                                            <tr>
                                                <td>Other Expenses</td>
                                                <td>${formatCurrency(profitLoss.expenses?.other)}</td>
                                            </tr>
                                            <tr class="total-row">
                                                <td><strong>Total Expenses</strong></td>
                                                <td><strong>${formatCurrency(profitLoss.expenses?.total)}</strong></td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>

                                <div class="pl-summary">
                                    <h3>Summary</h3>
                                    <table class="report-table summary-table">
                                        <tbody>
                                            <tr class="net-row ${profitLoss?.net_profit_loss >= 0 ? 'profit' : 'loss'}">
                                                <td><strong>Net ${profitLoss?.net_profit_loss >= 0 ? 'Profit' : 'Loss'}</strong></td>
                                                <td><strong>${formatCurrency(Math.abs(profitLoss?.net_profit_loss || 0))}</strong></td>
                                            </tr>
                                            <tr>
                                                <td>Profit Margin</td>
                                                <td>${formatPercentage(profitLoss?.profit_margin)}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        `;
                              }
                              break;

                         case 'occupancy':
                              reportHTML = `
                        <div class="report-section">
                            <h2>Occupancy Rate</h2>
                            <table class="report-table">
                                <thead>
                                    <tr>
                                        <th>Total Rooms</th>
                                        <th>Occupied Rooms</th>
                                        <th>Vacant Rooms</th>
                                        <th>Occupancy Rate</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>${formatNumber(occupancyData.total_rooms)}</td>
                                        <td>${formatNumber(occupancyData.occupied_rooms)}</td>
                                        <td>${formatNumber(occupancyData.vacant_rooms)}</td>
                                        <td>${formatPercentage(occupancyData.occupancy_rate)}</td>
                                    </tr>
                                </tbody>
                            </table>

                            <h2>Vacancy Report</h2>
                            ${vacancyReport && vacancyReport.length > 0 ? `
                                <table class="report-table">
                                    <thead>
                                        <tr>
                                            <th>Room Number</th>
                                            <th>Boarding House</th>
                                            <th>Location</th>
                                            <th>Current Tenant</th>
                                            <th>Status</th>
                                            <th>Vacant Since</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${vacancyReport.map((room, index) => `
                                            <tr key="${room?.room_id || index}">
                                                <td>${room?.room_number || 'N/A'}</td>
                                                <td>${room?.boarding_house || 'N/A'}</td>
                                                <td>${room?.location || 'N/A'}</td>
                                                <td>${room?.current_tenant || 'Vacant'}</td>
                                                <td>
                                                    <span class="status-badge status-${room?.status || 'unknown'}">
                                                        ${(room?.status || 'unknown').toUpperCase()}
                                                    </span>
                                                </td>
                                                <td>${room?.vacant_since || 'N/A'}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            ` : '<p class="no-data">No vacant rooms found.</p>'}
                        </div>
                    `;
                              break;

                         default:
                              reportHTML = '<p class="no-data">No report data available.</p>';
                    }

                    return reportHTML;
               };

               // Create print window
               const printWindow = window.open('', '_blank', 'width=800,height=600');
               if (!printWindow) {
                    setError('Please allow pop-ups to print the report');
                    return;
               }

               // Generate HTML content
               const reportHTML = generateReportHTML();
               const currentDate = new Date();

               printWindow.document.write(`
<!DOCTYPE html>
<html>
<head>
    <title>${getReportTitle()} - Calonia Boarding House</title>
    <meta charset="UTF-8">
    <style>
        /* Reset and base styles */
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 30px;
            color: #333;
            line-height: 1.6;
        }
        
        /* Header */
        .report-header {
            text-align: center;
            margin-bottom: 40px;
            padding-bottom: 20px;
            border-bottom: 3px solid #3498db;
        }
        
        .report-header h1 {
            color: #2c3e50;
            font-size: 32px;
            margin-bottom: 10px;
            font-weight: bold;
        }
        
        .report-header h2 {
            color: #2980b9;
            font-size: 24px;
            margin-bottom: 15px;
        }
        
        .report-meta {
            color: #7f8c8d;
            font-size: 14px;
            margin-top: 10px;
        }
        
        .report-meta p {
            margin: 5px 0;
        }
        
        /* Report content */
        .report-section {
            margin-top: 30px;
        }
        
        .report-section h2 {
            color: #2c3e50;
            font-size: 20px;
            margin: 25px 0 15px 0;
            padding-bottom: 8px;
            border-bottom: 2px solid #ecf0f1;
        }
        
        .report-section h3 {
            color: #34495e;
            font-size: 18px;
            margin: 20px 0 10px 0;
        }
        
        /* Tables */
        .report-table {
            width: 100%;
            border-collapse: collapse;
            margin: 15px 0 25px 0;
            font-size: 14px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        
        .report-table th {
            background-color: #3498db;
            color: white;
            font-weight: bold;
            text-align: left;
            padding: 12px 15px;
            border: 1px solid #2980b9;
        }
        
        .report-table td {
            padding: 10px 15px;
            border: 1px solid #ddd;
        }
        
        .report-table tbody tr:nth-child(even) {
            background-color: #f8f9fa;
        }
        
        .report-table tbody tr:hover {
            background-color: #f1f8ff;
        }
        
        .total-row {
            background-color: #e8f4fc !important;
            font-weight: bold;
        }
        
        /* Status badges */
        .status-badge {
            display: inline-block;
            padding: 4px 10px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
            text-align: center;
            min-width: 70px;
        }
        
        .status-paid, .status-occupied {
            background-color: #d4edda;
            color: #155724;
        }
        
        .status-pending {
            background-color: #fff3cd;
            color: #856404;
        }
        
        .status-overdue, .status-available {
            background-color: #f8d7da;
            color: #721c24;
        }
        
        /* Profit/Loss specific */
        .pl-section {
            margin-bottom: 30px;
        }
        
        .pl-summary {
            margin-top: 30px;
            padding: 20px;
            background-color: #f8f9fa;
            border-radius: 8px;
        }
        
        .net-row.profit {
            background-color: #d4edda !important;
            color: #155724;
        }
        
        .net-row.loss {
            background-color: #f8d7da !important;
            color: #721c24;
        }
        
        /* No data message */
        .no-data {
            text-align: center;
            padding: 40px;
            color: #95a5a6;
            font-style: italic;
            font-size: 16px;
            border: 2px dashed #bdc3c7;
            border-radius: 8px;
            margin: 30px 0;
        }
        
        /* Print-specific styles */
        @media print {
            body {
                margin: 15px !important;
                font-size: 12px;
            }
            
            .report-header h1 {
                font-size: 24px;
            }
            
            .report-header h2 {
                font-size: 18px;
            }
            
            .report-table {
                font-size: 11px;
            }
            
            .report-table th,
            .report-table td {
                padding: 6px 8px;
            }
            
            .no-print {
                display: none !important;
            }
            
            @page {
                margin: 1cm;
            }
        }
        
        /* Footer */
        .print-footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            text-align: center;
            color: #7f8c8d;
            font-size: 12px;
        }
    </style>
</head>
<body>
    <div class="report-header">
        <h1>Calonia Boarding House</h1>
        <h2>${getReportTitle()}</h2>
        <div class="report-meta">
            <p><strong>Period:</strong> ${dateRange.start} to ${dateRange.end}</p>
            <p><strong>Generated:</strong> ${currentDate.toLocaleDateString()} ${currentDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
        </div>
    </div>
    
    ${reportHTML}
    
    <div class="print-footer">
        <p>Report generated by Calonia Boarding House Management System</p>
        <p>Page 1 of 1</p>
    </div>
    
    <script>
        // Auto-print and close
        window.onload = function() {
            setTimeout(function() {
                window.print();
            }, 500);
            
            // Close window after printing
            window.onafterprint = function() {
                setTimeout(function() {
                    window.close();
                }, 500);
            };
        };
    </script>
</body>
</html>
        `);

               printWindow.document.close();

          } catch (error) {
               console.error('Error printing:', error);
               setError('Failed to print: ' + error.message);
          }
     };

     // Initialize on component mount
     useEffect(() => {
          fetchReports();
     }, [activeTab]);

     return (
          <div className="dashboard-wrapper">
               <div className="shared-container">
                    {/* Page Header */}
                    <div className="shared-page-header shared-page-header-flex">
                         <div className="shared-header-content">
                              <h1><FiFileText className="shared-header-icon" />Income Reports</h1>
                         </div>
                         <div className="shared-action-buttons">
                              <button
                                   className="shared-btn shared-btn-secondary"
                                   onClick={generatePDF}
                                   disabled={loading}
                              >
                                   Export PDF
                              </button>
                              <button
                                   className="shared-btn shared-btn-edit"
                                   onClick={handlePrint}
                                   disabled={loading}
                              >
                                   Print Report
                              </button>
                         </div>
                    </div>

                    {/* Summary Cards - Updated to show only 3 cards for revenue tab */}
                    <div className={`shared-cards-grid ${activeTab === 'revenue' ? 'shared-grid-3' : 'shared-grid-4'}`}>
                         <div className="shared-card card-blue">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">
                                             {activeTab === 'revenue' ? formatCurrency(revenueSummary.total_revenue).replace('₱', '') :
                                                  activeTab === 'rent' ? formatCurrency(rentCollection.reduce((sum, p) => sum + (p.total_amount || 0), 0)).replace('₱', '') :
                                                       activeTab === 'profit' && profitLoss ? formatCurrency(profitLoss.revenue?.total || 0).replace('₱', '') :
                                                            activeTab === 'occupancy' ? `${occupancyData.occupancy_rate?.toFixed(0) || 0}%` : '0'}
                                        </p>
                                        <div className="shared-icon-container">
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">
                                        {activeTab === 'revenue' ? 'Total Revenue' :
                                             activeTab === 'rent' ? 'Rent Collection' :
                                                  activeTab === 'profit' ? 'Net Profit' :
                                                       'Occupancy Rate'}
                                   </h2>
                              </div>
                         </div>

                         <div className="shared-card card-green">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">
                                             {activeTab === 'revenue' ? formatNumber(revenueSummary.total_payments) :
                                                  activeTab === 'rent' ? rentCollection.length :
                                                       activeTab === 'profit' && profitLoss ? formatPercentage(profitLoss.profit_margin || 0) :
                                                            formatNumber(occupancyData.occupied_rooms)}
                                        </p>
                                        <div className="shared-icon-container">
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">
                                        {activeTab === 'revenue' ? 'Total Payments' :
                                             activeTab === 'rent' ? 'Transactions' :
                                                  activeTab === 'profit' ? 'Profit Margin' :
                                                       'Occupied Rooms'}
                                   </h2>
                              </div>
                         </div>

                         <div className="shared-card card-purple">
                              <div className="shared-card-content">
                                   <div className="shared-number-icon-container">
                                        <p className="shared-count-number">
                                             {activeTab === 'revenue' ? formatCurrency(revenueSummary.total_electricity).replace('₱', '') :
                                                  activeTab === 'rent' ? rentCollection.filter(p => p.status === 'Paid').length :
                                                       activeTab === 'profit' && profitLoss ? formatCurrency(profitLoss.expenses?.total || 0).replace('₱', '') :
                                                            formatNumber(occupancyData.vacant_rooms)}
                                        </p>
                                        <div className="shared-icon-container">
                                             <FaPesoSign className="shared-card-icon" />
                                        </div>
                                   </div>
                                   <h2 className="shared-card-title">
                                        {activeTab === 'revenue' ? 'Electricity' :
                                             activeTab === 'rent' ? 'Paid' :
                                                  activeTab === 'profit' ? 'Total Expenses' :
                                                       'Vacant Rooms'}
                                   </h2>
                              </div>
                         </div>

                         {/* Only show the orange card for non-revenue tabs */}
                         {activeTab !== 'revenue' && (
                              <div className="shared-card card-orange">
                                   <div className="shared-card-content">
                                        <div className="shared-number-icon-container">
                                             <p className="shared-count-number">
                                                  {activeTab === 'rent' ? rentCollection.filter(p => p.status !== 'Paid').length :
                                                       activeTab === 'profit' && profitLoss ? formatCurrency(Math.abs(profitLoss.net_profit_loss || 0)).replace('₱', '') :
                                                            formatNumber(occupancyData.total_rooms)}
                                             </p>
                                             <div className="shared-icon-container">
                                                  <FiHome className="shared-card-icon" />
                                             </div>
                                        </div>
                                        <h2 className="shared-card-title">
                                             {activeTab === 'rent' ? 'Pending' :
                                                  activeTab === 'profit' ? profitLoss?.net_profit_loss >= 0 ? 'Profit' : 'Loss' :
                                                       'Total Rooms'}
                                        </h2>
                                   </div>
                              </div>
                         )}
                    </div>

                    {/* Tabs */}
                    <div className="shared-search-bar">
                         <button
                              className={`shared-btn ${activeTab === 'revenue' ? 'shared-btn-primary' : ''}`}
                              onClick={() => setActiveTab('revenue')}
                         >
                              Revenue & Utilities
                         </button>
                         <button
                              className={`shared-btn ${activeTab === 'rent' ? 'shared-btn-primary' : ''}`}
                              onClick={() => setActiveTab('rent')}
                         >
                              Rent Collection
                         </button>
                         <button
                              className={`shared-btn ${activeTab === 'profit' ? 'shared-btn-primary' : ''}`}
                              onClick={() => setActiveTab('profit')}
                         >
                              Profit & Loss
                         </button>
                         <button
                              className={`shared-btn ${activeTab === 'occupancy' ? 'shared-btn-primary' : ''}`}
                              onClick={() => setActiveTab('occupancy')}
                         >
                              Occupancy & Vacancy
                         </button>
                    </div>

                    {/* Filters */}
                    <div className="shared-search-bar">
                         <div className="shared-form-group" style={{ flex: 1 }}>
                              <label className="shared-form-label">Start Date</label>
                              <input
                                   type="date"
                                   className="shared-form-input"
                                   value={dateRange.start}
                                   onChange={(e) => setDateRange({...dateRange, start: e.target.value})}
                              />
                         </div>

                         <div className="shared-form-group" style={{ flex: 1 }}>
                              <label className="shared-form-label">End Date</label>
                              <input
                                   type="date"
                                   className="shared-form-input"
                                   value={dateRange.end}
                                   onChange={(e) => setDateRange({...dateRange, end: e.target.value})}
                              />
                         </div>

                         <div className="shared-form-group" style={{ flex: 1 }}>
                              <label className="shared-form-label">Payment Status</label>
                              <select
                                   className="shared-form-input"
                                   value={filters.paymentStatus}
                                   onChange={(e) => setFilters({...filters, paymentStatus: e.target.value})}
                              >
                                   <option value="">All Status</option>
                                   <option value="paid">Paid</option>
                                   <option value="pending">Pending</option>
                                   <option value="overdue">Overdue</option>
                              </select>
                         </div>

                         <div className="shared-form-group" style={{ alignSelf: 'flex-end' }}>
                              <button
                                   className="shared-btn shared-btn-primary shared-btn-lg"
                                   onClick={fetchReports}
                                   disabled={loading}
                              >
                                   {loading ? 'Loading...' : 'Apply Filters'}
                              </button>
                         </div>
                    </div>

                    {/* Error Display */}
                    {error && (
                         <div className="shared-details-section" style={{ background: '#FFEBEE', borderLeft: '4px solid #F44336' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                   <strong style={{ color: '#C62828' }}>Error: {error}</strong>
                                   <button
                                        className="shared-btn shared-btn-sm shared-btn-danger"
                                        onClick={() => setError('')}
                                   >
                                        ×
                                   </button>
                              </div>
                         </div>
                    )}

                    {/* Loading State */}
                    {loading && (
                         <div className="shared-empty-state">
                              <div className="shared-empty-state-icon">⏳</div>
                              <p className="shared-empty-state-text">Loading reports...</p>
                         </div>
                    )}

                    {/* Report Content */}
                    {!loading && (
                         <div className="shared-details-section">
                              {/* Revenue & Utilities Tab */}
                              {activeTab === 'revenue' && (
                                   <div>
                                        <h2>Revenue Summary</h2>
                                        <div className="shared-table-container">
                                             <table className="shared-table">
                                                  <thead>
                                                  <tr>
                                                       <th>Total Rent</th>
                                                       <th>Total Electricity</th>
                                                       <th>Total Revenue</th>
                                                       <th>Total Payments</th>
                                                  </tr>
                                                  </thead>
                                                  <tbody>
                                                  <tr>
                                                       <td><strong>{formatCurrency(revenueSummary.total_rent)}</strong></td>
                                                       <td><strong>{formatCurrency(revenueSummary.total_electricity)}</strong></td>
                                                       <td><strong style={{ color: '#4CAF50' }}>{formatCurrency(revenueSummary.total_revenue)}</strong></td>
                                                       <td><strong>{formatNumber(revenueSummary.total_payments)}</strong></td>
                                                  </tr>
                                                  </tbody>
                                             </table>
                                        </div>

                                        <h3>Utility Consumption Trends</h3>
                                        {utilityTrends && utilityTrends.length > 0 ? (
                                             <div className="shared-table-container">
                                                  <table className="shared-table">
                                                       <thead>
                                                       <tr>
                                                            <th>Month</th>
                                                            <th>Electricity (₱)</th>
                                                            <th>Payment Count</th>
                                                       </tr>
                                                       </thead>
                                                       <tbody>
                                                       {utilityTrends.map((item, index) => (
                                                            <tr key={index}>
                                                                 <td>{item?.month || 'N/A'}</td>
                                                                 <td>{formatCurrency(item?.electricity)}</td>
                                                                 <td>{formatNumber(item?.payment_count)}</td>
                                                            </tr>
                                                       ))}
                                                       </tbody>
                                                  </table>
                                             </div>
                                        ) : (
                                             <div className="shared-empty-state">
                                                  <p className="shared-empty-state-text">No utility data available for the selected period.</p>
                                             </div>
                                        )}
                                   </div>
                              )}

                              {/* Rent Collection Tab */}
                              {activeTab === 'rent' && (
                                   <div>
                                        <h2>Rent Collection Report</h2>
                                        {rentCollection && rentCollection.length > 0 ? (
                                             <div className="shared-table-container">
                                                  <table className="shared-table">
                                                       <thead>
                                                       <tr>
                                                            <th>Payment ID</th>
                                                            <th>Tenant</th>
                                                            <th>Room</th>
                                                            <th>Rent</th>
                                                            <th>Electricity</th>
                                                            <th>Total</th>
                                                            <th>Status</th>
                                                            <th>Due Date</th>
                                                            <th>Payment Date</th>
                                                       </tr>
                                                       </thead>
                                                       <tbody>
                                                       {rentCollection.map((payment, index) => (
                                                            <tr key={payment?.payment_id || index}>
                                                                 <td>{payment?.payment_id || 'N/A'}</td>
                                                                 <td>{payment?.tenant_name || 'Unknown'}</td>
                                                                 <td>{payment?.room_number || 'N/A'}</td>
                                                                 <td>{formatCurrency(payment?.rent_bill)}</td>
                                                                 <td>{formatCurrency(payment?.electricity_bill)}</td>
                                                                 <td><strong>{formatCurrency(payment?.total_amount)}</strong></td>
                                                                 <td className="shared-status-cell">
                                                                      <span className={`shared-status-badge ${
                                                                           payment?.status?.toLowerCase() === 'paid' ? 'shared-status-active' :
                                                                                payment?.status?.toLowerCase() === 'pending' ? 'shared-status-pending' :
                                                                                     'shared-status-inactive'
                                                                      }`}>
                                                                           {(payment?.status || 'unknown').toUpperCase()}
                                                                      </span>
                                                                 </td>
                                                                 <td>
                                                                      {payment?.due_date
                                                                           ? new Date(payment.due_date).toLocaleDateString()
                                                                           : 'N/A'}
                                                                 </td>
                                                                 <td>
                                                                      {payment?.payment_date
                                                                           ? new Date(payment.payment_date).toLocaleDateString()
                                                                           : 'Not Paid'}
                                                                 </td>
                                                            </tr>
                                                       ))}
                                                       </tbody>
                                                  </table>
                                             </div>
                                        ) : (
                                             <div className="shared-empty-state">
                                                  <p className="shared-empty-state-text">No payment records found for the selected filters.</p>
                                             </div>
                                        )}
                                   </div>
                              )}

                              {/* Profit & Loss Tab */}
                              {activeTab === 'profit' && profitLoss && (
                                   <div>
                                        <h2>Profit & Loss Statement</h2>
                                        <p className="shared-subtitle">Period: {profitLoss?.period || 'N/A'}</p>

                                        <div className="shared-grid shared-grid-2">
                                             <div className="shared-details-section">
                                                  <h3>Revenue</h3>
                                                  <div className="shared-payment-breakdown">
                                                       <div className="shared-payment-breakdown-item">
                                                            <span className="shared-payment-breakdown-label">Rent Income</span>
                                                            <span className="shared-payment-breakdown-value">{formatCurrency(profitLoss?.revenue?.rent)}</span>
                                                       </div>
                                                       <div className="shared-payment-breakdown-item">
                                                            <span className="shared-payment-breakdown-label">Utility Income</span>
                                                            <span className="shared-payment-breakdown-value">{formatCurrency(profitLoss?.revenue?.utilities)}</span>
                                                       </div>
                                                       <div className="shared-payment-breakdown-item" style={{ borderTop: '2px solid #ddd', paddingTop: '12px' }}>
                                                            <span className="shared-payment-breakdown-label" style={{ fontWeight: 'bold' }}>Total Revenue</span>
                                                            <span className="shared-payment-breakdown-value shared-payment-breakdown-total">{formatCurrency(profitLoss?.revenue?.total)}</span>
                                                       </div>
                                                  </div>
                                             </div>

                                             <div className="shared-details-section">
                                                  <h3>Expenses</h3>
                                                  <div className="shared-form-group">
                                                       <div className="shared-form-group">
                                                            <label className="shared-form-label">Maintenance</label>
                                                            <input
                                                                 type="number"
                                                                 className="shared-form-input"
                                                                 value={profitLoss.expenses?.maintenance || 0}
                                                                 onChange={(e) => {
                                                                      const value = Number(e.target.value);
                                                                      const total = value + (profitLoss.expenses?.utilities || 0) + (profitLoss.expenses?.other || 0);
                                                                      setProfitLoss({
                                                                           ...profitLoss,
                                                                           expenses: {
                                                                                ...profitLoss.expenses,
                                                                                maintenance: value,
                                                                                total
                                                                           },
                                                                           net_profit_loss: profitLoss.revenue.total - total,
                                                                           profit_margin: profitLoss.revenue.total > 0 ? ((profitLoss.revenue.total - total) / profitLoss.revenue.total) * 100 : 0
                                                                      });
                                                                 }}
                                                            />
                                                       </div>
                                                       <div className="shared-form-group">
                                                            <label className="shared-form-label">Utilities</label>
                                                            <input
                                                                 type="number"
                                                                 className="shared-form-input"
                                                                 value={profitLoss.expenses?.utilities || 0}
                                                                 onChange={(e) => {
                                                                      const value = Number(e.target.value);
                                                                      const total = (profitLoss.expenses?.maintenance || 0) + value + (profitLoss.expenses?.other || 0);
                                                                      setProfitLoss({
                                                                           ...profitLoss,
                                                                           expenses: {
                                                                                ...profitLoss.expenses,
                                                                                utilities: value,
                                                                                total
                                                                           },
                                                                           net_profit_loss: profitLoss.revenue.total - total,
                                                                           profit_margin: profitLoss.revenue.total > 0 ? ((profitLoss.revenue.total - total) / profitLoss.revenue.total) * 100 : 0
                                                                      });
                                                                 }}
                                                            />
                                                       </div>
                                                       <div className="shared-form-group">
                                                            <label className="shared-form-label">Other Expenses</label>
                                                            <input
                                                                 type="number"
                                                                 className="shared-form-input"
                                                                 value={profitLoss.expenses?.other || 0}
                                                                 onChange={(e) => {
                                                                      const value = Number(e.target.value);
                                                                      const total = (profitLoss.expenses?.maintenance || 0) + (profitLoss.expenses?.utilities || 0) + value;
                                                                      setProfitLoss({
                                                                           ...profitLoss,
                                                                           expenses: {
                                                                                ...profitLoss.expenses,
                                                                                other: value,
                                                                                total
                                                                           },
                                                                           net_profit_loss: profitLoss.revenue.total - total,
                                                                           profit_margin: profitLoss.revenue.total > 0 ? ((profitLoss.revenue.total - total) / profitLoss.revenue.total) * 100 : 0
                                                                      });
                                                                 }}
                                                            />
                                                       </div>
                                                  </div>

                                                  <div className="shared-payment-breakdown">
                                                       <div className="shared-payment-breakdown-item">
                                                            <span className="shared-payment-breakdown-label">Maintenance</span>
                                                            <span className="shared-payment-breakdown-value">{formatCurrency(profitLoss.expenses?.maintenance)}</span>
                                                       </div>
                                                       <div className="shared-payment-breakdown-item">
                                                            <span className="shared-payment-breakdown-label">Utilities</span>
                                                            <span className="shared-payment-breakdown-value">{formatCurrency(profitLoss.expenses?.utilities)}</span>
                                                       </div>
                                                       <div className="shared-payment-breakdown-item">
                                                            <span className="shared-payment-breakdown-label">Other Expenses</span>
                                                            <span className="shared-payment-breakdown-value">{formatCurrency(profitLoss.expenses?.other)}</span>
                                                       </div>
                                                       <div className="shared-payment-breakdown-item" style={{ borderTop: '2px solid #ddd', paddingTop: '12px' }}>
                                                            <span className="shared-payment-breakdown-label" style={{ fontWeight: 'bold' }}>Total Expenses</span>
                                                            <span className="shared-payment-breakdown-value" style={{ color: '#F44336', fontWeight: 'bold' }}>{formatCurrency(profitLoss.expenses?.total)}</span>
                                                       </div>
                                                  </div>
                                             </div>
                                        </div>

                                        <div className="shared-details-section" style={{ marginTop: '20px' }}>
                                             <h3>Summary</h3>
                                             <div className="shared-total-amount" style={{
                                                  background: profitLoss?.net_profit_loss >= 0 ? '#E8F5E9' : '#FFEBEE',
                                                  color: profitLoss?.net_profit_loss >= 0 ? '#2E7D32' : '#C62828',
                                                  borderColor: profitLoss?.net_profit_loss >= 0 ? '#C8E6C9' : '#FFCDD2'
                                             }}>
                                                  Net {profitLoss?.net_profit_loss >= 0 ? 'Profit' : 'Loss'}: {formatCurrency(Math.abs(profitLoss?.net_profit_loss || 0))}
                                             </div>
                                             <p style={{ marginTop: '10px', textAlign: 'center' }}>
                                                  <strong>Profit Margin:</strong> {formatPercentage(profitLoss?.profit_margin)}
                                             </p>
                                        </div>
                                   </div>
                              )}

                              {/* Occupancy & Vacancy Tab */}
                              {activeTab === 'occupancy' && (
                                   <div>
                                        <h2>Occupancy Rate</h2>
                                        <div className="shared-table-container">
                                             <table className="shared-table">
                                                  <thead>
                                                  <tr>
                                                       <th>Total Rooms</th>
                                                       <th>Occupied Rooms</th>
                                                       <th>Vacant Rooms</th>
                                                       <th>Occupancy Rate</th>
                                                  </tr>
                                                  </thead>
                                                  <tbody>
                                                  <tr>
                                                       <td><strong>{formatNumber(occupancyData.total_rooms)}</strong></td>
                                                       <td><strong style={{ color: '#4CAF50' }}>{formatNumber(occupancyData.occupied_rooms)}</strong></td>
                                                       <td><strong style={{ color: '#F44336' }}>{formatNumber(occupancyData.vacant_rooms)}</strong></td>
                                                       <td><strong style={{ color: '#2196F3' }}>{formatPercentage(occupancyData.occupancy_rate)}</strong></td>
                                                  </tr>
                                                  </tbody>
                                             </table>
                                        </div>

                                        <h3>Vacancy Report</h3>
                                        {vacancyReport && vacancyReport.length > 0 ? (
                                             <div className="shared-table-container">
                                                  <table className="shared-table">
                                                       <thead>
                                                       <tr>
                                                            <th>Room Number</th>
                                                            <th>Boarding House</th>
                                                            <th>Location</th>
                                                            <th>Current Tenant</th>
                                                            <th>Status</th>
                                                            <th>Vacant Since</th>
                                                       </tr>
                                                       </thead>
                                                       <tbody>
                                                       {vacancyReport.map((room, index) => (
                                                            <tr key={room?.room_id || index}>
                                                                 <td>{room?.room_number || 'N/A'}</td>
                                                                 <td>{room?.boarding_house || 'N/A'}</td>
                                                                 <td>{room?.location || 'N/A'}</td>
                                                                 <td>{room?.current_tenant || 'Vacant'}</td>
                                                                 <td className="shared-status-cell">
                                                                      <span className={`shared-status-badge ${
                                                                           room?.status?.toLowerCase() === 'occupied' ? 'shared-status-active' : 'shared-status-inactive'
                                                                      }`}>
                                                                           {(room?.status || 'unknown').toUpperCase()}
                                                                      </span>
                                                                 </td>
                                                                 <td>{room?.vacant_since || 'N/A'}</td>
                                                            </tr>
                                                       ))}
                                                       </tbody>
                                                  </table>
                                             </div>
                                        ) : (
                                             <div className="shared-empty-state">
                                                  <p className="shared-empty-state-text">No vacant rooms found.</p>
                                             </div>
                                        )}
                                   </div>
                              )}
                         </div>
                    )}
               </div>
          </div>
     );
};

export default ReportsPage;