from datetime import date, datetime, timedelta
import json
import os
from typing import List
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from sqlalchemy import extract
import uuid
from pathlib import Path

from models import Payment, Room, PaymentRequest, User
from schemas import AdvancePaymentResponse, PaymentRead, PaymentCreate, PaymentRequestCreate, PaymentUpdate, PaymentWithTenant
from database import get_db

router = APIRouter(prefix="/payments", tags=["payments"])

# Configure upload settings
UPLOAD_DIR = Path("uploads/receipts")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)  # Create directory if it doesn't exist
ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf'}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB

def save_uploaded_file(file: UploadFile) -> str:
    """
    Save uploaded file and return the file path
    """
    try:
        # Validate file size
        file.file.seek(0, 2)  # Seek to end
        file_size = file.file.tell()
        file.file.seek(0)  # Reset file pointer
        
        if file_size > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail="File size must be less than 5MB")
        
        # Validate file extension
        file_ext = Path(file.filename).suffix.lower()
        if file_ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail="Only image (JPEG, PNG, GIF, WebP) and PDF files are allowed")
        
        # Generate unique filename
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        file_path = UPLOAD_DIR / unique_filename
        
        # Save file
        with open(file_path, "wb") as buffer:
            content = file.file.read()
            buffer.write(content)
        
        # Return relative path for database storage
        return f"receipts/{unique_filename}"
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error saving file: {e}")
        raise HTTPException(status_code=500, detail="Failed to save file")

@router.get("/", response_model=list[PaymentWithTenant])
def get_payments(db: Session = Depends(get_db)):
    results = (
        db.query(
            Payment,
            Room.room_number,
            User.first_name,
            User.last_name
        )
        .join(Room, Room.room_id == Payment.room_id)
        .join(User, User.user_id == Room.user_id)
        .all()
    )

    return [
        {
            "payment_id": payment.payment_id,
            "room_id": payment.room_id,
            "room_number": room_number,
            "electricity_bill": payment.electricity_bill,
            "rent_bill": payment.rent_bill,
            "status": payment.status,
            "payment_date": payment.payment_date,
            "due_date": payment.due_date,
            "first_name": first_name,
            "last_name": last_name
        }
        for payment, room_number, first_name, last_name in results
    ]





@router.post("/", response_model=PaymentRead)
def create_payment(payment: PaymentCreate, db: Session = Depends(get_db)):
    # Ensure the due_date is not in the past
    if payment.due_date < date.today():
        raise HTTPException(
            status_code=400,
            detail="Due date cannot be in the past."
        )

    month = payment.due_date.month
    year = payment.due_date.year

    # Check if payment already exists for this room in the same month
    existing_payment = (
        db.query(Payment)
        .filter(
            Payment.room_id == payment.room_id,
            extract("month", Payment.due_date) == month,
            extract("year", Payment.due_date) == year
        )
        .first()
    )

    if existing_payment:
        raise HTTPException(
            status_code=400,
            detail="A payment for this room already exists for this month."
        )

    # Create new payment
    new_payment = Payment(
        room_id=payment.room_id,
        electricity_bill=payment.electricity_bill,
        # water_bill=payment.water_bill,
        rent_bill=payment.rent_bill,
        status=payment.status,
        payment_date=payment.payment_date,
        due_date=payment.due_date,
        created_at=datetime.now().date(),
        updated_at=datetime.now().date(),
    )

    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)
    return new_payment

@router.get("/owner/{tenant_id}")
def get_payments_for_owner_view(tenant_id: int, db: Session = Depends(get_db)):
    # Find the room assigned to the tenant
    room = db.query(Room).filter(Room.user_id == tenant_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Tenant has no assigned room")

    # Get all payments for that room
    payments = db.query(Payment).filter(Payment.room_id == room.room_id).order_by(Payment.due_date.desc()).all()

    return payments

@router.get("/tenant/{tenant_id}/current", response_model=PaymentRead)
def get_current_payment(
    tenant_id: int,
    db: Session = Depends(get_db)
):
    """
    Get the current month's payment for a specific tenant.
    
    This endpoint returns the payment for the current month based on the due date.
    It looks for payments with due_date in the current month and year.
    
    If no payment is found for the current month, it returns the next upcoming payment.
    """
    try:
        # Get current month and year
        today = date.today()
        current_month = today.month
        current_year = today.year
        
        # First, try to find a payment for the current month
        current_payment = db.query(Payment).join(Room).join(User).filter(
            User.user_id == tenant_id,
            User.role == "Tenant",
            Payment.status.in_(["unpaid", "pending", "rejected"]),  # Only unpaid/pending payments
            extract('month', Payment.due_date) == current_month,
            extract('year', Payment.due_date) == current_year
        ).first()
        
        if current_payment:
            return current_payment
        
        # If no payment found for current month, get the next upcoming payment
        upcoming_payment = db.query(Payment).join(Room).join(User).filter(
            User.user_id == tenant_id,
            User.role == "Tenant",
            Payment.status.in_(["unpaid", "pending", "rejected"]),
            Payment.due_date >= today
        ).order_by(Payment.due_date.asc()).first()
        
        if upcoming_payment:
            return upcoming_payment
        
        # If no upcoming payment, get the most recent unpaid payment
        recent_unpaid = db.query(Payment).join(Room).join(User).filter(
            User.user_id == tenant_id,
            User.role == "Tenant",
            Payment.status.in_(["unpaid", "pending", "rejected"])
        ).order_by(Payment.due_date.desc()).first()
        
        if recent_unpaid:
            return recent_unpaid
        
        # If still no payment found, raise 404
        raise HTTPException(
            status_code=404,
            detail=f"No current payment found for tenant ID {tenant_id}"
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching current payment: {str(e)}"
        )
@router.get("/tenant/{tenant_id}")
def get_tenant_payment_summary(tenant_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.user_id == tenant_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="No room assigned to this tenant")

    payments = db.query(Payment).filter(Payment.room_id == room.room_id).order_by(Payment.due_date.desc()).all()
    if not payments:
        return {"balance": 0, "next_due": None, "last_payment": {"last_amount": 0, "last_date": None}}

    unpaid_payments = [p for p in payments if p.status.lower() != "paid"]
    current_balance = sum(p.rent_bill + p.electricity_bill  for p in unpaid_payments)

    next_due_payment = min(unpaid_payments, key=lambda x: x.due_date, default=None)
    next_due = next_due_payment.due_date if next_due_payment else None

    paid_payments = [p for p in payments if p.status.lower() == "paid"]
    latest_paid = max(paid_payments, key=lambda x: x.payment_date, default=None)

    last_payment = {
        "last_amount": latest_paid.rent_bill + latest_paid.electricity_bill  if latest_paid else 0,
        "last_date": latest_paid.payment_date if latest_paid else None
    }

    return {
        "balance": current_balance,
        "next_due": next_due,
        "last_payment": last_payment
    }

@router.get("/tenant/{tenant_id}/all", response_model=List[PaymentRead])
def get_tenant_all_payments(tenant_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.user_id == tenant_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="No room assigned to this tenant")
    
    payments = db.query(Payment).filter(Payment.room_id == room.room_id).order_by(Payment.due_date.desc()).all()
    return payments  # returns all payments, regardless of status

# NEW ENDPOINT: Create payment request with receipt upload
@router.post("/request-with-receipt")
async def create_payment_request_with_receipt(
        tenant_id: int = Form(...),
        payment_id: int = Form(...),
        receipt_img: UploadFile = File(None),
        db: Session = Depends(get_db)
):
    """
    Create a payment request with optional receipt upload
    """
    try:
        # Validate payment exists
        payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
        if not payment:
            raise HTTPException(status_code=404, detail="Payment not found")

        # Validate room belongs to tenant
        room = db.query(Room).filter(Room.room_id == payment.room_id).first()
        if not room:
            raise HTTPException(status_code=404, detail="Room not found")

        if room.user_id != tenant_id:
            raise HTTPException(status_code=403, detail="You can't request payment for this room")

        # Check if there's already a pending request for this payment
        existing_request = db.query(PaymentRequest).filter(
            PaymentRequest.payment_id == payment_id,
            PaymentRequest.tenant_id == tenant_id,
            PaymentRequest.status == "pending"
        ).first()

        if existing_request:
            raise HTTPException(status_code=400, detail="You already have a pending payment request for this payment")

        # Save receipt if provided
        receipt_path = None
        if receipt_img and receipt_img.filename:
            receipt_path = save_uploaded_file(receipt_img)

        # Create payment request
        new_request = PaymentRequest(
            payment_id=payment_id,
            tenant_id=tenant_id,
            status="pending"
        )
        db.add(new_request)

        # ✅ CRITICAL: Update the payment status to "pending"
        payment.status = "pending"

        # If receipt was uploaded, update the payment with receipt path
        if receipt_path:
            payment.receipt_img = receipt_path

        db.commit()
        db.refresh(new_request)
        db.refresh(payment)  # Refresh to get updated payment

        return {
            "message": "Payment request with receipt sent to owner",
            "request_id": new_request.request_id,
            "receipt_url": receipt_path,
            # ✅ Return updated payment status too
            "payment_updated": True,
            "new_payment_status": payment.status
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"ERROR in create_payment_request_with_receipt: {e}")
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

# Original request endpoint (kept for backward compatibility)
@router.post("/request/{payment_id}")
def request_payment(
    payment_id: int,
    request_data: PaymentRequestCreate,
    db: Session = Depends(get_db),
):
    try:
        tenant_id = request_data.tenant_id

        payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
        if not payment:
            raise HTTPException(status_code=404, detail="Payment not found")

        room = db.query(Room).filter(Room.room_id == payment.room_id).first()
        if not room:
            raise HTTPException(status_code=404, detail="Room not found")

        if room.user_id != tenant_id:  # <-- fixed here
            raise HTTPException(status_code=403, detail="You can't request payment for this room")

        existing_request = db.query(PaymentRequest).filter(
            PaymentRequest.payment_id == payment_id,
            PaymentRequest.tenant_id == tenant_id
        ).first()
        if existing_request:
            raise HTTPException(status_code=400, detail="Payment request already exists")

        new_request = PaymentRequest(payment_id=payment_id, tenant_id=tenant_id)
        db.add(new_request)
        db.commit()
        db.refresh(new_request)

        return {"message": "Payment request sent to owner", "request_id": new_request.request_id}
    
    except Exception as e:
        print("ERROR in request_payment:", e)
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/requests/pending")
def get_pending_payment_requests(db: Session = Depends(get_db)):
    # Get all pending payment requests
    pending_requests = db.query(PaymentRequest).filter(PaymentRequest.status == "pending").all()
    
    result = []
    for req in pending_requests:
        # Get payment info
        payment = db.query(Payment).filter(Payment.payment_id == req.payment_id).first()
        if not payment:
            continue
            
        # Get room info
        room = db.query(Room).filter(Room.room_id == payment.room_id).first()
        if not room:
            continue
            
        # Get tenant info
        tenant = db.query(User).filter(User.user_id == req.tenant_id).first()
        if not tenant:
            continue
        
        # Calculate total amount
        total_amount = payment.rent_bill + payment.electricity_bill
        
        result.append({
            "request_id": req.request_id,
            "tenant_name": f"{tenant.first_name} {tenant.last_name}",
            "room_number": room.room_number,
            "month": payment.due_date.strftime("%B %Y"),
            "amount": total_amount,
            "receipt_img": payment.receipt_img,
            "created_at": req.created_at
        })
    
    return result

@router.post("/requests/{request_id}/approve")
def approve_payment_request(request_id: int, db: Session = Depends(get_db)):
    request = db.query(PaymentRequest).filter(PaymentRequest.request_id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    # Mark payment as paid
    payment = db.query(Payment).filter(Payment.payment_id == request.payment_id).first()
    if payment:
        payment.status = "Paid"
        payment.payment_date = datetime.now().date()
        payment.updated_at = datetime.now().date()
    
    request.status = "approved"
    request.updated_at = datetime.now()
    
    db.commit()
    return {"message": "Payment approved"}

@router.post("/requests/{request_id}/reject")
def reject_payment_request(request_id: int, db: Session = Depends(get_db)):
    request = db.query(PaymentRequest).filter(PaymentRequest.request_id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    # Mark request as rejected
    request.status = "rejected"
    request.tenant_seen = False  # Mark as unseen by tenant
    request.updated_at = datetime.now()
    
    # Also update the associated payment to "rejected" status
    payment = db.query(Payment).filter(Payment.payment_id == request.payment_id).first()
    if payment:
        payment.status = "rejected"
        payment.updated_at = datetime.now().date()
    
    db.commit()
    return {"message": "Payment request rejected"}

@router.get("/{tenant_id}", response_model=List[PaymentRead])
def get_tenant_payments(tenant_id: int, db: Session = Depends(get_db)):
    payments = (
        db.query(Payment)
        .join(Room, Payment.room_id == Room.room_id)
        .filter(Room.user_id == tenant_id)
        .all()
    )
    
    return payments

def add_months_to_date(start_date: date, months_to_add: int) -> date:
    """Add months to a date, handling year rollover."""
    year = start_date.year
    month = start_date.month + months_to_add
    
    # Handle month overflow
    while month > 12:
        month -= 12
        year += 1
    
    # Ensure day is valid (set to 1st of month)
    return date(year, month, 1)

@router.post("/advance")
async def create_advance_payments(
    tenant_id: int = Form(...),
    room_id: int = Form(...),
    months: int = Form(...),
    rent_amount: int = Form(...),

    payments: str = Form(...),
    receipt: UploadFile = File(None),
    db: Session = Depends(get_db)
):
    try:
        # Parse payments JSON
        advance_payments = json.loads(payments)
        
        # Verify room belongs to tenant
        room = db.query(Room).filter(
            Room.room_id == room_id, 
            Room.user_id == tenant_id
        ).first()
        if not room:
            raise HTTPException(status_code=403, detail="Room does not belong to tenant")
        
        # Save receipt if provided
        receipt_path = None
        if receipt and receipt.filename:
            receipt_path = save_uploaded_file(receipt)
        
        created_payments = []
        created_requests = []
        today = datetime.now()
        
        # Create advance payments and payment requests for each month
        for i, payment_data in enumerate(advance_payments, 1):
            try:
                # Parse due date from the data sent by frontend
                due_date = datetime.fromisoformat(payment_data["due_date"].replace("Z", "+00:00"))
                
                # Create payment with status "unpaid"
                new_payment = Payment(
                    room_id=room_id,
                    electricity_bill=payment_data["electricity_bill"],
                    # water_bill=payment_data["water_bill"],
                    rent_bill=payment_data["rent_bill"],
                    status="unpaid",  # Owner needs to approve
                    payment_date=None,  # Will be set when owner approves
                    due_date=due_date.date(),
                    created_at=today.date(),
                    updated_at=today.date(),
                    receipt_img=receipt_path
                )
                db.add(new_payment)
                db.flush()  # Get payment_id
                
                # Create payment request for owner approval
                payment_request = PaymentRequest(
                    payment_id=new_payment.payment_id,
                    tenant_id=tenant_id,
                    status="pending",
                    tenant_seen=True,
                    owner_seen=False,
                    created_at=today
                )
                db.add(payment_request)
                
                created_payments.append(new_payment)
                created_requests.append(payment_request)
                
            except Exception as e:
                print(f"Error creating payment for month {i}: {e}")
                continue
        
        db.commit()
        
        # Return the created payment requests so they appear in notifications
        return {
            "message": f"Successfully created {len(created_payments)} advance payment(s) with {len(created_requests)} payment request(s) for owner approval",
            "payments": [{"payment_id": p.payment_id, "due_date": p.due_date} for p in created_payments],
            "requests": [{"request_id": r.request_id, "payment_id": r.payment_id} for r in created_requests]
        }
        
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid payments JSON")
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error creating advance payments: {e}")
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/advance-pending", response_model=List[AdvancePaymentResponse])
def get_pending_advance_payments(db: Session = Depends(get_db)):
    """
    Get advance payments that need owner approval
    """
    try:
        # Get all payments that are marked as paid (these are the ones tenants have submitted)
        # We're getting recent payments (last 7 days) that are marked as paid
        recent_date = datetime.now().date() - timedelta(days=7)
        
        paid_payments = db.query(Payment).filter(
            Payment.status == 'paid',
            Payment.payment_date >= recent_date
        ).order_by(Payment.created_at.desc()).all()
        
        if not paid_payments:
            return []
        
        result = []
        for payment in paid_payments:
            # Get room info
            room = db.query(Room).filter(Room.room_id == payment.room_id).first()
            if not room:
                continue
                
            # Get tenant info
            tenant = db.query(User).filter(User.user_id == room.user_id).first()
            if not tenant:
                continue
            
            # Calculate total amount
            total_amount = payment.rent_bill + payment.electricity_bill
            
            result.append(AdvancePaymentResponse(
                payment_id=payment.payment_id,
                tenant_name=f"{tenant.first_name} {tenant.last_name}",
                room_number=room.room_number,
                due_date=payment.due_date,
                amount=total_amount,
                receipt_img=payment.receipt_img,
                payment_date=payment.payment_date if payment.payment_date else datetime.now().date(),
                is_advance=True
            ))
        
        return result
        
    except Exception as e:
        print(f"Error fetching advance payments: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/advance/{payment_id}/approve")
def approve_advance_payment(payment_id: int, db: Session = Depends(get_db)):
    """
    Owner approves an advance payment
    """
    try:
        payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
        if not payment:
            raise HTTPException(status_code=404, detail="Payment not found")
        
        # Mark as approved (we'll add an approved_by_owner field)
        # For now, just keep it as paid
        # You might want to add: payment.approved_by_owner = True
        payment.updated_at = datetime.now().date()
        
        db.commit()
        
        return {"message": "Advance payment approved successfully"}
        
    except Exception as e:
        db.rollback()
        print(f"Error approving advance payment: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/advance/{payment_id}/reject")
def reject_advance_payment(payment_id: int, db: Session = Depends(get_db)):
    """
    Owner rejects an advance payment
    """
    try:
        payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
        if not payment:
            raise HTTPException(status_code=404, detail="Payment not found")
        
        # Mark as rejected
        payment.status = "rejected"
        payment.payment_date = None
        payment.updated_at = datetime.now().date()
        
        # Also update any associated payment request
        payment_request = db.query(PaymentRequest).filter(
            PaymentRequest.payment_id == payment_id
        ).first()
        
        if payment_request:
            payment_request.status = "rejected"
            payment_request.tenant_seen = False  # Mark as unseen by tenant
            payment_request.updated_at = datetime.now()
        
        db.commit()
        
        return {"message": "Advance payment rejected"}
        
    except Exception as e:
        db.rollback()
        print(f"Error rejecting advance payment: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# PUT /payments/{id} - Update payment status
@router.put("/{payment_id}")
def update_payment(
    payment_id: int, 
    payment_update: PaymentUpdate,
    db: Session = Depends(get_db)
):
    """Update payment status and payment date"""
    try:
        # Get the payment
        payment = db.query(Payment).filter(
            Payment.payment_id == payment_id
        ).first()
        
        if not payment:
            raise HTTPException(status_code=404, detail="Payment not found")
        
        # Update only the fields that are provided
        if payment_update.status is not None:
            payment.status = payment_update.status
        
        if payment_update.payment_date is not None:
            payment.payment_date = payment_update.payment_date
        
        payment.updated_at = datetime.now().date()
        
        db.commit()
        db.refresh(payment)
        
        return {
            "message": "Payment updated successfully",
            "payment": payment
        }
        
    except Exception as e:
        db.rollback()
        print(f"Error updating payment {payment_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
    
# Add this endpoint to get tenant's payment requests
@router.get("/tenant/{tenant_id}/requests")
def get_tenant_payment_requests(tenant_id: int, db: Session = Depends(get_db)):
    """Get all payment requests for a tenant including rejected ones"""
    try:
        # Get all payment requests for this tenant
        payment_requests = db.query(PaymentRequest).filter(
            PaymentRequest.tenant_id == tenant_id
        ).order_by(PaymentRequest.created_at.desc()).all()
        
        if not payment_requests:
            return []
        
        result = []
        for request in payment_requests:
            # Get payment info
            payment = db.query(Payment).filter(
                Payment.payment_id == request.payment_id
            ).first()
            
            if not payment:
                continue
                
            # Get room info
            room = db.query(Room).filter(Room.room_id == payment.room_id).first()
            if not room:
                continue
            
            # Calculate total amount
            total_amount = payment.rent_bill + payment.electricity_bill
            
            result.append({
                "request_id": request.request_id,
                "payment_id": request.payment_id,
                "status": request.status,
                "created_at": request.created_at,
                "tenant_seen": request.tenant_seen,
                "owner_seen": request.owner_seen,
                "payment": {
                    "amount": total_amount,
                    "due_date": payment.due_date,
                    "month": payment.due_date.strftime("%B %Y"),
                    "status": payment.status,
                    "rent_bill": payment.rent_bill,
                    "electricity_bill": payment.electricity_bill,
                    # "water_bill": payment.water_bill,
                    "receipt_img": payment.receipt_img
                },
                "room": {
                    "room_number": room.room_number
                }
            })
        
        return result
        
    except Exception as e:
        print(f"Error fetching tenant payment requests: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Add this endpoint to mark payment request as seen by tenant
@router.put("/requests/{request_id}/mark-seen")
def mark_request_as_seen(request_id: int, db: Session = Depends(get_db)):
    """Mark a payment request as seen by tenant"""
    try:
        request = db.query(PaymentRequest).filter(
            PaymentRequest.request_id == request_id
        ).first()
        
        if not request:
            raise HTTPException(status_code=404, detail="Request not found")
        
        request.tenant_seen = True
        request.updated_at = datetime.now()
        db.commit()
        
        return {
            "message": "Payment request marked as seen by tenant",
            "request_id": request_id
        }
        
    except Exception as e:
        db.rollback()
        print(f"Error marking request as seen: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Optional: Add this endpoint to mark all requests as seen
@router.put("/tenant/{tenant_id}/mark-all-seen")
def mark_all_requests_as_seen(tenant_id: int, db: Session = Depends(get_db)):
    """Mark all payment requests as seen by tenant"""
    try:
        # Update all unseen requests for this tenant
        updated_count = db.query(PaymentRequest).filter(
            PaymentRequest.tenant_id == tenant_id,
            PaymentRequest.tenant_seen == False
        ).update({
            "tenant_seen": True,
            "updated_at": datetime.now()
        })
        
        db.commit()
        
        return {
            "message": f"Marked {updated_count} payment requests as seen",
            "updated_count": updated_count
        }
        
    except Exception as e:
        db.rollback()
        print(f"Error marking all requests as seen: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Soft DELETE /payments/{payment_id} - Mark payment as deleted instead of removing
@router.delete("/{payment_id}")
def soft_delete_payment(payment_id: int, db: Session = Depends(get_db)):
    """Soft delete a payment (mark as deleted instead of removing)"""
    try:
        payment = db.query(Payment).filter(
            Payment.payment_id == payment_id
        ).first()
        
        if not payment:
            raise HTTPException(status_code=404, detail="Payment not found")
        
        # Mark as deleted (soft delete)
        payment.status = "deleted"  # Or add an is_deleted field
        payment.updated_at = datetime.now().date()
        
        # Also mark associated payment requests as deleted
        payment_requests = db.query(PaymentRequest).filter(
            PaymentRequest.payment_id == payment_id
        ).all()
        
        for request in payment_requests:
            request.status = "deleted"
            request.updated_at = datetime.now()
        
        db.commit()
        
        return {
            "message": "Payment marked as deleted",
            "payment_id": payment_id,
            "old_status": payment.status
        }
        
    except Exception as e:
        db.rollback()
        print(f"Error soft deleting payment {payment_id}: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete payment: {str(e)}"
        )

# NEW ENDPOINT: Check if there's a pending request for a payment
@router.get("/requests/check/{payment_id}")
def check_pending_request(payment_id: int, db: Session = Depends(get_db)):
    """
    Check if there's already a pending payment request for a specific payment
    """
    try:
        pending_request = db.query(PaymentRequest).filter(
            PaymentRequest.payment_id == payment_id,
            PaymentRequest.status == "pending"
        ).first()
        
        return {
            "has_pending": pending_request is not None,
            "request": {
                "request_id": pending_request.request_id,
                "status": pending_request.status,
                "created_at": pending_request.created_at
            } if pending_request else None
        }
        
    except Exception as e:
        print(f"Error checking pending request: {e}")
        raise HTTPException(status_code=500, detail=str(e))