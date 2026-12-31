from sundew.audit import requirements
from sundew.evaluate import cases, paste_all, read, score, share


def test_policies_are_repeatable_and_use_held_back_sentences():
    assert cases(3) == cases(3)
    lines = read("sentences")
    tuned = {s for v in lines.values() for s in v["covered"][:2] + v["tricks"][:1]}
    assert not any(line in tuned for case in cases(20) for line in case["policy"].split("\n"))


def test_a_perfect_reader_scores_full_marks():
    tests = cases(4)

    def perfect(policy):
        case = next(t for t in tests if t["policy"] == policy)
        bad = case["missing"] + case["tricked"]
        return {"findings": [{"id": n["id"], "status": "missing" if n["id"] in bad else "met"} for n in requirements()],
                "conflicts": [{"quote": c["text"]} for c in case["planted"]]}
    result = score(tests, perfect)
    assert result["missing items caught"]["value"] == result["illegal promises caught"]["value"] == 1
    assert result["covered items wrongly flagged"]["value"] == 0


def test_the_range_is_wide_for_a_small_test():
    small, large = share(5, 5), share(500, 500)
    assert small["low"] < .6 < .99 < large["low"] and small["high"] == 1


def test_baseline_reads_a_model_reply():
    reply = '{"findings": [{"id": "data", "status": "met"}], "conflicts": [{"quote": "x"}]}'
    result = paste_all(lambda _: reply, [])("policy")
    assert sum(f["status"] == "met" for f in result["findings"]) == 1 and result["conflicts"] == [{"quote": "x"}]
