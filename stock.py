from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

import models, schemas
from database import get_db

router = APIRouter()


@router.get("/stock", response_model=list[schemas.StockItemOut])
def get_stock(db: Session = Depends(get_db)):
    return db.query(models.StockItem).order_by(models.StockItem.item_name).all()


@router.get("/stock/low-alert", response_model=list[schemas.StockItemOut])
def get_low_stock(db: Session = Depends(get_db)):
    return (
        db.query(models.StockItem)
        .filter(models.StockItem.quantity <= models.StockItem.minimum_quantity)
        .order_by(models.StockItem.quantity.asc())
        .all()
    )


@router.get("/stock/{item_id}")
def get_stock_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")
    history = (
        db.query(models.StockTransaction)
        .filter(models.StockTransaction.stock_item_id == item_id)
        .order_by(models.StockTransaction.date.desc())
        .all()
    )
    return {"item": item, "transactions": history}


@router.post("/stock", response_model=schemas.StockItemOut, status_code=201)
def create_stock_item(item_in: schemas.StockItemCreate, db: Session = Depends(get_db)):
    existing = db.query(models.StockItem).filter(models.StockItem.item_name == item_in.item_name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Item with this name already exists")
    item = models.StockItem(**item_in.dict())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/stock/{item_id}", response_model=schemas.StockItemOut)
def update_stock_item(item_id: int, item_in: schemas.StockItemUpdate, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")

    if item_in.item_name != item.item_name:
        exists = db.query(models.StockItem).filter(models.StockItem.item_name == item_in.item_name).first()
        if exists:
            raise HTTPException(status_code=400, detail="Item name used by another item")

    for field, value in item_in.dict().items():
        setattr(item, field, value)

    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/stock/{item_id}", status_code=204)
def delete_stock_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")
    db.delete(item)
    db.commit()
    return None


@router.post("/stock/{item_id}/in", response_model=schemas.StockTransactionOut)
def stock_in(item_id: int, tran: schemas.StockTransactionCreate, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")
    if tran.transaction_type != "IN":
        raise HTTPException(status_code=400, detail="transaction_type must be IN")

    item.quantity += tran.quantity
    tx = models.StockTransaction(
        stock_item_id=item_id,
        transaction_type="IN",
        quantity=tran.quantity,
        date=tran.date,
        reason=tran.reason,
        recorded_by=tran.recorded_by,
    )
    db.add(item)
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


@router.post("/stock/{item_id}/out", response_model=schemas.StockTransactionOut)
def stock_out(item_id: int, tran: schemas.StockTransactionCreate, db: Session = Depends(get_db)):
    item = db.query(models.StockItem).get(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")
    if tran.transaction_type != "OUT":
        raise HTTPException(status_code=400, detail="transaction_type must be OUT")
    if tran.quantity > item.quantity:
        raise HTTPException(status_code=400, detail="Insufficient stock")

    item.quantity -= tran.quantity
    tx = models.StockTransaction(
        stock_item_id=item_id,
        transaction_type="OUT",
        quantity=tran.quantity,
        date=tran.date,
        reason=tran.reason,
        recorded_by=tran.recorded_by,
    )
    db.add(item)
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx
