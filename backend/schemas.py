# schemas.py
from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel,field_validator
from decimal import Decimal


class LoginSchema(BaseModel):
    email: str
    password: str


class UserCreate(BaseModel):
    first_name: str
    last_name: str
    address: str
    contact_number: str
    email: str
    password: str
    role: str
    status:str

class TenantSchema(BaseModel):
    user_id: int
    first_name: str
    last_name: str
    address: str
    contact_number: str
    email: str
    role: str
    status: str

class TenantUpdateSchema(BaseModel):
    first_name: str
    last_name: str
    address: str
    email: str
    contact_number: str
    status: str

class BoardingHouseBase(BaseModel):
    bh_name: str
    location: str

class BoardingHouseSchema(BoardingHouseBase):
    bh_id: int
    created_at: Optional[date] = None
    updated_at: Optional[date] = None

    class Config:
        from_attributes = True
class RoomSchema(BaseModel):
    room_id: int
    bh_id: int
    user_id: int | None
    room_number: str
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class RoomCreate(BaseModel):
    bh_id: int
    user_id: int | None = None
    room_number: str
    status: str="Available"

class RoomUpdateSchema(BaseModel):
    room_number: Optional[str]
    user_id: Optional[int] = None # tenant ID or None





# Pydantic schema for reading payments
class PaymentRead(BaseModel):
    payment_id: int
    room_id: int
    electricity_bill: int
    # water_bill: int
    rent_bill: int
    status: str
    payment_date: Optional[date] = None
    due_date: date
    created_at: date
    updated_at: date

    class Config:
        from_attributes = True

class PaymentWithTenant(BaseModel):
    payment_id: int
    room_id: int
    room_number: str
    electricity_bill: float
    rent_bill: float
    status: str
    payment_date: date | None
    due_date: date

    first_name: str
    last_name: str


# Pydantic schema for creating payments
class PaymentCreate(BaseModel):
    room_id: int
    electricity_bill: int
    # water_bill: int
    rent_bill: int
    status: str
    payment_date: Optional[date] = None
    due_date: date

class PaymentUpdate(BaseModel):
    status: Optional[str] = None
    payment_date: Optional[datetime] = None



class PaymentRequestCreate(BaseModel):
    tenant_id: int


class MaintenanceRequestRead(BaseModel):
    id: int
    tenant_id: int
    room_id: int
    message: str
    image_path: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class PasswordUpdateRequest(BaseModel):
    new_password: str
    confirm_password: str


# Pydantic Models
class DepositBase(BaseModel):
    room_id: int
    tenant_id: int
    amount: Decimal
    paid_date: Optional[date] = None
    status: str = "active"


    @field_validator('amount')
    def amount_must_be_positive(cls, v):
        if v <= 0:
            raise ValueError('Deposit amount must be positive')
        return v

    @field_validator('status')
    def status_must_be_valid(cls, v):
        valid_statuses = ['active', 'refunded', 'forfeited', 'pending']
        if v not in valid_statuses:
            raise ValueError(
                f'Status must be one of: {", ".join(valid_statuses)}'
            )
        return v

class DepositCreate(DepositBase):
    pass

class DepositUpdate(BaseModel):
    amount: Optional[Decimal] = None
    paid_date: Optional[date] = None
    status: Optional[str] = None
    refund_date: Optional[date] = None
    refund_amount: Optional[Decimal] = None


class DepositRead(BaseModel):
    deposit_id: int
    room_id: int
    tenant_id: int
    amount: Decimal
    paid_date: date
    refund_date: Optional[date] = None
    refund_amount: Optional[Decimal] = None
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DepositRefund(BaseModel):
    refund_date: date
    refund_amount: Decimal

class RoomHistorySchema(BaseModel):
    room_history_id: int
    room_id: int
    tenant_id: int
    start_date: date
    end_date: Optional[date] = None
    status: str
    created_at: date
    updated_at: date
    
    class Config:
        from_attributes = True

class RoomHistoryWithTenantSchema(BaseModel):
    room_history_id: int
    room_id: int
    tenant_id: int
    start_date: date
    end_date: Optional[date] = None
    status: str
    created_at: date
    updated_at: date
    tenant_name: str
    tenant_first_name: Optional[str] = None
    tenant_last_name: Optional[str] = None

    class Config:
        from_attributes = True

class AdvancePaymentResponse(BaseModel):
    payment_id: int
    tenant_name: str
    room_number: str
    due_date: date
    amount: int
    receipt_img: str | None
    payment_date: date
    is_advance: bool = True

    class Config:
        from_attributes = True