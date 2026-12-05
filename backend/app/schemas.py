"""Pydantic v2 schemas for transaction input and API responses."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

RiskBand = Literal["low", "medium", "high"]

_PRODUCT_CODES = {"W", "C", "H", "R", "S"}
_CARD4 = {"visa", "mastercard", "american express", "discover"}
_CARD6 = {"debit", "credit", "charge card"}
_DEVICE_TYPES = {"desktop", "mobile"}


class TransactionInput(BaseModel):
    """One transaction, as submitted for scoring.

    Extra dataset columns are allowed (``extra="allow"``) so full
    IEEE-CIS rows can be posted without stripping fields first.
    """

    model_config = ConfigDict(extra="allow")

    TransactionAmt: float = Field(gt=0, le=1_000_000)
    ProductCD: str
    card4: str
    card6: str
    P_emaildomain: str | None = None
    R_emaildomain: str | None = None
    DeviceType: str | None = None
    hour: int | None = Field(default=None, ge=0, le=23)
    day_of_week: int | None = Field(default=None, ge=0, le=6)

    @field_validator("ProductCD", mode="before")
    @classmethod
    def _normalise_product(cls, v: Any) -> Any:
        if isinstance(v, str):
            v = v.strip().upper()
            if v not in _PRODUCT_CODES:
                raise ValueError(f"ProductCD must be one of {sorted(_PRODUCT_CODES)}")
            return v
        return v

    @field_validator("card4", mode="before")
    @classmethod
    def _normalise_card4(cls, v: Any) -> Any:
        if isinstance(v, str):
            v = v.strip().lower()
            if v not in _CARD4:
                raise ValueError(
                    "card4 must be one of visa, mastercard, american express, discover"
                )
            return v
        return v

    @field_validator("card6", mode="before")
    @classmethod
    def _normalise_card6(cls, v: Any) -> Any:
        if isinstance(v, str):
            v = v.strip().lower()
            if v not in _CARD6:
                raise ValueError("card6 must be one of debit, credit, charge card")
            return v
        return v

    @field_validator("DeviceType", mode="before")
    @classmethod
    def _normalise_device(cls, v: Any) -> Any:
        if v is None:
            return None
        if isinstance(v, str):
            v = v.strip().lower()
            if v not in _DEVICE_TYPES:
                raise ValueError("DeviceType must be one of desktop, mobile")
            return v
        return v

    @field_validator("P_emaildomain", "R_emaildomain", mode="before")
    @classmethod
    def _normalise_domain(cls, v: Any) -> Any:
        if v is None:
            return None
        if isinstance(v, str):
            return v.strip().lower() or None
        return v


class ReasonOut(BaseModel):
    feature: str
    label: str
    direction: Literal["increases", "decreases"]
    impact: float


class PredictionResponse(BaseModel):
    model_version: str
    is_mock: bool
    score: float
    risk_band: RiskBand
    top_reasons: list[ReasonOut]
    transaction: dict[str, Any]


class BatchResultRow(BaseModel):
    row_index: int
    score: float | None
    risk_band: RiskBand | None
    top_reasons: list[ReasonOut]
    transaction: dict[str, Any]
    error: str | None


class BatchSummary(BaseModel):
    total: int
    low: int
    medium: int
    high: int
    mean_score: float


class BatchResponse(BaseModel):
    model_version: str
    is_mock: bool
    summary: BatchSummary
    results: list[BatchResultRow]
