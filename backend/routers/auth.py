from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer
from sqlalchemy.orm import Session
from database import get_db
from models import User
from jose import jwt, JWTError
from passlib.context import CryptContext
from datetime import datetime, timedelta
from schemas import UserCreate,LoginSchema,PasswordUpdateRequest

SECRET_KEY = "your-super-secret-key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/token")

router = APIRouter(prefix="/auth", tags=["auth"])



# Utility functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def hash_password(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# ---------------------
# User Registration
# ---------------------
@router.post("/register")
def register(user: UserCreate, db: Session = Depends(get_db)):
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email is already used. Please use a different email."
        )

    hashed_pwd = hash_password(user.password)

    new_user = User(
        first_name=user.first_name,
        last_name=user.last_name,
        address=user.address,
        contact_number=user.contact_number,
        email=user.email,
        password=hashed_pwd,
        role=user.role,
        status=user.status
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {"message": "User created successfully", "user_id": new_user.user_id}

# ---------------------
# Login route
# ---------------------
@router.post("/login")
def login(request: LoginSchema, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == request.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not verify_password(request.password, user.password):
        raise HTTPException(status_code=401, detail="Incorrect password")
    
    # Check if tenant is inactive
    if user.status != "active": 
        raise HTTPException(status_code=403, detail="Account inactive. Please contact your owner.")

    token_data = {"user_id": user.user_id, "email": user.email, "role": user.role}
    access_token = create_access_token(
        token_data,
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    
    return {"access_token": access_token, "token_type": "bearer", "user": token_data}



@router.get("/me")
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("user_id")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        user = db.query(User).filter(User.user_id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        return {
            "user_id": user.user_id,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "address":user.address,
            "email": user.email,
            "contact_number": user.contact_number,
            "password": user.password,
            "role": user.role,
            "status": user.status,
        }

    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


@router.patch('/update-password')
async def update_password(
        password_data: PasswordUpdateRequest,
        current_user=Depends(get_current_user),
        db: Session = Depends(get_db)
):
    try:
        # Validate required fields
        if not password_data.new_password or not password_data.confirm_password:
            raise HTTPException(
                status_code=400,
                detail="Both new password and confirmation are required"
            )

        # Check match
        if password_data.new_password != password_data.confirm_password:
            raise HTTPException(
                status_code=400,
                detail="Passwords do not match"
            )

        # Check length
        if len(password_data.new_password) < 6:
            raise HTTPException(
                status_code=400,
                detail="Password must be at least 6 characters long"
            )

        # Fetch the real SQLAlchemy model
        db_user = db.query(User).filter(User.user_id == current_user["user_id"]).first()

        if not db_user:
            raise HTTPException(status_code=404, detail="User not found")

        # Hash new password
        db_user.password = pwd_context.hash(password_data.new_password)

        db.commit()
        db.refresh(db_user)

        return {
            "message": "Password updated successfully",
            "user_id": db_user.user_id,
            "email": db_user.email
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error updating password: {e}"
        )

