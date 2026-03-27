from datetime import datetime, date
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

import models
from database import engine, Base, get_db
from routes import records, stock, reports

app = FastAPI(title="Employee Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(records.router, prefix="/api")
app.include_router(stock.router, prefix="/api")
app.include_router(reports.router, prefix="/api")

app.mount("/", StaticFiles(directory="static", html=True), name="static")


@app.on_event("startup")
def startup_event():
    Base.metadata.create_all(bind=engine)
    db = next(get_db())
    _seed_data(db)


@app.get("/health")
def health():
    return {"status": "ok"}


def _seed_data(db: Session):
    from sqlalchemy.exc import IntegrityError
    from models import DailyRecord, StockItem

    # avoid dupes
    if db.query(DailyRecord).count() > 0 or db.query(StockItem).count() > 0:
        return

    sample_days = [
        (date.today(), "Monday"),
        (date.today(), "Tuesday"),
        (date.today(), "Wednesday"),
        (date.today(), "Thursday"),
        (date.today(), "Friday"),
        (date.today(), "Saturday"),
        (date.today(), "Sunday"),
    ]

    for idx, (d, day) in enumerate(sample_days[:10]):
        rec = DailyRecord(
            date=d,
            day=day,
            main_worker_shift1=5 + idx,
            main_worker_shift2=3 + idx,
            helpers_shift1=4 + idx,
            helpers_shift2=2 + idx,
            water_man=1,
            total=5 + idx + 3 + idx + 4 + idx + 2 + idx + 1,
            notes="Seed data",
        )
        db.add(rec)

    stock_samples = [
        ("Hammer", "Tools", "pcs", 50, 10),
        ("Cement", "Materials", "kg", 200, 50),
        ("Safety Helmet", "Safety", "pcs", 30, 5),
        ("Paint", "Materials", "liters", 100, 20),
        ("Wrench", "Tools", "pcs", 15, 5),
    ]
    for item_name, category, unit, qty, min_qty in stock_samples:
        stock_item = StockItem(
            item_name=item_name,
            category=category,
            unit=unit,
            quantity=qty,
            minimum_quantity=min_qty,
            notes="Seed stock",
        )
        db.add(stock_item)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
