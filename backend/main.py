from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from database import Base,engine
from fastapi.middleware.cors import CORSMiddleware
from routers import auth,tenants,rooms,boardinghouses,payments,maintenance,notifications,reports,deposits,roomhistory


Base.metadata.create_all(bind=engine)
print("Database and tables created successfully.")

app=FastAPI()


origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(auth.router)
app.include_router(tenants.router)
app.include_router(rooms.router)
app.include_router(boardinghouses.router)
app.include_router(payments.router)
app.include_router(maintenance.router)
app.include_router(notifications.router)
app.include_router(reports.router)
app.include_router(deposits.router)
app.include_router(roomhistory.router)