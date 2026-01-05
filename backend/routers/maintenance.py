from fastapi import APIRouter, Body, Depends, HTTPException, UploadFile, Form
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session,joinedload
from typing import List, Optional
import os
from datetime import datetime
from fastapi.encoders import jsonable_encoder
from database import get_db
from models import MaintenanceRequest,Payment,Room,User
from routers.auth import get_current_user
from schemas import MaintenanceRequestRead,PaymentRead

router = APIRouter(prefix="/maintenance", tags=["maintenance"])

# Create uploads folder if not exists
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


# Get all maintenance requests (for owner) WITH tenant info
# Update your endpoint to see the error details
@router.get("/requests")
def get_all_requests(db: Session = Depends(get_db)):
    """
    Get all maintenance requests with room and tenant information
    """
    try:
        # Simple query first to test
        requests = db.query(MaintenanceRequest).all()
        print(f"Found {len(requests)} requests")

        enhanced_requests = []
        for req in requests:
            print(f"Processing request {req.id} for room {req.room_id}")

            request_dict = {
                "id": req.id,
                "tenant_id": req.tenant_id,
                "room_id": req.room_id,
                "message": req.message,
                "image_path": req.image_path,
                "status": req.status,
                "created_at": req.created_at,
                "updated_at": req.updated_at,
                "room_info": None,
                "tenant_info": None
            }

            try:
                # Get room info
                room = db.query(Room).filter(Room.room_id == req.room_id).first()
                if room:
                    request_dict["room_info"] = {
                        "room_id": room.room_id,
                        "room_number": room.room_number,
                        "status": room.status,
                        "user_id": room.user_id
                    }

                    # Get tenant info if room has a tenant
                    if room.user_id:
                        tenant = db.query(User).filter(User.user_id == room.user_id).first()
                        if tenant:
                            request_dict["tenant_info"] = {
                                "user_id": tenant.user_id,
                                "first_name": tenant.first_name,
                                "last_name": tenant.last_name,
                                "email": tenant.email,
                                "contact_number": tenant.contact_number
                            }
                        else:
                            request_dict["tenant_info"] = None
                    else:
                        request_dict["tenant_info"] = None

            except Exception as room_err:
                print(f"Error getting room/tenant info for request {req.id}: {room_err}")
                continue

            enhanced_requests.append(request_dict)

        return enhanced_requests

    except Exception as e:
        print(f"Error in get_all_requests: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error fetching maintenance requests: {str(e)}")


# ----------------------------
# Get all maintenance requests for a tenant
# ----------------------------
@router.get("/{tenant_id}", response_model=List[MaintenanceRequestRead])
def get_tenant_requests(tenant_id: int, db: Session = Depends(get_db)):
    requests = db.query(MaintenanceRequest).filter(MaintenanceRequest.tenant_id == tenant_id).all()
    return requests

# ----------------------------
# Create a new maintenance request
# ----------------------------
@router.post("/", response_model=MaintenanceRequestRead)
def create_request(
    message: str = Form(...),
    image: Optional[UploadFile] = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)  
):
    # Find the room for this tenant
    room = db.query(Room).filter(Room.user_id == current_user["user_id"]).first()
    if not room:
        raise HTTPException(status_code=404, detail="No room assigned to this tenant")

    new_request = MaintenanceRequest(
        tenant_id=current_user["user_id"],
        room_id=room.room_id,
        message=message,
        status="Pending",
        created_at=datetime.now(),
        updated_at=datetime.now(),
    )

    # Save image if provided
    if image:
        filename = f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{image.filename}"
        filepath = os.path.join(UPLOAD_DIR, filename)
        with open(filepath, "wb") as f:
            f.write(image.file.read())
        new_request.image_path = f"uploads/{filename}"

    db.add(new_request)
    db.commit()
    db.refresh(new_request)
    return new_request

@router.get("/requests/pending")
def get_pending_requests(db: Session = Depends(get_db)):
    requests = db.query(MaintenanceRequest).filter(MaintenanceRequest.status == "Pending").all()
    return requests



# ----------------------------
# Approve a maintenance request
# ----------------------------
@router.post("/requests/{request_id}/approve")
def approve_request(request_id: int, db: Session = Depends(get_db)):
    request = db.query(MaintenanceRequest).filter(MaintenanceRequest.id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    request.status = "Completed"
    request.updated_at = datetime.now()
    db.commit()
    db.refresh(request)
    return {"message": "Maintenance request approved", "request": request}

# ----------------------------
# Reject a maintenance request
# ----------------------------
@router.post("/requests/{request_id}/reject")
def reject_request(request_id: int, db: Session = Depends(get_db)):
    request = db.query(MaintenanceRequest).filter(MaintenanceRequest.id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    request.status = "Rejected"
    request.updated_at = datetime.now()
    db.commit()
    db.refresh(request)
    return {"message": "Maintenance request rejected", "request": request}


# 1. Update maintenance request status endpoint
@router.patch("/requests/{request_id}/status")
def update_maintenance_status(request_id: int, status_data: dict = Body(...), db: Session = Depends(get_db)):
    request = db.query(MaintenanceRequest).filter(MaintenanceRequest.id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Maintenance request not found")
    
    new_status = status_data.get("status")
    if new_status not in ["pending", "in_progress", "maintenance", "completed"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    request.status = new_status
    request.updated_at = datetime.now()
    db.commit()
    db.refresh(request)
    
    return request

# 2. Complete maintenance endpoint
@router.post("/requests/{request_id}/complete")
def complete_maintenance(request_id: int, db: Session = Depends(get_db)):
    request = db.query(MaintenanceRequest).filter(MaintenanceRequest.id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Maintenance request not found")
    
    # Update maintenance request
    request.status = "completed"
    request.updated_at = datetime.now()
    
    # Update room status - check if room has tenant
    room = db.query(Room).filter(Room.room_id == request.room_id).first()
    if room:
        # First, check if there's a tenant directly assigned to the room
        if room.user_id and room.user_id > 0:
            room.status = "Occupied"
            print(f"Room {room.room_id} has tenant {room.user_id}, setting status to Occupied")
        else:
            # Check if there's an active tenant-user relationship
            # This checks the User table to see if a tenant is actually assigned to this room
            from ..models import User  # Import if not already imported
            
            # Check if there's a tenant user assigned to this room
            tenant = db.query(User).filter(
                User.user_id == room.user_id,
                User.role == "Tenant"
            ).first()
            
            if tenant:
                room.status = "Occupied"
                print(f"Found tenant {tenant.user_id} for room {room.room_id}, setting status to Occupied")
            else:
                room.status = "Available"
                print(f"No tenant found for room {room.room_id}, setting status to Available")
    
    db.commit()
    db.refresh(request)
    
    return request

# 3. Update room status endpoint (if not exists)
@router.patch("/rooms/{room_id}/status")
def update_room_status(room_id: int, status_data: dict = Body(...), db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.room_id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    new_status = status_data.get("status")
    if new_status not in ["Available", "Occupied", "Maintenance", "Archived"]:
        raise HTTPException(status_code=400, detail="Invalid room status")
    
    room.status = new_status
    room.updated_at = datetime.now()
    db.commit()
    db.refresh(room)
    
    return room