from sundew.sums import slips, spoken


def test_numbers_in_words():
    assert spoken("eight thousand five hundred") == 8500 and spoken("one hundred and eighty") == 180 and spoken("twenty-one") == 21
    assert spoken("the employee") is None


def test_slips_that_can_be_proved():
    bad = ["The salary is SAR 8,000 (eighty thousand riyals) a month.", "The employee gets twenty (21) days of leave.",
           "This lease runs from 1 March 2026 to 1 February 2026.", "The contract is for 12 months, from 01/01/2026 to 31/12/2027.",
           "Profits are split 60% to the first party and 50% to the second party.", "The rent is 3,000 SAR per month for 12 months, for a total of 30,000 SAR.",
           "الراتب 8000 (ستة آلاف) ريال شهرياً."]
    assert [len(slips(line)) for line in bad] == [1] * len(bad)


def test_correct_documents_are_left_alone():
    good = ["The salary is SAR 8,000 (eight thousand riyals) a month.", "The contract is for one year, from 01/01/2026 to 31/12/2026.",
            "The notice period is sixty (60) days.", "Profits are split 60% to the first party and 40% to the second party.",
            "The rent is 3,000 SAR per month for 12 months, for a total of 36,000 SAR.", "A bonus of 10% and a deposit of 5% apply (see clause 4).",
            "الراتب 8000 (ثمانية آلاف) ريال شهرياً.", "The contract starts on 1 March 2026 and ends on 28 February 2027.",
            "Working hours are 8 (eight) a day, signed on 01/02/2026 and witnessed on 03/02/2026."]
    assert [slips(line) for line in good] == [[]] * len(good)

