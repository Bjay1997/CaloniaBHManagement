# reports.py - UPDATED for MySQL
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_, case, text, extract
from datetime import datetime, date, timedelta
from typing import Optional, List
from database import get_db
from models import User, BoardingHouse, Room, Payment, PaymentRequest, MaintenanceRequest
import pandas as pd
from io import BytesIO
from fastapi.responses import StreamingResponse
import re

router = APIRouter(prefix="/api/reports", tags=["reports"])

# Helper function to parse MM-DD-YYYY dates
def parse_mm_dd_yyyy(date_str: str) -> date:
    """Parse date from MM-DD-YYYY format"""
    try:
        return datetime.strptime(date_str, "%m-%d-%Y").date()
    except ValueError:
        raise ValueError(f"Invalid date format. Expected MM-DD-YYYY, got {date_str}")

# Custom Query parameter for MM-DD-YYYY dates
def DateQuery(
        default: Optional[str] = None,
        description: str = "Date in MM-DD-YYYY format"
):
    def parse_date_param(value: Optional[str] = None) -> Optional[date]:
        if value is None:
            return None

        try:
            return parse_mm_dd_yyyy(value)
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid date format. Expected MM-DD-YYYY, got {value}"
            )

    return Query(default, description=description)

# Helper function to calculate date ranges
def get_default_dates():
    today = date.today()
    first_day = date(today.year, today.month, 1)
    return first_day, today

# MySQL date truncation function
def mysql_date_trunc(unit, column):
    """MySQL equivalent of date_trunc"""
    if unit == 'month':
        return func.DATE_FORMAT(column, '%Y-%m-01')
    elif unit == 'year':
        return func.DATE_FORMAT(column, '%Y-01-01')
    elif unit == 'day':
        return func.DATE(column)
    else:
        return column

@router.get("/revenue-summary")
async def get_revenue_summary(
        start_date: Optional[str] = DateQuery(None, "Start date (MM-DD-YYYY)"),
        end_date: Optional[str] = DateQuery(None, "End date (MM-DD-YYYY)"),
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get revenue summary with filters"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else None
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else None

        # Set default dates if not provided
        if not start_date_obj or not end_date_obj:
            start_date_obj, end_date_obj = get_default_dates()

        # Build the base query
        query = db.query(
            func.sum(Payment.rent_bill).label("total_rent"),
            func.sum(Payment.electricity_bill).label("total_electricity"),
            # func.sum(Payment.water_bill).label("total_water"),
            func.sum(Payment.rent_bill + Payment.electricity_bill ).label("total_revenue"),
            func.count(Payment.payment_id).label("total_payments")
        ).filter(
            Payment.due_date.between(start_date_obj, end_date_obj),
            Payment.status == "paid"
        )

        # Filter by boarding house if specified
        if bh_id:
            query = query.join(Room, Room.room_id == Payment.room_id) \
                .filter(Room.bh_id == bh_id)

        result = query.first()

        # Handle None results
        return {
            "total_rent": result.total_rent or 0,
            "total_electricity": result.total_electricity or 0,
            # "total_water": result.total_water or 0,
            "total_revenue": result.total_revenue or 0,
            "total_payments": result.total_payments or 0
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching revenue summary: {str(e)}")

@router.get("/utility-consumption")
async def get_utility_consumption(
        start_date: Optional[str] = DateQuery(None, "Start date (MM-DD-YYYY)"),
        end_date: Optional[str] = DateQuery(None, "End date (MM-DD-YYYY)"),
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get utility consumption trends - UPDATED FOR MySQL"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else None
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else None

        # Set default dates if not provided
        if not start_date_obj or not end_date_obj:
            start_date_obj, end_date_obj = get_default_dates()
            # Default to last 6 months
            start_date_obj = date.today() - timedelta(days=180)

        # For MySQL, use DATE_FORMAT instead of date_trunc
        query = db.query(
            func.DATE_FORMAT(Payment.due_date, '%Y-%m-01').label("month"),
            func.sum(Payment.electricity_bill).label("electricity"),
            # func.sum(Payment.water_bill).label("water"),
            func.count(Payment.payment_id).label("payment_count")
        ).filter(
            Payment.due_date.between(start_date_obj, end_date_obj),
            Payment.status == "paid"
        )

        if bh_id:
            query = query.join(Room, Room.room_id == Payment.room_id) \
                .filter(Room.bh_id == bh_id)

        # Group by month using DATE_FORMAT
        query = query.group_by(func.DATE_FORMAT(Payment.due_date, '%Y-%m-01')) \
            .order_by(func.DATE_FORMAT(Payment.due_date, '%Y-%m-01'))

        results = query.all()

        return [
            {
                "month": result.month.strftime("%Y-%m") if hasattr(result.month, 'strftime') else result.month,
                "electricity": result.electricity or 0,
                # "water": result.water or 0,
                "payment_count": result.payment_count or 0
            }
            for result in results
        ]

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching utility consumption: {str(e)}")

@router.get("/rent-collection")
async def get_rent_collection_report(
        status: Optional[str] = Query(None),
        start_date: Optional[str] = DateQuery(None, "Start date (MM-DD-YYYY)"),
        end_date: Optional[str] = DateQuery(None, "End date (MM-DD-YYYY)"),
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get rent collection report with filters"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else None
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else None

        # Set default dates if not provided
        if not start_date_obj or not end_date_obj:
            start_date_obj, end_date_obj = get_default_dates()

        # Start building query
        query = db.query(
            Payment,
            Room.room_number,
            User.first_name,
            User.last_name,
            BoardingHouse.bh_name
        ).join(Room, Room.room_id == Payment.room_id) \
            .join(User, User.user_id == Room.user_id) \
            .join(BoardingHouse, BoardingHouse.bh_id == Room.bh_id) \
            .filter(Payment.due_date.between(start_date_obj, end_date_obj))

        # Apply additional filters
        if status:
            query = query.filter(Payment.status == status)
        if bh_id:
            query = query.filter(Room.bh_id == bh_id)

        results = query.order_by(Payment.due_date.desc()).all()

        return [
            {
                "payment_id": payment.payment_id,
                "room_number": room_number,
                "tenant_name": f"{first_name} {last_name}" if first_name and last_name else "Unknown",
                "boarding_house": bh_name,
                "rent_bill": payment.rent_bill or 0,
                "electricity_bill": payment.electricity_bill or 0,
                # "water_bill": payment.water_bill or 0,
                "total_amount": (payment.rent_bill or 0) + (payment.electricity_bill or 0),
                "status": payment.status or "unknown",
                "due_date": payment.due_date,
                "payment_date": payment.payment_date,
                "created_at": payment.created_at
            }
            for payment, room_number, first_name, last_name, bh_name in results
        ]

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching rent collection: {str(e)}")

@router.get("/profit-loss")
async def get_profit_loss_statement(
        start_date: Optional[str] = DateQuery(
            default=date.today().replace(day=1).strftime("%m-%d-%Y"),
            description="Start date (MM-DD-YYYY)"
        ),
        end_date: Optional[str] = DateQuery(
            default=date.today().strftime("%m-%d-%Y"),
            description="End date (MM-DD-YYYY)"
        ),
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get profit and loss statement"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else date.today().replace(day=1)
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else date.today()

        # Calculate Revenue
        revenue_query = db.query(
            func.sum(Payment.rent_bill).label("total_rent"),
            func.sum(Payment.electricity_bill).label("total_electricity"),
            # func.sum(Payment.water_bill).label("total_water")
        ).filter(
            Payment.status == "paid",
            Payment.payment_date.between(start_date_obj, end_date_obj)
        )

        if bh_id:
            revenue_query = revenue_query.join(Room, Room.room_id == Payment.room_id) \
                .filter(Room.bh_id == bh_id)

        revenue_result = revenue_query.first()

        # Convert Decimal to float for calculations
        total_rent = float(revenue_result.total_rent or 0)  # Convert to float
        total_electricity = float(revenue_result.total_electricity or 0)  # Convert to float
        # total_water = float(revenue_result.total_water or 0) if revenue_result.total_water else 0
        total_revenue = total_rent + total_electricity

        # Calculate Expenses (simplified - you should add an expenses table)
        # For now, we'll estimate expenses
        maintenance_expense_query = db.query(
            func.count(MaintenanceRequest.id).label("maintenance_count")
        ).filter(
            MaintenanceRequest.created_at.between(start_date_obj, end_date_obj)
        )

        maintenance_result = maintenance_expense_query.first()
        maintenance_count = maintenance_result.maintenance_count or 0

        # Estimate expenses (you should replace this with actual expenses data)
        # Assuming maintenance costs 500 per request
        maintenance_cost = maintenance_count * 500

        # Assuming utilities cost 30% of utility revenue
        # FIX: Convert to float or use Decimal for multiplication
        utilities_cost = total_electricity * 0.3  # Now this works because total_electricity is float

        # Other fixed costs (estimate)
        other_costs = total_revenue * 0.2

        total_expenses = maintenance_cost + utilities_cost + other_costs

        # Calculate profit/loss
        net_profit_loss = total_revenue - total_expenses
        profit_margin = (net_profit_loss / total_revenue * 100) if total_revenue > 0 else 0

        return {
            "period": f"{start_date_obj.strftime('%m-%d-%Y')} to {end_date_obj.strftime('%m-%d-%Y')}",
            "revenue": {
                "rent": round(total_rent, 2),
                "utilities": round(total_electricity, 2),
                "total": round(total_revenue, 2)
            },
            "expenses": {
                "maintenance": round(maintenance_cost, 2),
                "utilities": round(utilities_cost, 2),
                "other": round(other_costs, 2),
                "total": round(total_expenses, 2)
            },
            "net_profit_loss": round(net_profit_loss, 2),
            "profit_margin": round(profit_margin, 2)
        }

    except Exception as e:
        print(f"Profit-Loss Error: {str(e)}")  # Add logging
        raise HTTPException(status_code=500, detail=f"Error fetching profit loss: {str(e)}")

@router.get("/occupancy-rate")
async def get_occupancy_rate(
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get current occupancy rate"""
    try:
        query = db.query(
            func.count(Room.room_id).label("total_rooms"),
            func.sum(case((Room.status == "occupied", 1), else_=0)).label("occupied_rooms")
        )

        if bh_id:
            query = query.filter(Room.bh_id == bh_id)

        result = query.first()

        total_rooms = result.total_rooms or 0
        occupied_rooms = result.occupied_rooms or 0
        vacant_rooms = total_rooms - occupied_rooms
        occupancy_rate = (occupied_rooms / total_rooms * 100) if total_rooms > 0 else 0

        return {
            "total_rooms": total_rooms,
            "occupied_rooms": occupied_rooms,
            "vacant_rooms": vacant_rooms,
            "occupancy_rate": round(occupancy_rate, 2)
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching occupancy rate: {str(e)}")

@router.get("/vacancy-report")
async def get_vacancy_report(
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get detailed vacancy report"""
    try:
        query = db.query(
            Room.room_id,
            Room.room_number,
            Room.status,
            Room.created_at,
            BoardingHouse.bh_name,
            BoardingHouse.location,
            User.first_name,
            User.last_name
        ).join(BoardingHouse, BoardingHouse.bh_id == Room.bh_id) \
            .outerjoin(User, User.user_id == Room.user_id) \
            .filter(Room.status == "available")

        if bh_id:
            query = query.filter(Room.bh_id == bh_id)

        results = query.order_by(Room.room_number).all()

        return [
            {
                "room_id": room_id,
                "room_number": room_number,
                "boarding_house": bh_name,
                "location": location,
                "current_tenant": f"{first_name} {last_name}" if first_name and last_name else "Vacant",
                "status": status,
                "vacant_since": created_at.strftime("%m-%d-%Y") if created_at else "N/A"
            }
            for room_id, room_number, status, created_at, bh_name, location, first_name, last_name in results
        ]

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching vacancy report: {str(e)}")

@router.get("/payment-status-summary")
async def get_payment_status_summary(
        start_date: Optional[str] = DateQuery(None, "Start date (MM-DD-YYYY)"),
        end_date: Optional[str] = DateQuery(None, "End date (MM-DD-YYYY)"),
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get payment status summary"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else None
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else None

        if not start_date_obj or not end_date_obj:
            start_date_obj, end_date_obj = get_default_dates()

        query = db.query(
            Payment.status,
            func.count(Payment.payment_id).label("count"),
            func.sum(Payment.rent_bill + Payment.electricity_bill ).label("total_amount")
        ).filter(Payment.due_date.between(start_date_obj, end_date_obj))

        if bh_id:
            query = query.join(Room, Room.room_id == Payment.room_id) \
                .filter(Room.bh_id == bh_id)

        query = query.group_by(Payment.status)

        results = query.all()

        return [
            {
                "status": status,
                "count": count or 0,
                "total_amount": total_amount or 0
            }
            for status, count, total_amount in results
        ]

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching payment status summary: {str(e)}")

@router.get("/export/excel")
async def export_to_excel(
        report_type: str = Query(...),
        start_date: Optional[str] = DateQuery(None, "Start date (MM-DD-YYYY)"),
        end_date: Optional[str] = DateQuery(None, "End date (MM-DD-YYYY)"),
        bh_id: Optional[int] = Query(None),
        status: Optional[str] = Query(None),
        db: Session = Depends(get_db)
):
    """Export reports to Excel"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else None
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else None

        # Set default dates if not provided
        if not start_date_obj or not end_date_obj:
            start_date_obj, end_date_obj = get_default_dates()

        if report_type == "rent_collection":
            # Build query for rent collection
            query = db.query(
                Payment.payment_id,
                Room.room_number,
                User.first_name,
                User.last_name,
                BoardingHouse.bh_name,
                Payment.rent_bill,
                Payment.electricity_bill,
                # Payment.water_bill,
                (Payment.rent_bill + Payment.electricity_bill ).label("total_amount"),
                Payment.status,
                Payment.due_date,
                Payment.payment_date
            ).join(Room, Room.room_id == Payment.room_id) \
                .join(User, User.user_id == Room.user_id) \
                .join(BoardingHouse, BoardingHouse.bh_id == Room.bh_id) \
                .filter(Payment.due_date.between(start_date_obj, end_date_obj))

            if status:
                query = query.filter(Payment.status == status)
            if bh_id:
                query = query.filter(Room.bh_id == bh_id)

            results = query.all()

            # Convert to DataFrame
            data = [
                {
                    "Payment ID": payment_id,
                    "Room Number": room_number,
                    "Tenant Name": f"{first_name} {last_name}",
                    "Boarding House": bh_name,
                    "Rent": rent_bill,
                    "Electricity": electricity_bill,
                    # "Water": water_bill,
                    "Total Amount": total_amount,
                    "Status": status,
                    "Due Date": due_date.strftime("%m-%d-%Y") if due_date else "",
                    "Payment Date": payment_date.strftime("%m-%d-%Y") if payment_date else ""
                }
                for payment_id, room_number, first_name, last_name, bh_name, rent_bill,
                electricity_bill, total_amount, status, due_date, payment_date in results
            ]

            df = pd.DataFrame(data)
            filename = f"rent_collection_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

        elif report_type == "revenue_summary":
            # Get revenue summary data
            revenue_data = await get_revenue_summary(
                start_date=start_date_obj.strftime("%m-%d-%Y") if start_date_obj else None,
                end_date=end_date_obj.strftime("%m-%d-%Y") if end_date_obj else None,
                bh_id=bh_id,
                db=db
            )
            data = [revenue_data]
            df = pd.DataFrame(data)
            filename = f"revenue_summary_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

        elif report_type == "profit_loss":
            # Get profit loss data
            profit_loss_data = await get_profit_loss_statement(
                start_date=start_date_obj.strftime("%m-%d-%Y") if start_date_obj else None,
                end_date=end_date_obj.strftime("%m-%d-%Y") if end_date_obj else None,
                bh_id=bh_id,
                db=db
            )
            # Flatten the nested structure for Excel
            flat_data = {
                "Period": profit_loss_data["period"],
                "Rent Revenue": profit_loss_data["revenue"]["rent"],
                "Utilities Revenue": profit_loss_data["revenue"]["utilities"],
                "Total Revenue": profit_loss_data["revenue"]["total"],
                "Maintenance Expenses": profit_loss_data["expenses"]["maintenance"],
                "Utilities Expenses": profit_loss_data["expenses"]["utilities"],
                "Other Expenses": profit_loss_data["expenses"]["other"],
                "Total Expenses": profit_loss_data["expenses"]["total"],
                "Net Profit/Loss": profit_loss_data["net_profit_loss"],
                "Profit Margin %": profit_loss_data["profit_margin"]
            }
            df = pd.DataFrame([flat_data])
            filename = f"profit_loss_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

        elif report_type == "occupancy_report":
            # Get occupancy and vacancy data
            occupancy_data = await get_occupancy_rate(bh_id, db)
            vacancy_data = await get_vacancy_report(bh_id, db)

            # Create two sheets
            with BytesIO() as output:
                with pd.ExcelWriter(output, engine='openpyxl') as writer:
                    # Sheet 1: Occupancy Summary
                    occupancy_df = pd.DataFrame([occupancy_data])
                    occupancy_df.to_excel(writer, sheet_name='Occupancy Summary', index=False)

                    # Sheet 2: Vacancy Details
                    vacancy_df = pd.DataFrame(vacancy_data)
                    vacancy_df.to_excel(writer, sheet_name='Vacancy Details', index=False)

                output.seek(0)
                filename = f"occupancy_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"

                return StreamingResponse(
                    output,
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f"attachment; filename={filename}"}
                )

        else:
            raise HTTPException(status_code=400, detail="Invalid report type")

        # Create Excel file in memory for single sheet reports
        output = BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Report')

        output.seek(0)

        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error exporting to Excel: {str(e)}")

# Additional utility endpoints
@router.get("/boarding-houses")
async def get_boarding_houses(db: Session = Depends(get_db)):
    """Get list of boarding houses for filters"""
    try:
        houses = db.query(BoardingHouse.bh_id, BoardingHouse.bh_name).all()
        return [{"id": bh_id, "name": bh_name} for bh_id, bh_name in houses]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching boarding houses: {str(e)}")

@router.get("/maintenance-summary")
async def get_maintenance_summary(
        start_date: Optional[str] = DateQuery(None, "Start date (MM-DD-YYYY)"),
        end_date: Optional[str] = DateQuery(None, "End date (MM-DD-YYYY)"),
        bh_id: Optional[int] = Query(None),
        db: Session = Depends(get_db)
):
    """Get maintenance request summary"""
    try:
        # Parse dates
        start_date_obj = parse_mm_dd_yyyy(start_date) if start_date else None
        end_date_obj = parse_mm_dd_yyyy(end_date) if end_date else None

        if not start_date_obj or not end_date_obj:
            start_date_obj, end_date_obj = get_default_dates()

        query = db.query(
            MaintenanceRequest.status,
            func.count(MaintenanceRequest.id).label("count")
        ).filter(MaintenanceRequest.created_at.between(start_date_obj, end_date_obj))

        if bh_id:
            query = query.join(Room, Room.room_id == MaintenanceRequest.room_id) \
                .filter(Room.bh_id == bh_id)

        query = query.group_by(MaintenanceRequest.status)

        results = query.all()

        return [
            {
                "status": status,
                "count": count or 0
            }
            for status, count in results
        ]

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching maintenance summary: {str(e)}")

# Add a test endpoint
@router.get("/test")
async def test_endpoint():
    """Test endpoint to verify API is working"""
    return {
        "message": "Reports API is working",
        "status": "ok",
        "date_format": "MM-DD-YYYY",
        "current_date": date.today().strftime("%m-%d-%Y"),
        "database": "MySQL"
    }