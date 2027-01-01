"""The rent and flight calculators, run in Node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

STATIC = Path(__file__).resolve().parent.parent / "web" / "static"
pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")


def run(name, **given):
    code = f"console.log(JSON.stringify(require({json.dumps(str(STATIC / f'{name}.calc.js'))}).{name}({json.dumps(given)})))"
    return json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)


def test_rent_is_frozen_in_riyadh_only():
    base = {"unit": "in", "now": 40000, "asked": 50000, "today": "2027-01-01"}
    riyadh = run("rent", riyadh=True, **base)
    assert riyadh["raise"] == "no" and riyadh["over"] == 10000 and riyadh["fine"] == 40000
    assert run("rent", riyadh=False, **base)["raise"] == "agree"
    assert run("rent", riyadh=True, **{**base, "unit": "never"})["raise"] == "free"
    assert run("rent", riyadh=True, **{**base, "asked": 40000})["raise"] == ""
    assert run("rent", riyadh=True, **{**base, "today": "2030-10-01"})["raise"] == "ended"


def test_notice_and_reasons_to_refuse():
    base = {"unit": "in", "ends": "2027-06-30", "today": "2027-01-01"}
    assert run("rent", riyadh=True, **base)["last"] == "2027-05-01" and run("rent", riyadh=True, **base)["left"] == 120
    answers = {r: run("rent", riyadh=True, **base, reason=r)["renew"] for r in ("none", "unpaid", "unsafe", "family", "other")}
    assert answers == {"none": "no", "unpaid": "may", "unsafe": "may", "family": "home", "other": "no"}
    assert run("rent", riyadh=False, **base, reason="none")["renew"] == "notice"


@pytest.mark.parametrize("given, sdr, money", [
    ({"what": "late", "hours": 2}, 0, 0), ({"what": "late", "hours": 4}, 50, 0), ({"what": "late", "hours": 7}, 150, 0), ({"what": "late", "hours": 7, "outside": True}, 0, 0),
    ({"what": "cancelled", "price": 1000, "notice": "day"}, 0, 2500), ({"what": "cancelled", "price": 1000, "notice": "weeks"}, 0, 1750), ({"what": "cancelled", "price": 1000, "notice": "long"}, 0, 1500),
    ({"what": "cancelled", "price": 1000, "notice": "day", "outside": True}, 0, 1000), ({"what": "refused", "price": 1000}, 0, 3000), ({"what": "lower", "price": 400}, 0, 600),
    ({"what": "bagLate", "days": 1}, 148, 0), ({"what": "bagLate", "days": 3}, 268, 0), ({"what": "bagLate", "days": 20}, 1288, 0), ({"what": "bagLost"}, 1288, 0)])
def test_what_an_airline_owes(given, sdr, money):
    found = run("flight", **given)
    assert found["sdr"] == sdr and found["refund"] + found["share"] == money


def test_care_grows_with_the_wait():
    assert [len(run("flight", what="late", hours=h)["care"]) for h in (0, 1, 4, 7)] == [0, 1, 2, 3]
