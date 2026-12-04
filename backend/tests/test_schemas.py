"""Schema tests: TransactionInput validation and normalisation."""

import pytest
from pydantic import ValidationError

from app.schemas import TransactionInput


def valid_kwargs(**overrides):
    base = {
        "TransactionAmt": 100.0,
        "ProductCD": "W",
        "card4": "visa",
        "card6": "debit",
    }
    base.update(overrides)
    return base


def test_valid_minimal():
    txn = TransactionInput(**valid_kwargs())
    assert txn.TransactionAmt == 100.0
    assert txn.ProductCD == "W"
    assert txn.P_emaildomain is None


def test_valid_full_with_extra_columns_allowed():
    txn = TransactionInput(
        **valid_kwargs(
            TransactionAmt=250.5,
            ProductCD="H",
            card4="mastercard",
            card6="credit",
            P_emaildomain="gmail.com",
            R_emaildomain="gmail.com",
            DeviceType="mobile",
            hour=2,
            day_of_week=6,
            card1=12345,  # extra dataset column, allowed
            addr1=100,
        )
    )
    assert txn.hour == 2
    assert txn.day_of_week == 6
    assert txn.model_extra["card1"] == 12345


def test_case_insensitive_normalisation():
    txn = TransactionInput(
        **valid_kwargs(
            ProductCD="h",
            card4="VISA",
            card6="CREDIT",
            DeviceType="MOBILE",
            P_emaildomain="GMail.COM",
        )
    )
    assert txn.ProductCD == "H"
    assert txn.card4 == "visa"
    assert txn.card6 == "credit"
    assert txn.DeviceType == "mobile"
    assert txn.P_emaildomain == "gmail.com"


def test_american_express_normalised():
    txn = TransactionInput(**valid_kwargs(card4="American Express"))
    assert txn.card4 == "american express"


@pytest.mark.parametrize("field", ["TransactionAmt", "ProductCD", "card4", "card6"])
def test_missing_required_field(field):
    kwargs = valid_kwargs()
    del kwargs[field]
    with pytest.raises(ValidationError):
        TransactionInput(**kwargs)


@pytest.mark.parametrize("amount", [0, -5, 1_000_001])
def test_amount_out_of_range(amount):
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(TransactionAmt=amount))


@pytest.mark.parametrize("amount", [0.01, 1_000_000])
def test_amount_boundaries_valid(amount):
    txn = TransactionInput(**valid_kwargs(TransactionAmt=amount))
    assert txn.TransactionAmt == amount


@pytest.mark.parametrize("bad", ["X", "w1", "", "HH"])
def test_invalid_productcd(bad):
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(ProductCD=bad))


@pytest.mark.parametrize("bad", ["amex", "diners", ""])
def test_invalid_card4(bad):
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(card4=bad))


@pytest.mark.parametrize("bad", ["prepaid", ""])
def test_invalid_card6(bad):
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(card6=bad))


def test_invalid_device_type():
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(DeviceType="tablet"))


@pytest.mark.parametrize("hour", [-1, 24])
def test_hour_out_of_range(hour):
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(hour=hour))


@pytest.mark.parametrize("hour", [0, 23])
def test_hour_boundaries_valid(hour):
    assert TransactionInput(**valid_kwargs(hour=hour)).hour == hour


@pytest.mark.parametrize("dow", [-1, 7])
def test_day_of_week_out_of_range(dow):
    with pytest.raises(ValidationError):
        TransactionInput(**valid_kwargs(day_of_week=dow))
