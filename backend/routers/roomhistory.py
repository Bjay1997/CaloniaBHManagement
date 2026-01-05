from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import RoomHistory, Room, User
from datetime import date
from typing import List, Optional
from schemas import RoomHistorySchema,RoomHistoryWithTenantSchema

router = APIRouter(prefix="/roomhistory", tags=["roomhistory"])

# Optional: Response model for room history
from pydantic import BaseModel


# Get room history by room_id with optional filters
@router.get("/", response_model=List[RoomHistoryWithTenantSchema])
def get_room_history(
    room_id: Optional[int] = None,
    tenant_id: Optional[int] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Get room history with optional filters.
    
    Query parameters:
    - room_id: Filter by specific room
    - tenant_id: Filter by specific tenant
    - status: Filter by status (active/inactive)
    
    Returns list of room history records with tenant information.
    """
    try:
        # Start building query
        query = db.query(RoomHistory)
        
        # Apply filters if provided
        if room_id is not None:
            query = query.filter(RoomHistory.room_id == room_id)
        
        if tenant_id is not None:
            query = query.filter(RoomHistory.tenant_id == tenant_id)
        
        if status is not None:
            query = query.filter(RoomHistory.status == status)
        
        # Get room history records
        history_records = query.order_by(
            RoomHistory.start_date.desc(),
            RoomHistory.room_history_id.desc()
        ).all()
        
        # Convert to list and add tenant names
        result = []
        for record in history_records:
            # Get tenant information
            tenant = db.query(User).filter(User.user_id == record.tenant_id).first()
            tenant_name = f"{tenant.first_name} {tenant.last_name}" if tenant else "Unknown"
            
            # Create response object
            history_data = {
                "room_history_id": record.room_history_id,
                "room_id": record.room_id,
                "tenant_id": record.tenant_id,
                "start_date": record.start_date,
                "end_date": record.end_date,
                "status": record.status,
                "created_at": record.created_at,
                "updated_at": record.updated_at,
                "tenant_name": tenant_name,
                "tenant_first_name": tenant.first_name if tenant else None,
                "tenant_last_name": tenant.last_name if tenant else None
            }
            result.append(history_data)
        
        return result
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching room history: {str(e)}")