from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import MaintenanceRequest, PaymentRequest, Room
from schemas import MaintenanceRequestRead, PaymentRead

router = APIRouter(prefix="/notifications", tags=["notifications"])

# Get all notifications for a tenant
@router.get("/{tenant_id}")
def get_tenant_notifications(tenant_id: int, db: Session = Depends(get_db)):
    # All maintenance and payments
    maintenance = db.query(MaintenanceRequest).filter(MaintenanceRequest.tenant_id == tenant_id).all()
    payments = db.query(PaymentRequest).filter(PaymentRequest.tenant_id == tenant_id).all()

    notifications = []

    for m in maintenance:
        if m.status == "Completed":
            notifications.append({
                "id": m.id,
                "type": "maintenance",
                "message": m.message,
                "seen": m.tenant_seen
            })

    for p in payments:
        if p.status.lower() == "approved":  # adjust status check if needed
            notifications.append({
                "id": p.request_id,
                "type": "payment",
                "message": f"Payment for {p.payment_id} confirmed",
                "seen": p.tenant_seen
            })

    return notifications


@router.post("/{tenant_id}/seen")
def mark_notifications_seen(
    tenant_id: int, db: Session = Depends(get_db)
):
    # Mark all completed payments as seen
    db.query(PaymentRequest).filter(
        PaymentRequest.tenant_id == tenant_id,
        PaymentRequest.status == "approved"
    ).update({"tenant_seen": True}, synchronize_session=False)

    # Mark all completed maintenance as seen
    db.query(MaintenanceRequest).filter(
        MaintenanceRequest.tenant_id == tenant_id,
        MaintenanceRequest.status == "Completed"
    ).update({"tenant_seen": True}, synchronize_session=False)

    db.commit()
    return {"message": "Notifications marked as seen"}




@router.get("/owner/{owner_id}")
def get_owner_notifications(owner_id: int, db: Session = Depends(get_db)):
    # Payments: all not seen by owner
    payments = db.query(PaymentRequest)\
        .filter(PaymentRequest.owner_seen == False)\
        .all()

    # Maintenance: all not seen by owner
    maintenance = db.query(MaintenanceRequest)\
        .filter(MaintenanceRequest.owner_seen == False)\
        .all()

    notifications = []

    for p in payments:
        notifications.append({
            "id": p.request_id,
            "type": "payment",
            "message": f"Payment for payment_id {p.payment_id} needs your attention",
        })

    for m in maintenance:
        notifications.append({
            "id": m.id,
            "type": "maintenance",
            "message": f'Maintenance request: "{m.message}"',
        })

    return notifications


@router.post("/owner/{owner_id}/seen")
def mark_owner_notifications_seen(owner_id: int, db: Session = Depends(get_db)):
    # Mark payments as seen by owner
    db.query(PaymentRequest)\
        .filter(PaymentRequest.owner_seen == False)\
        .update({"owner_seen": True}, synchronize_session=False)

    # Mark maintenance as seen by owner
    db.query(MaintenanceRequest)\
        .filter(MaintenanceRequest.owner_seen == False)\
        .update({"owner_seen": True}, synchronize_session=False)

    db.commit()
    return {"message": "Owner notifications marked as seen"}
