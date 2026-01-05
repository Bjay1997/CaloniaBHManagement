import React, { useEffect, useMemo, useState } from 'react';
import "../styles/sharedlayoutstyle.css";
import AddingPayments from '../components/AddingPayments';

type BoardingHouse = {
    bh_id: number;
    bh_name: string;
    location: string;
};

type Payment = {
    payment_id: number;
    first_name: string;
    last_name: string;
    room_id: number;
    electricity_bill: number;
    rent_bill: number;
    status: string;
    payment_date: string | null;
    due_date: string;
    created_at: string;
    updated_at: string;
};

type RoomType = {
    room_id: number;
    room_number: string;
    user_id: number | null;
    bh_id?: number;
};

export default function Payments() {
    const [payments, setPayments] = useState<Payment[]>([]);
    const [rooms, setRooms] = useState<RoomType[]>([]);
    const [boardingHouses, setBoardingHouses] = useState<BoardingHouse[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [showAddPayment, setShowAddPayment] = useState(false);
    const [loadingPaymentId, setLoadingPaymentId] = useState<number | null>(null);
    const itemsPerPage = 10;

    // Fetch boarding houses
    useEffect(() => {
        async function fetchBoardingHouses() {
            try {
                const res = await fetch("http://localhost:8000/boardinghouses/");
                if (!res.ok) {
                    throw new Error(`Failed to fetch boarding houses: ${res.status}`);
                }
                const data = await res.json();
                setBoardingHouses(data);
            } catch (err) {
                console.error("Error fetching boarding houses:", err);
            }
        }
        fetchBoardingHouses();
    }, []);

    // Fetch payments
    useEffect(() => {
        fetchPayments();
    }, []);

    const fetchPayments = async () => {
        try {
            const res = await fetch("http://localhost:8000/payments");
            if (!res.ok) {
                throw new Error(`Failed to fetch payments: ${res.status}`);
            }
            const data = await res.json();
            setPayments(data);
        } catch (err) {
            console.error("Error fetching payments:", err);
        }
    };

    // Fetch rooms
    useEffect(() => {
        async function fetchRooms() {
            try {
                const res = await fetch("http://localhost:8000/rooms");
                if (!res.ok) {
                    throw new Error(`Failed to fetch rooms: ${res.status}`);
                }
                const data = await res.json();
                setRooms(data);
            } catch (err) {
                console.error("Error fetching rooms:", err);
            }
        }
        fetchRooms();
    }, []);

    // Sort newest first
    const sortedPayments = useMemo(() => {
        return [...payments].sort((a, b) => {
            const dateA = a.payment_date ? new Date(a.payment_date).getTime() : new Date(a.due_date).getTime();
            const dateB = b.payment_date ? new Date(b.payment_date).getTime() : new Date(b.due_date).getTime();
            return dateB - dateA;
        });
    }, [payments]);

    const totalPages = Math.ceil(sortedPayments.length / itemsPerPage);
    const paginatedPayments = sortedPayments.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const formatDate = (d: string | null) => {
        return d ? new Date(d).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        }) : "—";
    };

    // Format currency
    const formatCurrency = (amount: number) => {
        return `₱${amount.toLocaleString('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        })}`;
    };

    // Calculate total amounts
    const totalAmount = payments.reduce((sum, p) =>
        sum + p.electricity_bill + p.rent_bill, 0
    );

    const paidAmount = payments
        .filter(p => p.status === "Paid")
        .reduce((sum, p) =>
            sum + p.electricity_bill + p.rent_bill, 0
        );

    const unpaidAmount = payments
        .filter(p => p.status === "Unpaid")
        .reduce((sum, p) =>
            sum + p.electricity_bill + p.rent_bill, 0
        );

    const handlePaymentAdded = (newPayment: Payment) => {
        setPayments((prev) => [newPayment, ...prev]);
        setShowAddPayment(false);
    };

    // Handle Mark as Paid
    const handleMarkAsPaid = async (payment: Payment) => {
        if (!confirm(`Mark payment for ${payment.first_name} ${payment.last_name} as paid?\nAmount: ${formatCurrency(payment.electricity_bill + payment.rent_bill)}`)) {
            return;
        }

        setLoadingPaymentId(payment.payment_id);

        try {
            const currentDate = new Date().toISOString().split('T')[0];
            
            const payload = {
                status: "Paid",
                payment_date: currentDate,
                electricity_bill: payment.electricity_bill,
                rent_bill: payment.rent_bill
            };

            const res = await fetch(`http://localhost:8000/payments/${payment.payment_id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify(payload),
            });

            if (!res.ok) {
                throw new Error(`Failed to update payment: ${res.status}`);
            }

            const updatedPayment = await res.json();
            
            // Update local state
            setPayments(prev => prev.map(p => 
                p.payment_id === updatedPayment.payment_id ? updatedPayment : p
            ));

            alert(`Payment marked as paid successfully!`);

        } catch (err) {
            console.error("Error marking payment as paid:", err);
            alert(`Failed to mark payment as paid: ${err.message}`);
        } finally {
            setLoadingPaymentId(null);
        }
    };

    // Get room number from room_id
    const getRoomNumber = (roomId: number) => {
        const room = rooms.find(r => r.room_id === roomId);
        return room ? `Room ${room.room_number}` : `Room ${roomId}`;
    };

    return (
        <div className="dashboard-wrapper">
            <div className="shared-container">
                {/* Page Header */}
                <div className="shared-page-header shared-page-header-flex">
                    <div className="shared-header-content">
                        <h1>Payments</h1>
                        {/* <p className="shared-page-subtitle">
                            Track and manage tenant payments
                        </p> */}
                    </div>
                    <button
                        className="shared-btn shared-btn-primary"
                        onClick={() => setShowAddPayment(true)}
                    >
                        + Add Payment
                    </button>
                </div>

                {/* Summary Cards */}
                <div className="shared-cards-grid shared-grid-3">
                    <div className="shared-card card-green">
                        <div className="shared-card-content">
                            <p className="shared-count-number">{formatCurrency(totalAmount)}</p>
                            <h2 className="shared-card-title">Total Amount</h2>
                        </div>
                    </div>

                    <div className="shared-card card-blue">
                        <div className="shared-card-content">
                            <p className="shared-count-number">{formatCurrency(paidAmount)}</p>
                            <h2 className="shared-card-title">Paid Amount</h2>
                        </div>
                    </div>

                    <div className="shared-card card-red">
                        <div className="shared-card-content">
                            <p className="shared-count-number">{formatCurrency(unpaidAmount)}</p>
                            <h2 className="shared-card-title">Unpaid Amount</h2>
                        </div>
                    </div>
                </div>

                {/* Add Payment Modal */}
                <AddingPayments
                    isOpen={showAddPayment}
                    onClose={() => setShowAddPayment(false)}
                    boardingHouses={boardingHouses}
                    rooms={rooms}
                    payments={payments}
                    onPaymentAdded={handlePaymentAdded}
                />

                {/* Payments Table */}
                <div className="shared-table-container">
                    {paginatedPayments.length > 0 ? (
                        <table className="shared-table">
                            <thead>
                            <tr>
                                <th>Room</th>
                                <th>Tenant Name</th>
                                <th>Electricity</th>
                                <th>Rent</th>
                                <th>Total</th>
                                <th>Status</th>
                                <th>Payment Date</th>
                                <th>Due Date</th>
                                <th>Actions</th>
                            </tr>
                            </thead>
                            <tbody>
                            {paginatedPayments.map((p) => {
                                const total = p.electricity_bill + p.rent_bill;
                                const isOverdue = p.status === "Unpaid" && new Date(p.due_date) < new Date();
                                
                                return (
                                    <tr key={p.payment_id} className={p.status === "Unpaid" ? "unpaid-row" : ""}>
                                        <td>
                                            <strong>{getRoomNumber(p.room_id)}</strong>
                                        </td>
                                        <td>
                                            {p.first_name} {p.last_name}
                                        </td>
                                        <td>{formatCurrency(p.electricity_bill)}</td>
                                        <td>{formatCurrency(p.rent_bill)}</td>
                                        <td><strong>{formatCurrency(total)}</strong></td>
                                        <td>
                                            <span className={`status-badge ${p.status.toLowerCase()}`}>
                                                {p.status}
                                                {isOverdue && " (Overdue)"}
                                            </span>
                                        </td>
                                        <td>{formatDate(p.payment_date)}</td>
                                        <td>{formatDate(p.due_date)}</td>
                                        <td>
                                            {p.status === "Unpaid" && (
                                                <button
                                                    className="shared-btn shared-btn-secondary shared-btn-sm"
                                                    onClick={() => handleMarkAsPaid(p)}
                                                    disabled={loadingPaymentId === p.payment_id}
                                                >
                                                    {loadingPaymentId === p.payment_id ? "Processing..." : "Mark as Paid"}
                                                </button>
                                            )}
                                            {p.status === "Paid" && (
                                                <span className="paid-text">Paid</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    ) : (
                        <div className="shared-empty-state">
                            <p className="shared-empty-state-text">No payments found</p>
                            <button
                                className="shared-btn shared-btn-primary"
                                onClick={() => setShowAddPayment(true)}
                            >
                                Add Your First Payment
                            </button>
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {sortedPayments.length > itemsPerPage && (
                    <div className="shared-pagination">
                        <div className="shared-pagination-info">
                            Showing {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, sortedPayments.length)} of {sortedPayments.length} payments
                        </div>
                        <div className="shared-pagination-controls">
                            <button
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="shared-btn"
                            >
                                Previous
                            </button>

                            <div className="shared-page-numbers">
                                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                    let pageNum;
                                    if (totalPages <= 5) {
                                        pageNum = i + 1;
                                    } else if (currentPage <= 3) {
                                        pageNum = i + 1;
                                    } else if (currentPage >= totalPages - 2) {
                                        pageNum = totalPages - 4 + i;
                                    } else {
                                        pageNum = currentPage - 2 + i;
                                    }

                                    return (
                                        <button
                                            key={pageNum}
                                            className={`shared-btn ${currentPage === pageNum ? 'shared-btn-primary' : ''}`}
                                            onClick={() => setCurrentPage(pageNum)}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="shared-btn shared-btn-secondary"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>
 
        </div>
    );
}