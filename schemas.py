from typing import Optional, List
from datetime import date, datetime
from pydantic import BaseModel, Field, validator


class DailyRecordBase(BaseModel):
    date: date
    main_worker_shift1: int = Field(0, ge=0)
    main_worker_shift2: int = Field(0, ge=0)
    helpers_shift1: int = Field(0, ge=0)
    helpers_shift2: int = Field(0, ge=0)
    water_man: int = Field(0, ge=0)
    notes: Optional[str] = ""

    @validator("date")
    def date_must_be_valid(cls, v):
        if v is None:
            raise ValueError("date is required")
        return v


class DailyRecordCreate(DailyRecordBase):
    pass


class DailyRecordUpdate(DailyRecordBase):
    pass


class DailyRecordOut(DailyRecordBase):
    id: int
    day: str
    total: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class StockItemBase(BaseModel):
    item_name: str
    category: str
    unit: str
    quantity: float = Field(0.0, ge=0)
    minimum_quantity: float = Field(0.0, ge=0)
    notes: Optional[str] = ""


class StockItemCreate(StockItemBase):
    pass


class StockItemUpdate(StockItemBase):
    pass


class StockItemOut(StockItemBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class StockTransactionBase(BaseModel):
    transaction_type: str
    quantity: float = Field(..., gt=0)
    date: date
    reason: Optional[str] = ""
    recorded_by: str

    @validator("transaction_type")
    def validate_type(cls, v):
        if v not in ("IN", "OUT"):
            raise ValueError("transaction_type must be 'IN' or 'OUT'")
        return v


class StockTransactionCreate(StockTransactionBase):
    pass


class StockTransactionOut(StockTransactionBase):
    id: int
    stock_item_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class SummaryOut(BaseModel):
    today: int
    week: int
    month: int
    grand: int
