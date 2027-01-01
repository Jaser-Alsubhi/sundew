"""Which sort of document this is, from the words it uses. No AI, so it is known at once and costs nothing."""
import re

KINDS = [
    ("job", "Job contract", "عقد عمل", r"employ(?:ee|er|ment)|probation|trial period|annual leave|end of service|عقد عمل|صاحب العمل|العامل|الموظف|فترة التجربة|الإجازة السنوية"),
    ("rent", "Rental contract", "عقد إيجار", r"tenan(?:t|cy)|landlord|lessor|lessee|\brent(?:al)?\b|عقد إيجار|المستأجر|المؤجر|الإيجار|الأجرة السنوية"),
    ("nda", "Secrecy agreement", "اتفاقية سرية", r"non-?disclosure|confidential information|disclosing party|receiving party|اتفاقية (?:عدم إفصاح|سرية)|المعلومات السرية|الطرف المفصح"),
    ("freelance", "Freelance or service contract", "عقد خدمات", r"freelanc|contractor|scope of work|deliverables?|service provider|عقد خدمات|مقدم الخدمة|نطاق العمل|المستقل|المقاول"),
    ("loan", "Loan or instalment contract", "عقد تمويل أو تقسيط", r"\bloan\b|borrower|lender|instal?ments?|interest rate|عقد (?:تمويل|قرض)|المقترض|المقرض|التقسيط|الأقساط|هامش الربح"),
    ("sale", "Sale or purchase", "عقد بيع", r"\bbuyer\b|\bseller\b|purchase price|refund|warranty|عقد بيع|البائع|المشتري|الضمان|الاسترجاع"),
    ("partners", "Partnership agreement", "اتفاقية شراكة", r"shareholders?|partnership|profit shar|capital contribution|عقد شراكة|الشركاء|رأس المال|توزيع الأرباح"),
]


def kind(text: str) -> dict | None:
    """The best match, if it is clear. Two words of one kind are needed, and more of it than of any other."""
    head = text[:12_000]
    counts = sorted(((len({m.lower() for m in re.findall(p, head, re.IGNORECASE)}), i) for i, (_, _, _, p) in enumerate(KINDS)), key=lambda c: (-c[0], c[1]))
    best, index = counts[0]
    if best < 2 or best == counts[1][0]:
        return None
    return {"id": KINDS[index][0], "en": KINDS[index][1], "ar": KINDS[index][2]}
