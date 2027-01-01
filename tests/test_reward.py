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
