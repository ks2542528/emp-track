from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional

import models, schemas
from database import get_db

router = APIRouter()


def _compute_total(record_data):
    return (
        record_data.main_worker_shift1
        + record_data.main_worker_shift2
        + record_data.helpers_shift1
        + record_data.helpers_shift2
        + record_data.water_man
    )


def _day_name(d: date):
    return d.strftime("%A")


@router.get("/records", response_model=list[schemas.DailyRecordOut])
def get_records(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1),
    sort: str = Query("date"),
    order: str = Query("asc"),
    db: Session = Depends(get_db),
):
    query = db.query(models.DailyRecord)
    if sort not in {"date", "day", "total", "created_at"}:
        sort = "date"
    column = getattr(models.DailyRecord, sort)
    query = query.order_by(column.asc() if order == "asc" else column.desc())
    records = query.offset((page - 1) * limit).limit(limit).all()
    return records


@router.get("/records/search", response_model=list[schemas.DailyRecordOut])
def search_records(
    q: str = Query("", min_length=0),
    db: Session = Depends(get_db),
):
    q = q.strip()
    if not q:
        return []
    records = (
        db.query(models.DailyRecord)
        .filter(
            func.strftime("%Y-%m-%d", models.DailyRecord.date).contains(q)
            | models.DailyRecord.day.ilike(f"%{q}%")
            | models.DailyRecord.notes.ilike(f"%{q}%")
        )
        .order_by(models.DailyRecord.date.desc())
        .all()
    )
    return records


@router.get("/records/summary", response_model=schemas.SummaryOut)
def records_summary(db: Session = Depends(get_db)):
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)

    grand = db.query(func.coalesce(func.sum(models.DailyRecord.total), 0)).scalar() or 0
    today_total = (
        db.query(func.coalesce(func.sum(models.DailyRecord.total), 0))
        .filter(models.DailyRecord.date == today)
        .scalar()
        or 0
    )
    week_total = (
        db.query(func.coalesce(func.sum(models.DailyRecord.total), 0))
        .filter(models.DailyRecord.date >= week_start, models.DailyRecord.date <= today)
        .scalar()
        or 0
    )
    month_total = (
        db.query(func.coalesce(func.sum(models.DailyRecord.total), 0))
        .filter(models.DailyRecord.date >= month_start, models.DailyRecord.date <= today)
        .scalar()
        or 0
    )

    return schemas.SummaryOut(today=today_total, week=week_total, month=month_total, grand=grand)


@router.get("/records/{record_id}", response_model=schemas.DailyRecordOut)
def get_record(record_id: int, db: Session = Depends(get_db)):
    record = db.query(models.DailyRecord).get(record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    return record


@router.post("/records", response_model=schemas.DailyRecordOut, status_code=201)
def create_record(record_in: schemas.DailyRecordCreate, db: Session = Depends(get_db)):
    existing = db.query(models.DailyRecord).filter(models.DailyRecord.date == record_in.date).first()
    if existing:
        raise HTTPException(status_code=400, detail="A record for this date already exists")
    total = (
        record_in.main_worker_shift1
        + record_in.main_worker_shift2
        + record_in.helpers_shift1
        + record_in.helpers_shift2
        + record_in.water_man
    )
    record = models.DailyRecord(
        date=record_in.date,
        day=_day_name(record_in.date),
        main_worker_shift1=record_in.main_worker_shift1,
        main_worker_shift2=record_in.main_worker_shift2,
        helpers_shift1=record_in.helpers_shift1,
        helpers_shift2=record_in.helpers_shift2,
        water_man=record_in.water_man,
        total=total,
        notes=record_in.notes or "",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.put("/records/{record_id}", response_model=schemas.DailyRecordOut)
def update_record(record_id: int, record_in: schemas.DailyRecordUpdate, db: Session = Depends(get_db)):
    record = db.query(models.DailyRecord).get(record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    total = (
        record_in.main_worker_shift1
        + record_in.main_worker_shift2
        + record_in.helpers_shift1
        + record_in.helpers_shift2
        + record_in.water_man
    )

    for field in [
        "date",
        "main_worker_shift1",
        "main_worker_shift2",
        "helpers_shift1",
        "helpers_shift2",
        "water_man",
        "notes",
    ]:
        setattr(record, field, getattr(record_in, field))
    record.day = _day_name(record_in.date)
    record.total = total

    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/records/{record_id}", status_code=204)
def delete_record(record_id: int, db: Session = Depends(get_db)):
    record = db.query(models.DailyRecord).get(record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    db.delete(record)
    db.commit()
    return None
