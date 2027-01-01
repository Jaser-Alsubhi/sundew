"""My job, should I sue and two job offers: the numbers and dates behind them."""
import json
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from web.app import app

ROOT = Path(__file__).resolve().parents[1]


def run(js):
    return json.loads(subprocess.run(["node", "-e", f"process.stdout.write(JSON.stringify((() => {{ {js} }})()))"], cwd=ROOT / "web" / "static", capture_output=True, text=True, check=True).stdout)


def test_a_job_is_worth_more_to_resign_from_after_five_years():
    got = run('const M=require("./myjob.calc.js"),d=s=>new Date(s+"T00:00"); const r=M.job({wage:10000,from:d("2022-03-10"),now:d("2027-01-01"),taken:5}); return [r.steps[0].years,r.steps[0].days,Math.round(r.steps[0].after/r.steps[0].before*10)/10,r.rest.year]')
    assert got == [5, 68, 2, 21]


@pytest.mark.parametrize("money,fee", [(99_999, 4_999), (100_000, 4_000), (500_000, 15_000), (1_000_000, 20_000), (60_000_000, 1_000_000), (0, 3_000)])
def test_court_fees_follow_the_bands(money, fee):
    assert run(f'return require("./sue.calc.js").fee("general",{money})') == fee


def test_a_year_to_claim_from_work_is_a_hijri_year():
    left = run('const S=require("./sue.calc.js"),n=s=>Math.floor(Date.parse(s)/864e5); return S.claim({kind:"work",on:n("2026-01-15"),now:n("2026-01-15")}).left')
    assert left in (354, 355)


def test_insurance_and_raises_can_beat_a_bigger_salary():
    small, big = run('const O=require("./offers.calc.js"),h={years:5,who:"old",on:"2027-01-01"}; return [O.worth({basic:9000,raise:8},h),O.worth({basic:10000},h)].map(x=>[x.gross,Math.round(x.total)])')
    assert small[0] < big[0] and small[1] > big[1]


@pytest.mark.parametrize("path", ["/my-job", "/should-i-sue", "/two-offers", "/company-check", "/map"])
def test_the_pages_open_in_both_languages(path):
    visitor = TestClient(app)
    assert visitor.get(path).status_code == visitor.get("/ar" + path).status_code == 200


def test_the_company_check_asks_only_what_applies_and_puts_the_heavy_things_first():
    items = json.loads((ROOT / "data" / "checkup.json").read_text(encoding="utf-8"))
    got = run(f'const C=require("./checkup.calc.js"),items={json.dumps(items)}; const r=C.result(items,{{data:true}},{{vat:"yes",policy:"no",record:"unsure",contract:"no"}}); return [r.asked,r.told,r.score,r.fix.map(f=>f.id)]')
    assert got == [sum(i["need"] in ("", "data") for i in items), 3, 38, ["policy", "record"]]
    assert all(i[k] for i in items for k in ("en", "ar", "fix", "fix_ar", "law", "law_ar"))
