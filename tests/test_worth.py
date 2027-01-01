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


@pytest.mark.parametrize("path", ["/my-job", "/should-i-sue", "/two-offers", "/company-check", "/sign", "/prove-us-wrong", "/is-it-true", "/two-languages"])
def test_the_pages_open_in_both_languages(path):
    visitor = TestClient(app)
    assert visitor.get(path).status_code == visitor.get("/ar" + path).status_code == 200


def test_the_company_check_asks_only_what_applies_and_puts_the_heavy_things_first():
    items = json.loads((ROOT / "data" / "checkup.json").read_text(encoding="utf-8"))
    got = run(f'const C=require("./checkup.calc.js"),items={json.dumps(items)}; const r=C.result(items,{{data:true}},{{vat:"yes",policy:"no",record:"unsure",contract:"no"}}); return [r.asked,r.told,r.score,r.fix.map(f=>f.id)]')
    assert got == [sum(i["need"] in ("", "data") for i in items), 3, 38, ["policy", "record"]]
    assert all(i[k] for i in items for k in ("en", "ar", "fix", "fix_ar", "law", "law_ar"))


def test_a_signed_agreement_cannot_be_changed_without_showing():
    js = """const S=require("./sign.calc.js");(async()=>{let r={text:"We agree. نتفق.",names:["A","B"],signed:[]};
    for(const name of ["A","B"]) r=await S.sign(r,{name,ink:"M1 1L2 2",at:"2027-01-01T08:00:00Z"});
    const out=[await S.check(await S.unpack(await S.pack(r)))];
    for(const spoil of [x=>{x.text+="."},x=>{x.signed[0].at="2026"},x=>{x.signed[1].name="C"},x=>{x.names[1]="D"},x=>{x.signed.reverse()}]){const x=structuredClone(r);spoil(x);out.push(await S.check(x))}
    process.stdout.write(JSON.stringify(out))})()"""
    assert json.loads(subprocess.run(["node", "-e", js], cwd=ROOT / "web" / "static", capture_output=True, text=True, check=True).stdout) == [True] + [False] * 5


def test_a_new_page_never_meets_an_old_style_sheet():
    visitor = TestClient(app)
    assert visitor.get("/static/style.css").headers["cache-control"] == "no-cache"
    assert "immutable" in visitor.get("/static/fonts/text.woff2").headers["cache-control"]


def test_pages_are_fetched_ahead_but_never_the_account():
    visitor = TestClient(app)
    assert visitor.get("/").headers["speculation-rules"] == '"/ahead"'
    rules = visitor.get("/ahead")
    assert rules.headers["content-type"] == "application/speculationrules+json" and "/account*" in rules.text


def test_the_front_page_shows_the_measured_share():
    test = json.loads((ROOT / "data" / "duel.json").read_text(encoding="utf-8"))
    assert f'{round(100 * test["rows"]["Sundew"]["right with the article"] / test["questions"])}%' in TestClient(app).get("/").text
