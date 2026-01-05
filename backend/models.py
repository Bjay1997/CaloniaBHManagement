from sqlalchemy import Boolean, Column, Integer, String,Date,ForeignKey,DateTime, Text, func,DECIMAL
from datetime import datetime
from database import Base
from sqlalchemy.orm import relationship


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String(50), nullable=False)
    last_name = Column(String(50), nullable=False)
    address = Column(String(100), nullable=False)
    contact_number = Column(String(15), nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    password = Column(String(100), nullable=False)
    role = Column(String(20), nullable=False)
    status=Column(String(20),nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

class BoardingHouse(Base):
    __tablename__ = "boarding_houses"

    bh_id = Column(Integer, primary_key=True, index=True)
    bh_name = Column(String(100), nullable=False)
    location = Column(String(200), nullable=False)
    created_at = Column(Date, nullable=False)
    updated_at = Column(Date, nullable=False)

class Room(Base):
    __tablename__ = "rooms"

    room_id = Column(Integer, primary_key=True, index=True)
    bh_id = Column(Integer, ForeignKey("boarding_houses.bh_id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    room_number = Column(String(20), nullable=False)
    status = Column(String(20), nullable=False)
    created_at = Column(Date, nullable=False)
    updated_at = Column(Date, nullable=False)



class RoomHistory(Base):
    __tablename__ = "roomhistory"

    room_history_id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.room_id"), nullable=False)
    tenant_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)
    status = Column(String(20), nullable=False, default="active")
    created_at = Column(Date, nullable=False)
    updated_at = Column(Date, nullable=False)


class Payment(Base):
    __tablename__ = "payments"

    payment_id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.room_id"), nullable=False)
    electricity_bill = Column(Integer, nullable=False)
    # water_bill = Column(Integer, nullable=False)
    rent_bill = Column(Integer, nullable=False)
    status = Column(String(20), nullable=False)
    payment_date = Column(Date, nullable=True)
    due_date = Column(Date, nullable=False)
    created_at = Column(Date, nullable=False)
    updated_at = Column(Date, nullable=False)
    receipt_img = Column(String(255), nullable=True)

class Deposit(Base):
    __tablename__ = "deposits"

    deposit_id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.room_id"), nullable=False)
    tenant_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    amount = Column(DECIMAL(10, 2), nullable=False)
    paid_date = Column(Date, nullable=True)
    refund_date = Column(Date, nullable=True)
    refund_amount = Column(DECIMAL(10, 2), nullable=True)
    status = Column(String(20), default='active', nullable=False)
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)

class PaymentRequest(Base):
    __tablename__ = "payment_requests"
    
    request_id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("payments.payment_id"), nullable=False)
    tenant_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    status = Column(String(20), default="pending")  # pending / approved / rejected
    tenant_seen = Column(Boolean, default=False) 
    owner_seen = Column(Boolean, default=False) 
    created_at = Column(DateTime, default=datetime.utcnow)




class MaintenanceRequest(Base):
    __tablename__ = "maintenance_requests"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    room_id = Column(Integer, ForeignKey("rooms.room_id"), nullable=False)
    message = Column(Text, nullable=False)
    image_path = Column(String(255), nullable=True)  # optional image
    status = Column(String(50), nullable=False, default="Pending")  # Pending, In Progress, Completed
    tenant_seen = Column(Boolean, default=False) 
    owner_seen = Column(Boolean, default=False) 
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now(), nullable=False)
