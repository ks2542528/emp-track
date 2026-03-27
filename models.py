from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Text, func
from sqlalchemy.orm import relationship
from database import Base


class DailyRecord(Base):
    __tablename__ = "daily_records"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, unique=True, nullable=False, index=True)
    day = Column(String, nullable=False)
    main_worker_shift1 = Column(Integer, default=0, nullable=False)
    main_worker_shift2 = Column(Integer, default=0, nullable=False)
    helpers_shift1 = Column(Integer, default=0, nullable=False)
    helpers_shift2 = Column(Integer, default=0, nullable=False)
    water_man = Column(Integer, default=0, nullable=False)
    total = Column(Integer, default=0, nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class StockItem(Base):
    __tablename__ = "stock_items"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String, unique=True, nullable=False, index=True)
    category = Column(String, nullable=False)
    unit = Column(String, nullable=False)
    quantity = Column(Float, default=0.0, nullable=False)
    minimum_quantity = Column(Float, default=0.0, nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    transactions = relationship("StockTransaction", back_populates="stock_item", cascade="all, delete")


class StockTransaction(Base):
    __tablename__ = "stock_transactions"

    id = Column(Integer, primary_key=True, index=True)
    stock_item_id = Column(Integer, ForeignKey("stock_items.id", ondelete="CASCADE"), nullable=False)
    transaction_type = Column(String, nullable=False)
    quantity = Column(Float, nullable=False)
    date = Column(Date, nullable=False)
    reason = Column(Text, default="")
    recorded_by = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    stock_item = relationship("StockItem", back_populates="transactions")
