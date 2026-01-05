from fastapi import APIRouter, Body,Depends,HTTPException
from models import User,Room
from database import get_db
from sqlalchemy.orm import Session
from schemas import TenantSchema,TenantUpdateSchema

router = APIRouter(prefix="/tenants", tags=["tenants"])




@router.get("/", response_model=list[TenantSchema])
def get_tenants(db: Session = Depends(get_db)):
    tenants = db.query(User).filter(User.role == "Tenant").all()
    return tenants

# 1. Hard Delete endpoint (completely remove)
@router.delete("/{user_id}")
def hard_delete_tenant(user_id: int, db: Session = Depends(get_db)):
    tenant = db.query(User).filter(User.user_id == user_id, User.role == "Tenant").first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    db.delete(tenant)
    db.commit()
    
    return {"message": "Tenant permanently deleted"}

# Update the status endpoint to handle all three statuses
@router.patch("/{user_id}/status", response_model=TenantSchema)
def update_tenant_status(user_id: int, status_data: dict = Body(...), db: Session = Depends(get_db)):
    """
    Update tenant status (active, inactive, or blacklisted)
    Expected request body: {"status": "active"} or {"status": "inactive"} or {"status": "blacklisted"}
    """
    tenant = db.query(User).filter(User.user_id == user_id, User.role == "Tenant").first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    new_status = status_data.get("status")
    
    # Validate status
    valid_statuses = ["active", "inactive", "blacklisted"]
    if new_status not in valid_statuses:
        raise HTTPException(
            status_code=400, 
            detail=f"Status must be one of: {', '.join(valid_statuses)}"
        )
    
    tenant.status = new_status
    db.commit()
    db.refresh(tenant)
    
    # Log the status change
    print(f"Tenant {tenant.first_name} {tenant.last_name} status changed to: {new_status}")
    
    return tenant


@router.put("/{user_id}", response_model=TenantSchema)
def update_tenant(user_id: int, tenant_data: TenantUpdateSchema, db: Session = Depends(get_db)):
    tenant = db.query(User).filter(User.user_id == user_id, User.role == "Tenant").first()

    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    tenant.first_name = tenant_data.first_name
    tenant.last_name = tenant_data.last_name
    tenant.address = tenant_data.address
    tenant.email = tenant_data.email
    tenant.contact_number = tenant_data.contact_number,
    tenant.status = tenant_data.status

    db.commit()
    db.refresh(tenant)

    return tenant


@router.get("/unassigned", response_model=list[TenantSchema])
def get_unassigned_tenants(db: Session = Depends(get_db)):
    assigned_user_ids = db.query(Room.user_id).filter(Room.user_id != None).all()
    assigned_user_ids = [uid for (uid,) in assigned_user_ids]  # flatten
    tenants = db.query(User).filter(User.role=="Tenant", ~User.user_id.in_(assigned_user_ids)).all()
    return tenants

@router.get("/all")
def get_all_tenants(db: Session = Depends(get_db)):
    tenants = db.query(User).filter(User.role == "Tenant").all()

    return [
        {
            "user_id": t.user_id,
            "full_name": f"{t.first_name} {t.last_name}",
            "status": t.status
        }
        for t in tenants
    ]


@router.get("/tenant/{tenant_id}")
def get_room_by_tenant(tenant_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).filter(Room.user_id == tenant_id).first()

    if not room:
        raise HTTPException(status_code=404, detail="Tenant has no assigned room")

    return room