from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm
from reportlab.pdfgen import canvas
from reportlab.platypus import Table, TableStyle

import models, schemas
from database import get_db

router = APIRouter()


def _fetch_attendance(db: Session, day: date):
    return db.query(models.DailyRecord).filter(models.DailyRecord.date == day).first()


def _fetch_range(db: Session, start_date: date, end_date: date):
    return (
        db.query(models.DailyRecord)
        .filter(models.DailyRecord.date >= start_date, models.DailyRecord.date <= end_date)
        .order_by(models.DailyRecord.date.asc())
        .all()
    )


@router.get("/reports/daily/{report_date}")
def daily_report(report_date: date, db: Session = Depends(get_db)):
    record = _fetch_attendance(db, report_date)
    if not record:
        return {"attendance": [], "stock": [], "low_stock": []}

    stock = db.query(models.StockItem).all()
    low_stock = [item for item in stock if item.quantity <= item.minimum_quantity]

    return {
        "attendance": [record],
        "stock": stock,
        "low_stock": low_stock,
    }


@router.get("/reports/range")
def range_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    db: Session = Depends(get_db),
):
    if start_date > end_date:
        raise HTTPException(status_code=400, detail="start_date must be before or equal end_date")

    attendance = _fetch_range(db, start_date, end_date)
    stock = db.query(models.StockItem).all()
    low_stock = [item for item in stock if item.quantity <= item.minimum_quantity]

    return {
        "attendance": attendance,
        "stock": stock,
        "low_stock": low_stock,
    }


def _build_pdf(attendance, stock, low_stock, title="Employee & Stock Report"):
    from io import BytesIO

    buffer = BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    c.setFont("Helvetica-Bold", 16)
    c.drawString(2 * cm, height - 2 * cm, "Company Name")
    c.setFont("Helvetica", 12)
    c.drawString(2 * cm, height - 2.5 * cm, "Daily Employee & Stock Report")
    c.drawString(2 * cm, height - 3 * cm, f"Generated: {datetime.utcnow().isoformat()} UTC")

    y = height - 4 * cm

    if attendance:
        c.setFont("Helvetica-Bold", 12)
        c.drawString(2 * cm, y, "Attendance")
        y -= 0.5 * cm
        data = [
            ["Date", "Day", "MW S1", "MW S2", "H S1", "H S2", "Water", "Total", "Notes"]
        ]
        for r in attendance:
            data.append([
                r.date.isoformat(),
                r.day,
                str(r.main_worker_shift1),
                str(r.main_worker_shift2),
                str(r.helpers_shift1),
                str(r.helpers_shift2),
                str(r.water_man),
                str(r.total),
                (r.notes or "")[:30],
            ])
        table = Table(data, colWidths=[2*cm,2*cm,1.5*cm,1.5*cm,1.5*cm,1.5*cm,1.5*cm,1.5*cm,5*cm])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1a3c6e")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0,0), (-1,-1), 0.5, colors.grey),
            ("ALIGN", (2,1), (-1,-1), "CENTER"),
        ]))
        _, h = table.wrap(0, 0)
        table.drawOn(c, 2*cm, y-h)
        y -= h + 1*cm

    if stock:
        c.setFont("Helvetica-Bold", 12)
        c.drawString(2 * cm, y, "Stock Snapshot")
        y -= 0.5*cm
        data = [["Item", "Cat", "Qty", "Min", "Status"]]
        for item in stock:
            status = "OK"
            if item.quantity <= item.minimum_quantity:
                status = "CRITICAL" if item.quantity <= item.minimum_quantity * 0.5 else "LOW"
            data.append([item.item_name, item.category, f"{item.quantity:.2f}", f"{item.minimum_quantity:.2f}", status])
        table = Table(data, colWidths=[4*cm,3*cm,2*cm,2*cm,3*cm])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1a3c6e")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0,0), (-1,-1), 0.5, colors.grey),
            ("ALIGN", (2,1), (-1,-1), "CENTER"),
        ]))
        _, h = table.wrap(0, 0)
        if y - h < 2*cm:
            c.showPage()
            y = height - 2*cm
        table.drawOn(c, 2*cm, y-h)
        y -= h + 1*cm

    if low_stock:
        c.setFont("Helvetica-Bold", 12)
        if y < 3*cm:
            c.showPage(); y = height - 2*cm
        c.drawString(2*cm, y, "Low Stock Alerts")
        y -= 0.5*cm
        for item in low_stock:
            c.setFont("Helvetica", 10)
            line = f"{item.item_name} ({item.category}) - {item.quantity:.2f} {item.unit}, min {item.minimum_quantity:.2f}"
            c.drawString(2*cm, y, line)
            y -= 0.4*cm
            if y < 2*cm:
                c.showPage(); y = height - 2*cm

    c.setFont("Helvetica", 8)
    c.drawString(2*cm, 1*cm, f"Page 1 - Generated {datetime.utcnow().isoformat()} UTC")
    c.save()
    buffer.seek(0)
    return buffer


@router.get("/reports/daily/{report_date}/pdf")
def daily_report_pdf(report_date: date, db: Session = Depends(get_db)):
    attendance = _fetch_attendance(db, report_date)
    record_list = [attendance] if attendance else []
    stock = db.query(models.StockItem).all()
    low_stock = [item for item in stock if item.quantity <= item.minimum_quantity]
    pdf_buffer = _build_pdf(record_list, stock, low_stock)
    return StreamingResponse(pdf_buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=report_{report_date.isoformat()}.pdf"})


@router.get("/reports/range/pdf")
def range_report_pdf(
    start_date: date = Query(...),
    end_date: date = Query(...),
    db: Session = Depends(get_db),
):
    if start_date > end_date:
        raise HTTPException(status_code=400, detail="start_date must be before or equal end_date")
    attendance = _fetch_range(db, start_date, end_date)
    stock = db.query(models.StockItem).all()
    low_stock = [item for item in stock if item.quantity <= item.minimum_quantity]
    pdf_buffer = _build_pdf(attendance, stock, low_stock)
    return StreamingResponse(pdf_buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=report_range_{start_date.isoformat()}_{end_date.isoformat()}.pdf"})
