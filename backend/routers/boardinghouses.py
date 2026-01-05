from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import BoardingHouse, Room  # Import Room if needed
from schemas import BoardingHouseSchema

router = APIRouter(prefix="/boardinghouses", tags=["boardinghouses"])

# Get all boarding houses - CORRECT VERSION
@router.get("/", response_model=List[BoardingHouseSchema])
def get_boarding_houses(db: Session = Depends(get_db)):
    """
    Get all boarding houses from the database
    """
    boarding_houses = db.query(BoardingHouse).all()
    return boarding_houses

# Get a single boarding house by ID
@router.get("/{bh_id}", response_model=BoardingHouseSchema)
def get_boarding_house(bh_id: int, db: Session = Depends(get_db)):
    """
    Get a specific boarding house by ID
    """
    boarding_house = db.query(BoardingHouse).filter(BoardingHouse.bh_id == bh_id).first()
    if not boarding_house:
        raise HTTPException(status_code=404, detail="Boarding house not found")
    return boarding_house

# Get rooms by boarding house ID
@router.get("/{bh_id}/rooms")
def get_rooms_by_boarding_house(bh_id: int, db: Session = Depends(get_db)):
    """
    Get all rooms for a specific boarding house
    """
    # First check if boarding house exists
    boarding_house = db.query(BoardingHouse).filter(BoardingHouse.bh_id == bh_id).first()
    if not boarding_house:
        raise HTTPException(status_code=404, detail="Boarding house not found")

    # Assuming Room model has a foreign key to boarding house
    rooms = db.query(Room).filter(Room.bh_id == bh_id).all()
    return rooms