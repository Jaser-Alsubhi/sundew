"""The calculator runs in the browser, so these tests run it with Node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

FILE = Path(__file__).resolve().parent.parent / "web" / "static" / "reward.calc.js"
pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")


def work(**given):
    given = {"wage": 6000, "how": "employer", **given}
    code = f"const c=require({json.dumps(str(FILE))});const g={json.dumps(given)};g.from=new Date(g.from+'T00:00');g.to=new Date(g.to+'T00:00');console.log(JSON.stringify(c.endOfService(g)))"
    return json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)


@pytest.mark.parametrize("start, end, how, reward", [
    ("2020-01-01", "2024-12-31", "employer", 15000),     # five years: five half months
    ("2016-01-01", "2024-12-31", "employer", 39000),     # nine years: 15000, then four full months
    ("2020-01-01", "2024-12-31", "resigned", 5000),      # five years is still a third
    ("2017-01-01", "2024-12-31", "resigned", 22000),     # eight years: two thirds of 33000
    ("2015-01-01", "2024-12-31", "resigned", 45000),     # ten years: all of it
    ("2024-01-01", "2024-12-31", "resigned", 0), ("2016-01-01", "2024-12-31", "misconduct", 0),
    ("2024-01-01", "2024-12-31", "wife", 3000), ("2023-01-01", "2024-07-01", "expired", 4500)])
def test_the_reward(start, end, how, reward):
    assert work(**{"from": start, "to": end, "how": how})["reward"] == pytest.approx(reward, abs=12)


def test_leave_harm_and_the_date_of_payment():
    result = work(**{"from": "2023-01-01", "to": "2024-12-31", "leave": 15, "unfair": True})
    assert result["holiday"] == 3000 and result["harm"] == 12000 and result["payWithin"] == 7  # two months at least
    assert work(**{"from": "2023-01-01", "to": "2024-12-31", "unfair": True, "open": False, "left": 6})["harm"] == 36000
    assert work(**{"from": "2023-01-01", "to": "2024-12-31", "how": "resigned", "unfair": True})["harm"] == 0


def test_contract_terms_below_the_law_are_named():
    fair = {"hours": 40, "leave": 21, "trial": 90, "nation": "saudi", "term": "open", "notice": 30, "compete": 0}

    def fields(**given):
        code = f"console.log(JSON.stringify(require({json.dumps(str(FILE.parent / 'contract.rules.js'))}).contractProblems({json.dumps({**fair, **given})}).map(p=>p.field)))"
        return json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
    assert fields() == [] and fields(leave=None, notice=None) == []
    assert fields(hours=60, leave=14, trial=200, notice=15) == ["hours", "leave", "trial", "notice"]
    assert fields(nation="other") == ["term"] and fields(nation="other", term="12") == []
    assert fields(compete=36, area="Riyadh", work="sales") == ["compete"] and fields(compete=12) == ["compete"]


def test_hijri_dates_follow_umm_al_qura_both_ways():
    code = (f"const H=require({json.dumps(str(FILE.parent / 'hijri.js'))});const n=(s)=>Date.parse(s+'T00:00Z')/864e5;let bad=0;"
            "for(let i=n('1990-01-01');i<n('2040-01-01');i+=11){const [y,m,d]=H.of(i);if(H.back(y,m,d)!==i)bad++}"
            "console.log(JSON.stringify([H.of(n('2026-12-25')),H.of(n('2027-01-01')),bad,H.back(1448,1,99)]))")
    found = json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
    assert found == [[1448, 7, 16], [1448, 7, 23], 0, None]  # the first two are printed in the official gazette


def test_social_insurance_follows_the_published_rates():
    def pay(**given):
        code = f"console.log(JSON.stringify(require({json.dumps(str(FILE.parent / 'pay.calc.js'))}).insurance({json.dumps({'basic': 8000, 'housing': 2000, 'on': '2027-01-01', **given})})))"
        found = json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
        return found["worker"], found["employer"]
    assert pay() == (975, 1175) and pay(joinedNew=True) == (1075, 1275) and pay(saudi=False) == (0, 200)
    assert pay(joinedNew=True, on="2027-07-01") == (1125, 1325) and pay(joinedNew=True, on="2029-01-01") == (1175, 1375)
    assert pay(basic=60000) == (4387.5, 5287.5)  # nothing above 45,000 counts
