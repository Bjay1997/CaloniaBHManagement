import React, { useState } from "react";
import ".././styles/maintenancerequest.css";

type MaintenanceRequestProps = {
  onRequestCreated: () => void;
};

export default function MaintenanceRequest({ onRequestCreated }: MaintenanceRequestProps) {
  const [message, setMessage] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const token = sessionStorage.getItem("bh_token");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message) return;

    const formData = new FormData();
    formData.append("message", message);
    if (image) formData.append("image", image);

    try {
      setLoading(true);
      const res = await fetch("http://localhost:8000/maintenance/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Failed to create request");
      }

      await res.json();
      setMessage("");
      setImage(null);
      onRequestCreated();
    } catch (err: any) {
      console.error(err);
      alert(`Error creating request: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="maintenance-form-container">
      <form onSubmit={handleSubmit} className="maintenance-form">
        <div>
          <label>Message:</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </div>
        <div>
          <label>Image (optional):</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImage(e.target.files ? e.target.files[0] : null)}
          />
        </div>
        <button className="tenant-btn-primary" type="submit" disabled={loading}>
          {loading ? "Submitting..." : "Submit Request"}
        </button>
      </form>
    </div>
  );
}
