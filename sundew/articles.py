"""Split a law into articles and note which other articles each one points to."""
import re
from dataclasses import dataclass, field

# English "Article 4" / "Article 4: Title"; Arabic "المادة الرابعة" / "المادة (4)" on their own line.
HEADING = re.compile(
    r"^[ \t]*(?:Article[ \t]+\(?(\d+)\)?[ \t]*(?::([^\n]*))?|(المادة[ \t]+[^\n:]{1,40}?)[ \t]*:?)[ \t]*$",
    re.MULTILINE,
)
REFERENCE = re.compile(r"(?:Articles?|المادة)\s*(\(?\d+\)?(?:\s*(?:,|and)\s*\(\d+\))*)(\s+of\s+the\s+Law\b)?")
LIST = re.compile(r"\s*(?:\d{1,2}\s*[-.)]|[a-z]\)|[A-Z]\.)")


@dataclass
class Article:
    source: str
    number: str
    text: str
    title: str = ""
    refers_to: list = field(default_factory=list)  # (source, number) pairs


def _title(first: str, body: str) -> tuple[str, str]:
    """Long titles run onto more lines in SDAIA's PDFs. Give those lines back to the title."""
    title = (first or "").strip()
    while title:
        line, _, rest = body.partition("\n")
        line = line.strip()
        if not rest or len(line) > 60 or LIST.match(line) or line[-1:] in ".:;,":
            break
        starts = re.match(r"\s*(?:When|The|Except|Without|Paragraph|Controller|Other purposes|In )", rest)
        if not (starts or LIST.match(rest) or re.search(r"\b(?:from|the|for|of|or|and|to|than)$", f"{title}")):
            break
        title, body = f"{title} {line}", rest.strip()
    return title, body


def split(source: str, document: str) -> list[Article]:
    found = list(HEADING.finditer(document))
    articles = []
    for here, after in zip(found, found[1:] + [None]):
        number = here.group(1) or here.group(3).strip()
        title, body = _title(here.group(2), document[here.end(): after.start() if after else len(document)].strip())
        # "Article 15 of the Law", written inside a regulation, points to the law and not to the regulation.
        links = {("law" if of_law else source, n) for numbers, of_law in REFERENCE.findall(body)
                 for n in re.findall(r"\d+", numbers)}
        links.discard((source, number))
        articles.append(Article(source, number, body, title, sorted(links, key=lambda x: (x[0], int(x[1])))))
    return articles
