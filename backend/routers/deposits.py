from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date, datetime
from pydantic import BaseModel, validator
from decimal import Decimal
from schemas import DepositBase,DepositCreate,DepositRead,DepositRefund,DepositUpdate
from database import get_db
from models import Deposit,Room,User

router = APIRouter(prefix="/deposits", tags=["deposits"])



# Endpoints
@router.get("/", response_model=List[DepositRead])
async def get_all_deposits(
        skip: int = 0,
        limit: int = 100,
        status: Optional[str] = None,
        db: Session = Depends(get_db)
):
    """Get all deposits with optional status filter"""
    query = db.query(Deposit)

    if status:
        query = query.filter(Deposit.status == status)

    deposits = query.offset(skip).limit(limit).all()
    return deposits

@router.get("/{deposit_id}", response_model=DepositRead)
async def get_deposit(
        deposit_id: int,
        db: Session = Depends(get_db)
):
    """Get a specific deposit by ID"""
    deposit = db.query(Deposit).filter(Deposit.deposit_id == deposit_id).first()

    if not deposit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Deposit not found"
        )

    return deposit

@router.get("/room/{room_id}", response_model=DepositRead)
async def get_deposit_by_room(
        room_id: int,
        db: Session = Depends(get_db)
):
    """Get active deposit for a room"""
    deposit = db.query(Deposit).filter(
        Deposit.room_id == room_id,
        Deposit.status == "active"
    ).first()

    if not deposit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active deposit found for this room"
        )

    return deposit

@router.get("/tenant/{tenant_id}", response_model=List[DepositRead])
async def get_deposits_by_tenant(
        tenant_id: int,
        db: Session = Depends(get_db)
):
    """Get all deposits for a specific tenant"""
    deposits = db.query(Deposit).filter(
        Deposit.tenant_id == tenant_id
    ).order_by(Deposit.created_at.desc()).all()

    return deposits

@router.post("/", response_model=DepositRead, status_code=status.HTTP_201_CREATED)
async def create_deposit(
        deposit: DepositCreate,
        db: Session = Depends(get_db)
):
    """Create a new deposit"""
    # Check if room exists
    room = db.query(Room).filter(Room.room_id == deposit.room_id).first()
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found"
        )

    # Check if tenant exists
    tenant = db.query(User).filter(User.user_id == deposit.tenant_id).first()
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )

    # Check if room already has an active deposit
    existing_deposit = db.query(Deposit).filter(
        Deposit.room_id == deposit.room_id,
        Deposit.status.in_(["active", "pending"])  # Check both active and pending
    ).first()

    if existing_deposit:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Room already has a deposit (active or pending)"
        )

    # Auto-set status based on paid_date
    deposit_status = "active" if deposit.paid_date else "pending"

    # Create new deposit
    db_deposit = Deposit(
        room_id=deposit.room_id,
        tenant_id=deposit.tenant_id,
        amount=deposit.amount,
        paid_date=deposit.paid_date,
        status=deposit_status,  # Use auto-determined status
    )

    try:
        db.add(db_deposit)
        db.commit()
        db.refresh(db_deposit)

        # Update room with deposit reference
        room.deposit_id = db_deposit.deposit_id
        db.commit()

        return db_deposit
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create deposit: {str(e)}"
        )
@router.put("/{deposit_id}", response_model=DepositRead)
async def update_deposit(
        deposit_id: int,
        deposit_update: DepositUpdate,
        db: Session = Depends(get_db)
):
    """Update a deposit"""
    deposit = db.query(Deposit).filter(Deposit.deposit_id == deposit_id).first()

    if not deposit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Deposit not found"
        )

    # Update fields
    update_data = deposit_update.dict(exclude_unset=True)

    # Handle refund logic
    if "refund_date" in update_data or "refund_amount" in update_data:
        if update_data.get("status") != "refunded":
            update_data["status"] = "refunded"

    for field, value in update_data.items():
        if hasattr(deposit, field):
            setattr(deposit, field, value)

    deposit.updated_at = datetime.utcnow()

    try:
        db.commit()
        db.refresh(deposit)
        return deposit
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update deposit: {str(e)}"
        )

@router.put("/{deposit_id}/refund", response_model=DepositRead)
async def refund_deposit(
        deposit_id: int,
        refund_data: DepositRefund,
        db: Session = Depends(get_db)
):
    """Refund a deposit"""
    deposit = db.query(Deposit).filter(Deposit.deposit_id == deposit_id).first()

    if not deposit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Deposit not found"
        )

    if deposit.status == "refunded":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Deposit already refunded"
        )

    if deposit.status == "forfeited":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Deposit has been forfeited and cannot be refunded"
        )

    # Update deposit with refund info
    deposit.refund_date = refund_data.refund_date
    deposit.refund_amount = refund_data.refund_amount
    deposit.status = "refunded"
    deposit.updated_at = datetime.utcnow()

    try:
        db.commit()
        db.refresh(deposit)
        return deposit
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to refund deposit: {str(e)}"
        )

@router.put("/{deposit_id}/forfeit", response_model=DepositRead)
async def forfeit_deposit(
        deposit_id: int,
        db: Session = Depends(get_db)
):
    """Forfeit a deposit (tenant broke rules, didn't pay rent, etc.)"""
    deposit = db.query(Deposit).filter(Deposit.deposit_id == deposit_id).first()

    if not deposit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Deposit not found"
        )

    if deposit.status == "refunded":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Deposit already refunded"
        )

    if deposit.status == "forfeited":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Deposit already forfeited"
        )

    # Mark deposit as forfeited
    deposit.status = "forfeited"
    deposit.updated_at = datetime.utcnow()

    try:
        db.commit()
        db.refresh(deposit)
        return deposit
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to forfeit deposit: {str(e)}"
        )

@router.delete("/{deposit_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_deposit(
        deposit_id: int,
        db: Session = Depends(get_db)
):
    """Delete a deposit (only if it's pending)"""
    deposit = db.query(Deposit).filter(Deposit.deposit_id == deposit_id).first()

    if not deposit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Deposit not found"
        )

    # Only allow deletion of pending deposits
    if deposit.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only pending deposits can be deleted"
        )

    try:
        # Remove deposit reference from room if exists
        room = db.query(Room).filter(Room.deposit_id == deposit_id).first()
        if room:
            room.deposit_id = None

        db.delete(deposit)
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete deposit: {str(e)}"
        )

@router.get("/stats/summary", response_model=dict)
async def get_deposit_summary(
        db: Session = Depends(get_db)
):
    """Get deposit statistics"""
    total_deposits = db.query(Deposit).count()

    # Get counts by status
    status_counts = {}
    for status in ['active', 'refunded', 'forfeited', 'pending']:
        count = db.query(Deposit).filter(Deposit.status == status).count()
        status_counts[status] = count

    # Get total amount by status
    amount_by_status = {}
    for status in ['active', 'refunded', 'forfeited', 'pending']:
        result = db.query(func.sum(Deposit.amount)).filter(Deposit.status == status).scalar()
        amount_by_status[status] = float(result) if result else 0.0

    # Get total refunded amount
    total_refunded = db.query(func.sum(Deposit.refund_amount)).filter(
        Deposit.status == "refunded",
        Deposit.refund_amount.isnot(None)
    ).scalar()

    return {
        "total_deposits": total_deposits,
        "status_counts": status_counts,
        "amount_by_status": amount_by_status,
        "total_refunded": float(total_refunded) if total_refunded else 0.0
    }

# Helper endpoint for checking deposit availability
@router.get("/room/{room_id}/can-create")
async def can_create_deposit_for_room(
        room_id: int,
        db: Session = Depends(get_db)
):
    """Check if a deposit can be created for a room"""
    # Check if room exists
    room = db.query(Room).filter(Room.room_id == room_id).first()
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found"
        )

    # Check if room already has active deposit
    existing_deposit = db.query(Deposit).filter(
        Deposit.room_id == room_id,
        Deposit.status == "active"
    ).first()

    return {
        "can_create": existing_deposit is None,
        "room_id": room_id,
        "existing_deposit": existing_deposit.deposit_id if existing_deposit else None
    }