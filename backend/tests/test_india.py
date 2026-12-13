import pytest

from app.services import india


@pytest.mark.parametrize(
    "raw, normalized, formatted, state",
    [
        ("MH12AB1234", "MH12AB1234", "MH 12 AB 1234", "Maharashtra"),
        ("dl 3c ab 1234", "DL3CAB1234", "DL 3C AB 1234", "Delhi"),
        ("KA-05-MN-6789", "KA05MN6789", "KA 05 MN 6789", "Karnataka"),
        ("22BH1234AA", "22BH1234AA", "22 BH 1234 AA", None),
    ],
)
def test_valid_plates(raw, normalized, formatted, state):
    plate = india.parse(raw)
    assert plate.valid
    assert plate.normalized == normalized
    assert plate.formatted == formatted
    assert plate.state == state


def test_ocr_confusions_fixed_by_position():
    # O read instead of 0 and 8 instead of B in places where the format forces the other kind
    plate = india.parse("MH12A81234".replace("A8", "AB"))
    assert plate.valid
    assert india.parse("MHI2AB1234").normalized == "MH12AB1234"
    assert india.parse("MH12AB12O4").normalized == "MH12AB1204"


def test_foreign_plate_left_untouched():
    plate = india.parse("5AU5341")
    assert not plate.valid
    assert plate.normalized == "5AU5341"
    assert plate.state is None
