from fastapi import APIRouter, Body, Depends,HTTPException
from database import get_db
from sqlalchemy.orm import Session
from models import Deposit, Room,User,RoomHistory
from schemas import RoomSchema,RoomCreate,RoomUpdateSchema
from datetime import datetime,date

router = APIRouter(prefix="/rooms",tags=["rooms"])



@router.post("/",response_model=RoomSchema)
def create_room(room:RoomCreate,db:Session=Depends(get_db)):
  existing_room = db.query(Room).filter(
    Room.bh_id == room.bh_id,
    Room.room_number == room.room_number
  ).first()

  if existing_room:
      raise HTTPException(status_code=400, detail="Room with this number already exists in the boarding house.")
  new_room = Room(
    bh_id=room.bh_id,
    user_id=room.user_id,
    room_number=room.room_number,
    status=room.status,
    created_at=datetime.utcnow(),
    updated_at=datetime.utcnow()

  )
  db.add(new_room)
  db.commit()
  db.refresh(new_room)
  return new_room


@router.get("/",response_model=list[RoomSchema])
def get_rooms(db:Session=Depends(get_db)):
  rooms = db.query(Room).all()
  return rooms


@router.get("/{bh_id}", response_model=list[RoomSchema])
def get_rooms_by_bh(bh_id: int, db: Session = Depends(get_db)):
    rooms = db.query(Room).filter(Room.bh_id == bh_id).all()
    return rooms


@router.put("/{room_id}", response_model=RoomSchema)
def update_room(room_id: int, room_update: RoomUpdateSchema, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.room_id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    previous_user = room.user_id
    new_user = room_update.user_id if room_update.user_id is not None else room.user_id

    # Update room number if provided
    if room_update.room_number:
        room.room_number = room_update.room_number

    # Handle tenant assignment/unassignment
    if room_update.user_id is not None:
        if room_update.user_id == 0:
            # Unassign tenant
            room.user_id = None
            room.status = "Available"
            new_user = None
        else:
            # Assign new tenant
            new_user = room_update.user_id
            tenant = db.query(User).filter(
                User.user_id == new_user,
                User.role == "Tenant"
            ).first()
            
            if not tenant:
                raise HTTPException(status_code=404, detail="Tenant not found")
            
            # Check if tenant is already assigned to another room
            assigned_room = db.query(Room).filter(
                Room.user_id == new_user,
                Room.room_id != room_id,
                Room.status == "Occupied"
            ).first()
            
            if assigned_room:
                raise HTTPException(
                    status_code=400,
                    detail=f"Tenant is already assigned to room {assigned_room.room_number}"
                )
            
            room.user_id = new_user
            room.status = "Occupied"

    # Handle room history
    if previous_user != new_user:
        # Close previous tenant history
        if previous_user:
            history_record = db.query(RoomHistory).filter(
                RoomHistory.room_id == room.room_id,
                RoomHistory.tenant_id == previous_user,
                RoomHistory.end_date.is_(None)
            ).first()

            if history_record:
                history_record.end_date = date.today()
                history_record.status = "inactive"

        # Create new history for new tenant
        if new_user and new_user != 0:
            new_history = RoomHistory(
                room_id=room.room_id,
                tenant_id=new_user,
                start_date=date.today(),
                end_date=None,
                status="active",
                created_at=date.today(),
                updated_at=date.today()
            )
            db.add(new_history)

    # Handle deposit based on what's happening
    deposit_action = getattr(room_update, 'deposit_action', 'default')  # 'refund', 'forfeit', 'transfer', 'default'
    deposit_amount = getattr(room_update, 'deposit_amount', 1600)  # Default deposit
    
    if previous_user != new_user:
        # Tenant is changing
        
        if previous_user and previous_user != 0:
            # Handle previous tenant's deposit
            previous_deposit = db.query(Deposit).filter(
                Deposit.room_id == room_id,
                Deposit.tenant_id == previous_user
            ).first()
            
            if previous_deposit:
                if deposit_action == 'refund':
                    # Normal move-out: mark as refunded
                    previous_deposit.status = 'refunded'
                    previous_deposit.refund_date = date.today()
                    previous_deposit.refund_amount = previous_deposit.amount
                elif deposit_action == 'forfeit':
                    # Tenant broke contract: forfeit deposit
                    previous_deposit.status = 'forfeited'
                    previous_deposit.refund_date = date.today()
                    previous_deposit.refund_amount = 0
                elif deposit_action == 'transfer':
                    # Tenant moving to another room: keep deposit active but update room_id
                    # (This would need additional logic if tenant is moving to another room)
                    pass
                else:
                    # Default: mark as refunded
                    previous_deposit.status = 'refunded'
                    previous_deposit.refund_date = date.today()
                    previous_deposit.refund_amount = previous_deposit.amount
                
                room.deposit_id = None
        
        if new_user and new_user != 0:
            # Handle new tenant's deposit
            existing_deposit = db.query(Deposit).filter(
                Deposit.room_id == room_id,
                Deposit.tenant_id == new_user
            ).first()
            
            if existing_deposit:
                # Reactivate existing deposit (if tenant had this room before)
                existing_deposit.amount = deposit_amount
                existing_deposit.paid_date = date.today()
                existing_deposit.status = 'active'
                existing_deposit.refund_date = None
                existing_deposit.refund_amount = None
                room.deposit_id = existing_deposit.deposit_id
            else:
                # Create new deposit
                new_deposit = Deposit(
                    room_id=room_id,
                    tenant_id=new_user,
                    amount=deposit_amount,
                    paid_date=date.today(),
                    status='active',
                    created_at=date.today(),
                    updated_at=date.today()
                )
                db.add(new_deposit)
                db.flush()
                room.deposit_id = new_deposit.deposit_id
    elif previous_user and previous_user == new_user:
        # Same tenant, just updating deposit amount
        existing_deposit = db.query(Deposit).filter(
            Deposit.deposit_id == room.deposit_id
        ).first()
        
        if existing_deposit and deposit_amount != existing_deposit.amount:
            existing_deposit.amount = deposit_amount
            existing_deposit.updated_at = date.today()

    # Save all changes
    room.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(room)

    return room


@router.get("/assigned/{tenant_id}")
def get_assigned_room(tenant_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.user_id == tenant_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="No room assigned to this tenant")
    
    return {
        "room_id": room.room_id,
        "room_number": room.room_number,
        "status": room.status,

    }


# Room soft delete (archive) endpoint
@router.patch("/{room_id}/status")
def update_room_status(room_id: int, status_data: dict = Body(...), db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.room_id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    new_status = status_data.get("status")
    is_active = status_data.get("is_active", True if new_status != "Archived" else False)
    
    room.status = new_status
    room.is_active = is_active
    db.commit()
    db.refresh(room)
    
    return room

# Room hard delete endpoint
@router.delete("/{room_id}")
def delete_room(room_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.room_id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    # Check if room is occupied
    if room.status == "Occupied":
        raise HTTPException(
            status_code=400, 
            detail="Cannot delete an occupied room. Please vacate the room first."
        )
    
    db.delete(room)
    db.commit()
    
    return {"message": "Room deleted successfully"}