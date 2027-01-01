"""The job tools: fired, leaving and leave. The sums run with Node, and every number they use is looked up in the law itself."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from sundew import library
from sundew.text import squash

HERE = Path(__file__).resolve().parent.parent
node = pytest.mark.skipif(not shutil.which("node"), reason="Node is not installed")


def run(file, code):
    path = json.dumps(str(HERE / "web" / "static" / file))
    return json.loads(subprocess.run(["node", "-e", f"const c=require({path});console.log(JSON.stringify({code}))"], capture_output=True, text=True, check=True, env={"TZ": "Asia/Riyadh", "PATH": "/usr/bin:/usr/local/bin:/bin:" + str(Path(shutil.which("node")).parent)}).stdout)


@node
@pytest.mark.parametrize("answers, verdict, owed", [
    ({"who": "them", "trial": "yes", "shield": "none"}, "allowed", []),
    ({"who": "them", "trial": "yes", "shield": "pregnant"}, "wrong", []),
    ({"who": "them", "trial": "no", "contract": "open", "reason": "none", "notice": "no", "shield": "none"}, "wrong", ["reward", "notice", "harm"]),
    ({"who": "them", "trial": "no", "contract": "open", "reason": "work", "notice": "yes", "shield": "none"}, "depends", ["reward"]),
    ({"who": "them", "trial": "no", "contract": "fixed", "reason": "work", "shield": "none"}, "wrong", ["reward", "harm"]),
    ({"who": "them", "trial": "no", "contract": "fixed", "reason": "ended", "shield": "none"}, "allowed", ["reward"]),
    ({"who": "them", "trial": "no", "contract": "open", "reason": "serious", "heard": "no", "shield": "none"}, "wrong", ["reward", "harm"]),
    ({"who": "them", "trial": "no", "contract": "open", "reason": "serious", "heard": "yes", "shield": "none"}, "depends", []),
    ({"who": "them", "trial": "no", "contract": "open", "reason": "closed", "notice": "no", "shield": "none"}, "allowed", ["reward", "notice"]),
    ({"who": "me", "pushed": True}, "pushed", ["reward", "harm"]), ({"who": "me", "pushed": False}, "left", ["share"])])
def test_fired(answers, verdict, owed):
    r = run("fired.calc.js", f"c.dismissal({json.dumps(answers)})")
    assert r["verdict"] == verdict and set(owed) <= set(r["owed"]) and {"wages", "leave"} <= set(r["owed"])
    if verdict in ("depends", "allowed"):
        assert "harm" not in r["owed"]


@node
def test_fired_in_riyals():
    assert run("fired.calc.js", "c.amounts({wage: 6000, years: 8, contract: 'open'})") == {"notice": 12000, "harm": 24000}
    assert run("fired.calc.js", "c.amounts({wage: 6000, years: 1, contract: 'open'})")["harm"] == 12000  # never less than two months
    assert run("fired.calc.js", "c.amounts({wage: 6000, years: 1, left: 7, contract: 'fixed'})") == {"notice": 0, "harm": 42000}


@node
def test_leaving_dates():
    show = "Object.fromEntries(c.leaving({kind: '%s', day: new Date(2027, 0, 31)}).steps.map(([k, d]) => [k, `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`]))"
    assert run("leaving.calc.js", show % "fixed") == {"hand": "2027-1-31", "change": "2027-2-7", "silent": "2027-3-2", "paid": "2027-3-16", "delayed": "2027-5-1"}
    assert run("leaving.calc.js", show % "open") == {"hand": "2027-1-31", "last": "2027-3-2", "paid": "2027-3-16"}


@node
def test_sick_pay():
    r = run("leave.calc.js", "[10, 30, 50, 100, 130].map((d) => c.sickPay(3000, d))")
    assert [x["pay"] for x in r] == [1000, 3000, 4500, 7500, 7500] and r[4]["over"] == 10 and r[3]["none"] == 10


def test_the_law_says_so():
    """If an article is ever amended, this fails and the tools are looked at again."""
    law = next(one for one in library.load().laws if one["title"].strip() == "نظام العمل")
    now = {a["label"].strip(" :"): squash(" ".join(a["changes"]) + " " + a["text"]) for a in law["articles"]}
    ORDINALS = {109: "التاسعة بعد المائة", 113: "الثالثة عشرة بعد المائة", 114: "الرابعة عشرة بعد المائة", 115: "الخامسة عشرة بعد المائة", 116: "السادسة عشرة بعد المائة", 117: "السابعة عشرة بعد المائة", 151: "الحادية والخمسون بعد المائة", 160: "الستون بعد المائة"}
    for x in json.loads((HERE / "data" / "leave.json").read_text(encoding="utf-8")):
        assert squash(x["proof"]) in now["المادة " + ORDINALS[x["article"]]], x["id"]
    for label, words in (("المادة الثالثة والخمسون", "(مائة وثمانين) يوماً"), ("المادة الخامسة والسبعون", "قبل (ثلاثين) يوماً على الأقل"), ("المادة الخامسة والسبعون", "قبل (ستين) يوماً على الأقل"),
                         ("المادة السابعة والسبعون", "أجر خمسة عشر يوماً عن كل سنة"), ("المادة السابعة والسبعون", "عن أجر العامل لمدة شهرين"), ("المادة الثامنة والثمانون", "خلال مدة لا تزيد على أسبوعين"),
                         ("( التاسعة والسبعين مكرر )", "لا تتجاوز (سبعة) أيام"), ("( التاسعة والسبعين مكرر )", "مدة لا تزيد على (ستين) يوماً"), ("المادة الثمانون", "أن يتيح له الفرصة لكي يبدي أسباب معارضته"),
                         ("المادة الثانية", "إنهاء عقد عمل محدد المدة"), ("المادة الثانية والثمانون", "بسبب المرض")):
        assert squash(words) in now.get(label, now.get(label.strip("() "), "")), (label, words)
