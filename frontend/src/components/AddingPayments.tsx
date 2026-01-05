import React, { useState, useEffect } from "react";
import { FaMoneyBillWave, FaInfoCircle, FaCalculator, FaCalendarAlt, FaCheckCircle, FaClock, FaExclamationTriangle } from "react-icons/fa";
import { FiX, FiDollarSign, FiHome, FiCalendar, FiDroplet, FiZap, FiEye, FiEyeOff } from "react-icons/fi";
import "../styles/sharemodal.css";
import { FaPeopleRoof, FaPesoSign } from "react-icons/fa6";

type BoardingHouse = {
    bh_id: number;
    bh_name: string;
    location: string;
};

type Room = {
    room_id: number;
    room_number: string;
    user_id: number | null;
    bh_id?: number;
};

type Payment = {
    payment_id: number;
    room_id: number;
    electricity_bill: number;
    rent_bill: number;
    status: string;
    payment_date: string | null;
    due_date: string;
    created_at: string;
    updated_at: string;
};

type AddingPaymentsProps = {
    boardingHouses: BoardingHouse[];
    rooms: Room[];
    payments: Payment[];
    onPaymentAdded: (newPayment: Payment) => void;
    onClose: () => void;
    isOpen: boolean;
};

export default function AddingPayments({
    boardingHouses,
    rooms,
    payments,
    onPaymentAdded,
    onClose,
    isOpen
}: AddingPaymentsProps) {
    const [boardingHouseId, setBoardingHouseId] = useState("");
    const [filteredRooms, setFilteredRooms] = useState<Room[]>([]);
    const [roomId, setRoomId] = useState("");
    const [previousReading, setPreviousReading] = useState("");
    const [currentReading, setCurrentReading] = useState("");
    const [electricityRate, setElectricityRate] = useState("12.50");
    const [rentBill, setRentBill] = useState("1600");
    const [dueDate, setDueDate] = useState(() => getNextMonthDueDate());
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [showFormula, setShowFormula] = useState(false);
    const [paymentStatus, setPaymentStatus] = useState<"Paid" | "Unpaid">("Unpaid"); // New state for status

    // Auto-update due date whenever modal opens
    useEffect(() => {
        if (isOpen) {
            setDueDate(getNextMonthDueDate());
        }
    }, [isOpen]);

    // Function to get next month's due date
    function getNextMonthDueDate(): string {
        const today = new Date();

        // Get next month
        const nextMonth = new Date(today);
        nextMonth.setMonth(today.getMonth() + 1);

        // Add 1 day to the date
        nextMonth.setDate(today.getDate() + 1);

        // Format as YYYY-MM-DD
        const year = nextMonth.getFullYear();
        const month = String(nextMonth.getMonth() + 1).padStart(2, '0');
        const day = String(nextMonth.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    // Calculate electricity bill
    const calculateElectricityBill = () => {
        const prev = parseFloat(previousReading) || 0;
        const curr = parseFloat(currentReading) || 0;
        const rate = parseFloat(electricityRate) || 0;

        if (curr < prev) {
            return 0;
        }

        const consumption = curr - prev;
        return Math.round(consumption * rate);
    };

    // Filter rooms when boarding house is selected
    useEffect(() => {
        if (boardingHouseId) {
            const bhId = parseInt(boardingHouseId);
            // Filter rooms by boarding_house_id
            const filtered = rooms.filter(room =>
                room.bh_id === bhId &&
                room.user_id != null
            );
            setFilteredRooms(filtered);
            setRoomId(""); // Reset room selection
        } else {
            setFilteredRooms([]);
            setRoomId("");
        }
    }, [boardingHouseId, rooms]);

    // Get consumption details
    const getConsumptionDetails = () => {
        const prev = parseFloat(previousReading) || 0;
        const curr = parseFloat(currentReading) || 0;
        const rate = parseFloat(electricityRate) || 0;
        const consumption = curr - prev;
        const exactTotal = consumption * rate;
        const roundedTotal = Math.round(exactTotal);

        return {
            previous: prev,
            current: curr,
            consumption: consumption,
            rate: rate,
            exactTotal: exactTotal,
            roundedTotal: roundedTotal
        };
    };

    // Get electricity formula string
    const getFormulaString = () => {
        const prev = parseFloat(previousReading) || 0;
        const curr = parseFloat(currentReading) || 0;
        const rate = parseFloat(electricityRate) || 0;
        const consumption = curr - prev;
        const exactTotal = consumption * rate;
        const roundedTotal = Math.round(exactTotal);

        if (curr < prev) return "Invalid: Current reading must be ≥ previous reading";

        return `Electricity Calculation:\n` +
            `Consumption: ${curr.toFixed(2)} kWh - ${prev.toFixed(2)} kWh = ${consumption.toFixed(2)} kWh\n` +
            `Exact Amount: ${consumption.toFixed(2)} kWh × ₱${rate.toFixed(2)}/kWh = ₱${exactTotal.toFixed(2)}\n` +
            `Rounded to nearest peso: ₱${roundedTotal}`;
    };

    // Handle submit with electricity calculation
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const selectedRoomId = parseInt(roomId);
            const prevReading = parseFloat(previousReading);
            const currReading = parseFloat(currentReading);

            // Validate all required fields
            if (!selectedRoomId) throw new Error("Please select a room");
            if (!previousReading || !currentReading) throw new Error("Please enter both previous and current readings");
            if (currReading < prevReading) throw new Error("Current reading cannot be less than previous reading");

            // Calculate bills
            const electricityBill = Math.round(calculateElectricityBill());
            const rentBillValue = Math.round(parseFloat(rentBill) || 0);

            // Check if due date is in the past
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const selectedDueDate = new Date(dueDate);
            selectedDueDate.setHours(0, 0, 0, 0);

            if (selectedDueDate < today) {
                setDueDate(getNextMonthDueDate());
                throw new Error("Due date was adjusted to next month. Please try again.");
            }

            // Get current date for payment_date if status is Paid
            const now = new Date();
            const paymentDate = paymentStatus === "Paid" ? now.toISOString().split('T')[0] : null;

            // Prepare payload
            const payload = {
                room_id: selectedRoomId,
                electricity_bill: electricityBill,
                rent_bill: rentBillValue,
                status: paymentStatus, // Use selected status
                payment_date: paymentDate, // Only include if Paid
                due_date: dueDate,
            };

            console.log("Submitting payment:", payload);

            const res = await fetch("http://localhost:8000/payments/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify(payload),
            });

            const responseData = await res.json();

            if (!res.ok) {
                let errorMessage = "Failed to add payment";
                if (responseData.detail) {
                    if (Array.isArray(responseData.detail)) {
                        const errors = responseData.detail.map((err: any) => {
                            const field = err.loc?.[1] || 'field';
                            return `${field}: ${err.msg}`;
                        });
                        errorMessage = errors.join(', ');
                    } else if (typeof responseData.detail === 'string') {
                        errorMessage = responseData.detail;
                    }
                }
                throw new Error(errorMessage);
            }

            console.log("Payment created successfully:", responseData);
            resetForm();
            onPaymentAdded(responseData);
            onClose();

        } catch (err: any) {
            console.error("Error:", err);
            setError(err.message || "Failed to add payment. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // Check for existing payment
    const hasPaymentThisMonth = (room_id: number) => {
        if (!payments) return false;
        const selectedDate = new Date(dueDate);
        const selectedMonth = selectedDate.getMonth();
        const selectedYear = selectedDate.getFullYear();

        return payments.some((p) => {
            const pDate = new Date(p.due_date);
            return (
                p.room_id === room_id &&
                pDate.getMonth() === selectedMonth &&
                pDate.getFullYear() === selectedYear
            );
        });
    };

    // Calculate total
    const calculateTotal = () => {
        const electricity = calculateElectricityBill();
        const rent = Math.round(parseFloat(rentBill) || 0);
        return electricity + rent;
    };

    // Format date for display
    const formatDueDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        });
    };

    // Format current date for display
    const formatCurrentDate = () => {
        const now = new Date();
        return now.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        });
    };

    // Reset form
    const resetForm = () => {
        setBoardingHouseId("");
        setFilteredRooms([]);
        setRoomId("");
        setPreviousReading("");
        setCurrentReading("");
        setElectricityRate("12.50");
        setRentBill("1600");
        setDueDate(getNextMonthDueDate());
        setPaymentStatus("Unpaid"); // Reset to Unpaid
        setError("");
        setShowFormula(false);
    };

    // Handle close
    const handleClose = () => {
        resetForm();
        onClose();
    };

    // Don't render anything if not open
    if (!isOpen) return null;

    // Get consumption details here, before return
    const consumptionDetails = getConsumptionDetails();

    // Get status badge class
    const getStatusBadgeClass = () => {
        return paymentStatus === "Paid" 
            ? "shared-status-badge shared-status-badge-paid"
            : "shared-status-badge shared-status-badge-pending";
    };

    // Get status icon
    const getStatusIcon = () => {
        return paymentStatus === "Paid" 
            ? <FaCheckCircle className="shared-status-icon" />
            : <FaClock className="shared-status-icon" />;
    };

    // Get status description
    const getStatusDescription = () => {
        if (paymentStatus === "Paid") {
            return `This payment will be recorded as Paid with today's date (${formatCurrentDate()}) as the payment date. Use this when the tenant has already paid.`;
        } else {
            return "This payment will be recorded as Unpaid. The tenant has not paid yet. Payment date will be set when status changes to Paid.";
        }
    };

    // Get button text based on status
    const getButtonText = () => {
        if (loading) return "Recording Payment...";
        if (paymentStatus === "Paid") return `Record Paid Payment for ${formatDueDate(dueDate)}`;
        return `Create Unpaid Payment for ${formatDueDate(dueDate)}`;
    };

    return (
        <div className="shared-modal-overlay">
            <div className="shared-modal-container shared-modal-container-lg">
                <div className="shared-modal-header">
                    <div className="shared-modal-header-content">
                        <FaPesoSign className="shared-modal-header-icon" />
                        <div>
                            <h2>Add New Payment</h2>
                            <p className="shared-modal-subtitle">
                                {paymentStatus === "Paid" 
                                    ? "Record received payment" 
                                    : "Create payment bill for tenant"}
                            </p>
                        </div>
                    </div>
                    <button className="shared-modal-close-btn" onClick={handleClose}>
                        <FiX />
                    </button>
                </div>

                {error && (
                    <div className="shared-modal-error">
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="shared-modal-form">
                    <div className="shared-modal-form-grid">
                        {/* Boarding House Selection */}
                        <div className="shared-form-group">
                            <label className="shared-form-label">
                                <FaPeopleRoof className="shared-form-label-icon" />
                                Boarding House
                            </label>
                            <select
                                value={boardingHouseId}
                                onChange={(e) => setBoardingHouseId(e.target.value)}
                                required
                                className="shared-form-input"
                            >
                                <option value="">Select boarding house</option>
                                {boardingHouses.map((bh) => (
                                    <option key={bh.bh_id} value={bh.bh_id}>
                                        {bh.bh_name} - {bh.location}
                                    </option>
                                ))}
                            </select>
                            <p className="shared-form-help-text">
                                Select a boarding house first to see available rooms
                            </p>
                        </div>

                        {/* Room Selection */}
                        <div className="shared-form-group">
                            <label className="shared-form-label">
                                <FiHome className="shared-form-label-icon" />
                                Room
                            </label>
                            <select
                                value={roomId}
                                onChange={(e) => setRoomId(e.target.value)}
                                required
                                className="shared-form-input"
                                disabled={!boardingHouseId}
                            >
                                <option value="">Select room</option>
                                {filteredRooms
                                    .filter((room) => !hasPaymentThisMonth(room.room_id))
                                    .map((room) => (
                                        <option key={room.room_id} value={room.room_id}>
                                            Room {room.room_number}
                                        </option>
                                    ))}
                            </select>
                            {!boardingHouseId && (
                                <p className="shared-form-help-text" style={{ color: '#FF9800' }}>
                                    Please select a boarding house first
                                </p>
                            )}
                            {boardingHouseId && filteredRooms.length === 0 && (
                                <p className="shared-form-help-text" style={{ color: '#F44336' }}>
                                    No occupied rooms available in this boarding house
                                </p>
                            )}
                            {roomId && hasPaymentThisMonth(parseInt(roomId)) && (
                                <p className="shared-form-help-text" style={{ color: '#F44336' }}>
                                    This room already has a payment for {formatDueDate(dueDate)}.
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Payment Status Selection */}
                    <div className="shared-form-group shared-form-group-full">
                        <label className="shared-form-label">
                            <FaMoneyBillWave className="shared-form-label-icon" />
                            Payment Status
                        </label>
                        <div className="shared-status-selector">
                            <div className="shared-status-options">
                                <button
                                    type="button"
                                    className={`shared-status-option ${paymentStatus === "Unpaid" ? "shared-status-option-active" : ""}`}
                                    onClick={() => setPaymentStatus("Unpaid")}
                                >
                                    <FaClock className="shared-status-option-icon" />
                                    <div className="shared-status-option-content">
                                        <div className="shared-status-option-title">Pending</div>
                                        <div className="shared-status-option-description">
                                            Tenant has not paid yet. Payment date will be empty.
                                        </div>
                                    </div>
                                    <div className="shared-status-option-badge shared-status-badge-pending">
                                        Pending
                                    </div>
                                </button>
                                
                                <button
                                    type="button"
                                    className={`shared-status-option ${paymentStatus === "Paid" ? "shared-status-option-active" : ""}`}
                                    onClick={() => setPaymentStatus("Paid")}
                                >
                                    <FaCheckCircle className="shared-status-option-icon" />
                                    <div className="shared-status-option-content">
                                        <div className="shared-status-option-title">Paid</div>
                                        <div className="shared-status-option-description">
                                            Tenant has already paid. Today's date will be recorded as payment date.
                                        </div>
                                    </div>
                                    <div className="shared-status-option-badge shared-status-badge-paid">
                                        Paid
                                    </div>
                                </button>
                            </div>
                        </div>
                        <p className="shared-form-help-text">
                            {getStatusDescription()}
                        </p>
                    </div>

                    {/* Current Status Display */}
                    <div className="shared-form-group shared-form-group-full">
                        <div className="shared-payment-status-info">
                            <div className={getStatusBadgeClass()}>
                                {getStatusIcon()}
                                <span>Payment Status: <strong>{paymentStatus}</strong></span>
                            </div>
                            {paymentStatus === "Paid" && (
                                <p className="shared-payment-status-note">
                                    <FaInfoCircle /> Payment date will be set to today: {formatCurrentDate()}
                                </p>
                            )}
                            {paymentStatus === "Pending" && (
                                <p className="shared-payment-status-note">
                                    <FaExclamationTriangle /> Payment date will remain empty until marked as Paid
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Auto Due Date Display */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FaCalendarAlt className="shared-form-label-icon" />
                            Due Date (Auto-set)
                        </label>
                        <div className="shared-auto-date-display">
                            <div className="shared-date-value">
                                {formatDueDate(dueDate)}
                            </div>
                            <div className="shared-date-note">
                                Automatically set to same day next month + 1 day
                            </div>
                        </div>
                        <input
                            type="hidden"
                            value={dueDate}
                            readOnly
                        />
                    </div>

                    {/* Electricity Rate */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FiZap className="shared-form-label-icon" />
                            Rate per kWh
                        </label>
                        <input
                            type="number"
                            value={electricityRate}
                            onChange={(e) => setElectricityRate(e.target.value)}
                            required
                            className="shared-form-input"
                            placeholder="12.50"
                            min="0"
                            step="0.01"
                        />
                        <p className="shared-form-help-text">
                            Electricity rate in pesos per kWh
                        </p>
                    </div>

                    {/* Previous Reading */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FiZap className="shared-form-label-icon" />
                            Previous Reading (kWh)
                        </label>
                        <input
                            type="number"
                            value={previousReading}
                            onChange={(e) => setPreviousReading(e.target.value)}
                            required
                            className="shared-form-input"
                            placeholder="0"
                            min="0"
                            step="0.01"
                        />
                        <p className="shared-form-help-text">
                            Submeter reading from last billing period
                        </p>
                    </div>

                    {/* Current Reading */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FiZap className="shared-form-label-icon" />
                            Current Reading (kWh)
                        </label>
                        <input
                            type="number"
                            value={currentReading}
                            onChange={(e) => setCurrentReading(e.target.value)}
                            required
                            className="shared-form-input"
                            placeholder="0"
                            min="0"
                            step="0.01"
                        />
                        <p className="shared-form-help-text">
                            Current submeter reading
                        </p>
                    </div>

                    {/* Electricity Consumption Summary */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FiZap className="shared-form-label-icon" />
                            Electricity Summary
                        </label>
                        <div className="shared-electricity-summary">
                            <div className="shared-consumption-row">
                                <span>Previous Reading:</span>
                                <span>{consumptionDetails.previous.toFixed(2)} kWh</span>
                            </div>
                            <div className="shared-consumption-row">
                                <span>Current Reading:</span>
                                <span>{consumptionDetails.current.toFixed(2)} kWh</span>
                            </div>
                            <div className="shared-consumption-row">
                                <span>Consumption:</span>
                                <span>{consumptionDetails.consumption.toFixed(2)} kWh</span>
                            </div>
                            <div className="shared-consumption-row">
                                <span>Rate:</span>
                                <span>₱{consumptionDetails.rate.toFixed(2)}/kWh</span>
                            </div>
                            <div className="shared-consumption-row">
                                <span>Exact Amount:</span>
                                <span>₱{consumptionDetails.exactTotal.toFixed(2)}</span>
                            </div>
                            <div className="shared-consumption-row shared-consumption-total">
                                <span>Electricity Bill (Rounded):</span>
                                <span>₱{consumptionDetails.roundedTotal.toLocaleString('en-US', {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 0
                                })}</span>
                            </div>
                        </div>
                        <p className="shared-form-help-text">
                            Note: Bill amounts are rounded to the nearest peso (no centavos)
                        </p>
                    </div>

                    {/* Formula Toggle and Display */}
                    <div className="shared-form-group">
                        <div className="shared-formula-toggle-container">
                            <button
                                type="button"
                                onClick={() => setShowFormula(!showFormula)}
                                className="shared-btn shared-btn-secondary"
                            >
                                {showFormula ? <FiEyeOff /> : <FiEye />}
                                <span>{showFormula ? "Hide Calculation" : "Show Calculation"}</span>
                                <FaCalculator />
                            </button>
                        </div>
                    </div>

                    {/* Formula Display */}
                    {showFormula && (
                        <div className="shared-form-group shared-form-group-full">
                            <div className="shared-formula-display">
                                <div className="shared-formula-header">
                                    <FaCalculator className="shared-formula-icon" />
                                    <h4>Electricity Calculation</h4>
                                </div>
                                <div className="shared-formula-content">
                                    <pre>{getFormulaString()}</pre>
                                    <p className="shared-formula-note">
                                        <FaInfoCircle /> This calculation will be shown to the tenant for transparency.
                                        Tenants can verify their bill matches the submeter readings and rate.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Rent Bill - Fixed at 1600 */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FiHome className="shared-form-label-icon" />
                            Rent Bill
                        </label>
                        <div className="shared-fixed-amount-container">
                            <div className="shared-fixed-amount-value">
                                ₱1,600.00
                            </div>
                            <input
                                type="hidden"
                                value={rentBill}
                                readOnly
                            />
                        </div>
                        <p className="shared-form-help-text">
                            Fixed monthly rent amount (non-editable)
                        </p>
                    </div>

                    {/* Total Amount */}
                    <div className="shared-form-group">
                        <label className="shared-form-label">
                            <FiDollarSign className="shared-form-label-icon" />
                            Total Amount
                        </label>
                        <div className="shared-total-amount shared-total-amount-emphasis">
                            ₱{calculateTotal().toLocaleString('en-US', {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 0
                        })}
                        </div>
                        <p className="shared-form-help-text">
                            Sum of Electricity and Rent bills for {formatDueDate(dueDate)}
                        </p>
                    </div>

                    <div className="shared-modal-info">
                        <p className="shared-modal-info-text">
                            <FaMoneyBillWave className="shared-modal-info-icon" />
                            <strong>Payment Summary:</strong> This payment will be recorded as <strong>{paymentStatus}</strong>
                            {paymentStatus === "Paid" ? ` with today's date (${formatCurrentDate()}) as payment date` : " (not paid yet)"}
                            {paymentStatus === "Pending" && " - no payment date will be set"}
                            {paymentStatus === "Paid" && ` and due on ${formatDueDate(dueDate)}.`}
                            {paymentStatus === "Pending" && `. Due date is ${formatDueDate(dueDate)}.`}
                            Electricity is calculated automatically from submeter readings. Rent is fixed at ₱1,600.
                        </p>
                    </div>

                    <div className="shared-modal-actions">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="shared-btn"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading ||
                                !boardingHouseId ||
                                roomId === "" ||
                                parseFloat(currentReading) < parseFloat(previousReading) ||
                                hasPaymentThisMonth(parseInt(roomId))
                            }
                            className={`shared-btn ${paymentStatus === "Paid" ? "shared-btn-success" : "shared-btn-primary"}`}
                        >
                            {getButtonText()}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}