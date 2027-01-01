"""The classic cases every student of inheritance learns, run through the calculator in Node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

FILE = Path(__file__).resolve().parent.parent / "web" / "static" / "heirs.calc.js"
pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")


def run(code):
    return json.loads(subprocess.run(["node", "-e", f"const c=require({json.dumps(str(FILE))});console.log(JSON.stringify({code}))"],
                                     capture_output=True, text=True, check=True).stdout)


@pytest.mark.parametrize("heirs, shares, note", [
    ({"wife": 1, "son": 1, "daughter": 1}, {"wife": "1/8", "son": "7/12", "daughter": "7/24"}, ""),
    ({"husband": 1, "father": 1, "mother": 1}, {"husband": "1/2", "mother": "1/6", "father": "1/3"}, ""),
    ({"wife": 1, "father": 1, "mother": 1}, {"wife": "1/4", "mother": "1/4", "father": "1/2"}, ""),
    ({"wife": 1, "grandfather": 1, "mother": 1}, {"wife": "1/4", "mother": "1/3", "grandfather": "5/12"}, ""),
    ({"husband": 1, "fullSister": 2}, {"husband": "3/7", "fullSister": "4/7"}, "reduced"),
    ({"wife": 1, "daughter": 2, "father": 1, "mother": 1}, {"wife": "1/9", "daughter": "16/27", "father": "4/27", "mother": "4/27"}, "reduced"),
    ({"husband": 1, "daughter": 1, "father": 1, "mother": 1}, {"husband": "3/13", "daughter": "6/13", "father": "2/13", "mother": "2/13"}, "reduced"),
    ({"daughter": 1, "granddaughter": 1, "fullSister": 1, "paternalBrother": 1}, {"daughter": "1/2", "granddaughter": "1/6", "fullSister": "1/3"}, ""),
    ({"mother": 1, "daughter": 1}, {"mother": "1/4", "daughter": "3/4"}, "returned"),
    ({"wife": 1, "daughter": 1}, {"wife": "1/8", "daughter": "7/8"}, "returned"),
    ({"husband": 1, "mother": 1, "maternal": 2, "fullBrother": 1}, {"husband": "1/2", "mother": "1/6", "maternal": "1/3"}, ""),
    ({"fullSister": 2, "paternalBrother": 1, "paternalSister": 1}, {"fullSister": "2/3", "paternalBrother": "2/9", "paternalSister": "1/9"}, ""),
    ({"fullSister": 1, "paternalSister": 1, "maternalGrandmother": 1, "fullUncle": 1}, {"fullSister": "1/2", "paternalSister": "1/6", "maternalGrandmother": "1/6", "fullUncle": "1/6"}, ""),
    ({"daughter": 2, "granddaughter": 1, "grandson": 1, "son": 0}, {"daughter": "2/3", "granddaughter": "1/9", "grandson": "2/9"}, ""),
    ({"daughter": 1, "father": 1}, {"daughter": "1/2", "father": "1/2"}, ""),
    ({"mother": 1, "fullBrother": 2, "father": 1}, {"mother": "1/6", "father": "5/6"}, ""),
    ({"paternalGrandmother": 1, "maternalGrandmother": 1, "father": 1}, {"paternalGrandmother": "1/12", "maternalGrandmother": "1/12", "father": "5/6"}, ""),
    ({"husband": 1}, {"husband": "1/2"}, "distant")])
def test_the_classic_cases(heirs, shares, note):
    found = run(f"c.inherit({json.dumps(heirs)})")
    assert {k: f"{a}/{b}" for k, (a, b) in found["shares"].items()} == shares and found["note"] == note
    assert set(found["blocked"]) == {k for k, n in heirs.items() if n and k not in shares}


def test_everything_is_shared_out_and_nothing_twice():
    code = """(()=>{const K=['husband','wife','father','mother','grandfather','maternalGrandmother','paternalGrandmother','son','daughter','grandson','granddaughter','fullBrother','fullSister','paternalBrother','paternalSister','maternal','fullNephew','fullUncle'];
    let bad=[],x=7;const r=()=>(x=(x*16807)%2147483647)/2147483647;
    for(let i=0;i<20000;i++){const g={};for(const k of K)if(r()<.28)g[k]=['son','daughter','grandson','granddaughter','fullBrother','fullSister','paternalBrother','paternalSister','maternal'].includes(k)?1+Math.floor(r()*3):1;
      if(g.husband&&g.wife)delete g.wife;if(!Object.keys(g).length)continue;const o=c.inherit(g);const t=Object.values(o.shares).reduce((a,[n,d])=>a+n/d,0);
      const f=(a,b)=>!o.shares[a]||!o.shares[b]||Math.abs(o.shares[a][0]/o.shares[a][1]/g[a]-2*o.shares[b][0]/o.shares[b][1]/g[b])<1e-9;
      if((o.note!=='distant'&&Math.abs(t-1)>1e-9)||Object.values(o.shares).some(([n,d])=>n<0)||(g.son&&!f('son','daughter')))bad.push([g,o])}
    return bad.slice(0,3)})()"""
    assert run(code) == []


def test_debts_come_first_and_a_will_stops_at_a_third():
    assert run("c.estate({money:100000,funeral:1000,debts:9000,will:50000})") == {"clear": 90000, "will": 30000, "cut": True, "heirs": 60000}


def test_zakat_follows_the_official_guide():
    zakat = lambda **g: run(f"require({json.dumps(str(FILE.parent / 'zakat.calc.js'))}).zakat({json.dumps(g)})")  # noqa: E731
    assert zakat(cash=7500, silverPrice=4)["total"] == 187.5  # the example in the guide
    assert zakat(cash=2000, silverPrice=4, goldPrice=500)["total"] == 0 and zakat(cash=2380, silverPrice=4, goldPrice=500)["total"] == 59.5
    assert zakat(gold=100, karat=21, goldPrice=400)["total"] == 875 and zakat(gold=90, karat=21, goldPrice=400)["total"] == 0
    assert zakat(silver=595, silverPrice=4)["total"] == 59.5
