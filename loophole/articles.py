"""Split a law into articles and note which other articles each one points to."""
import re
from dataclasses import dataclass, field

# English "Article 4" / "Article 4: Title"; Arabic "المادة الرابعة" / "المادة (4)" on their own line.
HEADING = re.compile(
    r"^[ \t]*(?:Article[ \t]+\(?(\d+)\)?[ \t]*(?::[^\n]*)?|(المادة[ \t]+[^\n:]{1,40}?)[ \t]*:?)[ \t]*$",
    re.MULTILINE,
)
REFERENCE = re.compile(r"(?:Article|المادة)\s*\((\d+)\)")


@dataclass
class Article:
    source: str
    number: str
    text: str
    refers_to: list = field(default_factory=list)


def split(source: str, document: str) -> list[Article]:
    found = list(HEADING.finditer(document))
    articles = []
    for here, after in zip(found, found[1:] + [None]):
        number = here.group(1) or here.group(2).strip()
        body = document[here.end(): after.start() if after else len(document)].strip()
        links = sorted({n for n in REFERENCE.findall(body) if n != number}, key=int)
        articles.append(Article(source, number, body, links))
    return articles
