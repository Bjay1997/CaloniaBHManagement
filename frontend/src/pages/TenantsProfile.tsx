import React, { useEffect, useState } from "react";
import "../styles/sharedlayoutstyle.css";
import "../styles/sharedstyle.css";
import AddingTenant from "../components/AddingTenant";
import EditTenant from "../components/EditTenant";
import ViewTenants from "../components/ViewTenants";
import { FiUsers, FiUserPlus, FiEdit, FiEye, FiTrash2, FiRefreshCw } from "react-icons/fi";

interface TenantType {
    user_id: number;
    first_name: string;
    last_name: string;
    address: string;
    email: string;
    contact_number: string;
    status: string;
}

export default function TenantsProfile() {
    const [tenants, setTenants] = useState<TenantType[]>([]);
    const [showAddTenant, setShowAddTenant] = useState(false);
    const [editingTenant, setEditingTenant] = useState<TenantType | null>(null);
    const [viewingTenant, setViewingTenant] = useState<TenantType | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [loading, setLoading] = useState<number | null>(null);

    // Fetch all tenants
    const fetchTenants = async () => {
        try {
            const res = await fetch("http://localhost:8000/tenants/");
            const data = await res.json();
            setTenants(data);
        } catch (err) {
            console.error("Failed to load tenants:", err);
        }
    };

    useEffect(() => {
        fetchTenants();
    }, []);

    // Handle view tenant details
    const handleViewTenant = (tenant: TenantType) => {
        setViewingTenant(tenant);
    };

    // Handle blacklist tenant
    const handleBlacklistTenant = async (tenant: TenantType) => {
        if (!confirm(`Are you sure you want to blacklist ${tenant.first_name} ${tenant.last_name}?\n\nBlacklisted tenants will not be able to create new reservations.`)) {
            return;
        }

        setLoading(tenant.user_id);

        try {
            const response = await fetch(
                `http://localhost:8000/tenants/${tenant.user_id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: "blacklisted" })
                }
            );

            if (response.ok) {
                // Update tenant status in state
                setTenants((prev) =>
                    prev.map((t) =>
                        t.user_id === tenant.user_id
                            ? { ...t, status: "blacklisted" }
                            : t
                    )
                );
                alert(`${tenant.first_name} ${tenant.last_name} has been blacklisted successfully.`);
            } else {
                alert("Failed to blacklist tenant. Please try again.");
            }
        } catch (err) {
            console.error("Error blacklisting tenant:", err);
            alert("An error occurred while blacklisting the tenant.");
        } finally {
            setLoading(null);
        }
    };

    // Handle restore tenant (mark as active)
    const handleRestoreTenant = async (tenant: TenantType) => {
        if (!confirm(`Restore ${tenant.first_name} ${tenant.last_name} to active status?`)) {
            return;
        }

        setLoading(tenant.user_id);

        try {
            const response = await fetch(
                `http://localhost:8000/tenants/${tenant.user_id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: "active" })
                }
            );

            if (response.ok) {
                // Update tenant status in state
                setTenants((prev) =>
                    prev.map((t) =>
                        t.user_id === tenant.user_id
                            ? { ...t, status: "active" }
                            : t
                    )
                );
                alert(`${tenant.first_name} ${tenant.last_name} has been restored to active status.`);
            } else {
                alert("Failed to restore tenant. Please try again.");
            }
        } catch (err) {
            console.error("Error restoring tenant:", err);
            alert("An error occurred while restoring the tenant.");
        } finally {
            setLoading(null);
        }
    };

    // Filter tenants
    const filteredTenants = tenants.filter(tenant => {
        const fullName = `${tenant.first_name} ${tenant.last_name}`.toLowerCase();
        const matchesSearch = fullName.includes(searchTerm.toLowerCase()) ||
            tenant.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            tenant.contact_number.includes(searchTerm);

        const matchesStatus = statusFilter === "all" || tenant.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // Pagination
    const totalPages = Math.ceil(filteredTenants.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedTenants = filteredTenants.slice(startIndex, startIndex + itemsPerPage);

    // Handle edit
    const handleEdit = (tenant: TenantType) => {
        setEditingTenant(tenant);
    };

    // Handle page change
    const handleNextPage = () => {
        if (currentPage < totalPages) {
            setCurrentPage(currentPage + 1);
        }
    };

    const handlePrevPage = () => {
        if (currentPage > 1) {
            setCurrentPage(currentPage - 1);
        }
    };

    // Get status badge color
    const getStatusBadgeClass = (status: string) => {
        switch (status) {
            case 'active':
                return 'shared-status-active';
            case 'blacklisted':
                return 'shared-status-blacklisted';
            case 'inactive':
                return 'shared-status-inactive';
            default:
                return 'shared-status-pending';
        }
    };

    // Format status display text
    const formatStatusText = (status: string) => {
        switch (status) {
            case 'active':
                return 'Active';
            case 'blacklisted':
                return 'Blacklisted';
            case 'inactive':
                return 'Inactive';
            default:
                return status.charAt(0).toUpperCase() + status.slice(1);
        }
    };

    return (
        <>
            {/* View Tenant Modal */}
            {viewingTenant && (
                <ViewTenants
                    tenant={viewingTenant}
                    onClose={() => setViewingTenant(null)}
                />
            )}

            <div className="dashboard-wrapper">
                <div className="shared-container">
                    <div className="shared-page-header">
                        <h1><FiUsers className="shared-header-icon" /> Tenants Profile</h1>
                        <p className="shared-page-subtitle">
                            Manage tenant profiles. Blacklist tenants to prevent new reservations.
                        </p>
                    </div>

                    {/* Search and Filter Bar */}
                    <div className="shared-search-bar">
                        <input
                            type="text"
                            placeholder="Search tenants by name, email, or phone..."
                            className="shared-search-input"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                        <select
                            className="shared-filter-select"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setCurrentPage(1);
                            }}
                        >
                            <option value="all">All Status</option>
                            <option value="active">Active</option>
                            <option value="blacklisted">Blacklisted</option>
                            <option value="inactive">Inactive</option>
                        </select>
                        <button
                            className="shared-btn shared-btn-primary"
                            onClick={() => setShowAddTenant(true)}
                        >
                            <FiUserPlus /> Add New Tenant
                        </button>
                    </div>

                    {/* Add Tenant Form Modal */}
                    {showAddTenant && (
                        <AddingTenant
                            onCancel={() => setShowAddTenant(false)}
                            onTenantAdded={() => {
                                fetchTenants();
                                setShowAddTenant(false);
                            }}
                        />
                    )}

                    {/* Edit Tenant Form Modal */}
                    {editingTenant && (
                        <EditTenant
                            tenant={editingTenant}
                            onCancel={() => setEditingTenant(null)}
                            onTenantUpdated={(updatedTenant: TenantType) => {
                                setTenants((prev) =>
                                    prev.map((t) => (t.user_id === updatedTenant.user_id ? updatedTenant : t))
                                );
                                setEditingTenant(null);
                            }}
                        />
                    )}

                    {/* Tenants Table */}
                    <div className="shared-table-container">
                        {paginatedTenants.length > 0 ? (
                            <table className="shared-table">
                                <thead>
                                <tr>
                                    <th>Tenant Name</th>
                                    <th>Address</th>
                                    <th>Email</th>
                                    <th>Contact Number</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                                </thead>
                                <tbody>
                                {paginatedTenants.map((t) => (
                                    <tr key={t.user_id}>
                                        <td>
                                            <strong>{t.first_name} {t.last_name}</strong>
                                        </td>
                                        <td>{t.address || "Not specified"}</td>
                                        <td>{t.email}</td>
                                        <td>{t.contact_number}</td>
                                        <td>
                                            <span className={`shared-status-badge ${getStatusBadgeClass(t.status)}`}>
                                                {formatStatusText(t.status)}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="shared-action-buttons">
                                                <button
                                                    className="shared-btn shared-btn-secondary shared-btn-sm"
                                                    onClick={() => handleViewTenant(t)}
                                                    title="View tenant details"
                                                >
                                                    <FiEye size={14} />
                                                    View
                                                </button>
                                                <button
                                                    className="shared-btn shared-btn-edit shared-btn-sm"
                                                    onClick={() => handleEdit(t)}
                                                    title="Edit tenant information"
                                                >
                                                    <FiEdit size={14} />
                                                    Edit
                                                </button>
                                                {t.status === "blacklisted" || t.status === "inactive" ? (
                                                    <button
                                                        className="shared-btn shared-btn-success shared-btn-sm"
                                                        onClick={() => handleRestoreTenant(t)}
                                                        disabled={loading === t.user_id}
                                                        title="Restore to active status"
                                                    >
                                                        {loading === t.user_id ? (
                                                            "Processing..."
                                                        ) : (
                            <>
                                <FiRefreshCw size={14} />
                                Restore
                            </>
                        )}
                                                    </button>
                                                ) : (
                                                    <button
                                                        className="shared-btn shared-btn-danger shared-btn-sm"
                                                        onClick={() => handleBlacklistTenant(t)}
                                                        disabled={loading === t.user_id}
                                                        title="Blacklist this tenant"
                                                    >
                                                        {loading === t.user_id ? (
                                                            "Processing..."
                                                        ) : (
                            <>
                                <FiTrash2 size={14} />
                                Blacklist
                            </>
                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="shared-empty-state">
                                <FiUsers className="shared-empty-state-icon" />
                                <p className="shared-empty-state-text">
                                    {tenants.length === 0 ? "No tenants found" : "No tenants match your search"}
                                </p>
                                {tenants.length === 0 && (
                                    <button
                                        className="shared-btn shared-btn-primary"
                                        onClick={() => setShowAddTenant(true)}
                                    >
                                        <FiUserPlus /> Add Your First Tenant
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Pagination */}
                    {filteredTenants.length > itemsPerPage && (
                        <div className="shared-pagination">
                            <div className="shared-pagination-info">
                                Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredTenants.length)} of {filteredTenants.length} tenants
                            </div>
                            <div className="shared-pagination-controls">
                                <button
                                    className="shared-btn"
                                    onClick={handlePrevPage}
                                    disabled={currentPage === 1}
                                >
                                    Previous
                                </button>
                                <span className="shared-pagination-page">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <button
                                    className="shared-btn shared-btn-secondary"
                                    onClick={handleNextPage}
                                    disabled={currentPage === totalPages}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>


        </>
    );
}