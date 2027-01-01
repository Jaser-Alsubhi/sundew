import io
import json
import zipfile
from xml.dom.minidom import parseString

import pytest

from sundew.audit import quoted
from sundew.page import Unreadable
from sundew.redline import mark
from sundew.versus import versus

WORD = ('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
        '<w:p><w:pPr><w:jc w:val="both"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Hours &amp; pay. The worker works </w:t></w:r><w:r><w:t>twelve hours a day. Pay is monthly.</w:t></w:r></w:p>'
        '<w:p><w:r><w:t>Nothing here.</w:t></w:r></w:p></w:body></w:document>')


def docx():
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w") as z:
        z.writestr("word/document.xml", WORD)
        z.writestr("word/styles.xml", "<x/>")
    return box.getvalue()


def test_a_word_file_comes_back_with_the_change_marked():
    made, count = mark(docx(), [("The worker works twelve hours a day.", "The worker works eight hours a day."), ("not in the file", "x y z")])
    box = zipfile.ZipFile(io.BytesIO(made))
    xml = box.read("word/document.xml").decode()
    assert count == 1 and box.read("word/styles.xml") == b"<x/>"
    assert '<w:delText xml:space="preserve">The worker works twelve hours a day.</w:delText>' in xml and "eight hours a day.</w:t></w:r></w:ins>" in xml
    assert "Hours &amp; pay. " in xml and '<w:jc w:val="both"/>' in xml and "Nothing here." in xml and " Pay is monthly." in xml
    assert parseString(xml)
    with pytest.raises(Unreadable):
        mark(b"%PDF", [("a b c", "d e f")])


def test_a_comparison_drops_points_with_invented_words():
    a, b = "Salary is 9000 riyals a month. Notice is sixty days.", "Salary is 8000 riyals a month."
    reply = json.dumps({"verdict": "Take the first.", "points": [
        {"topic": "Salary", "first": "9000 riyals a month", "second": "8000 riyals a month", "better": "first", "why": "More pay."},
        {"topic": "Car", "first": "a free company car", "second": "", "better": "first", "why": "x"}]})
    result = versus(a, b, lambda _: reply)
    assert [p["topic"] for p in result["points"]] == ["Salary"] and result["verdict"]
    assert versus(a, b, lambda _: "no") == {"points": [], "verdict": ""}


def test_an_arabic_quote_may_begin_after_a_joined_and():
    text = "الراتب 9000 ريال، والإجازة 21 يوماً، وفترة التجربة 180 يوماً"
    assert quoted("الإجازة 21 يوماً", text) and quoted("فترة التجربة 180 يوماً", text)
    assert not quoted("الإجازة 30 يوماً", text) and not quoted("لإجازة 21 يوماً", text) and not quoted("الإجازة 21 يو", text)
    assert not quoted("age of 21", "the image of 21 people")
