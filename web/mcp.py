"""The three things Sundew can do, offered to AI assistants through the Model Context Protocol."""
from sundew.ask import answer
from sundew.audit import audit
from sundew.corpus import NAMES
from sundew.llm import Busy, Spent
from sundew.page import Unreadable
from sundew.site import visit

VERSION = "2025-06-18"


def _tool(name: str, title: str, about: str, field: str, meaning: str, outside: bool = False) -> dict:
    return {"name": name, "title": title, "description": about,
            "inputSchema": {"type": "object", "properties": {field: {"type": "string", "description": meaning}}, "required": [field]},
            "annotations": {"readOnlyHint": True, "openWorldHint": outside}}


TOOLS = [
    _tool("check_privacy_policy", "Check a privacy policy", "Check a privacy policy, in Arabic or English, against Saudi Arabia's Personal Data Protection Law. "
          "Returns what is missing, what breaks the law with both quotes, and lawful wording.", "text", "The full text of the policy"),
    _tool("ask_saudi_data_law", "Ask Saudi data law", "Answer a question from the text of Saudi Arabia's Personal Data Protection Law and its regulations, "
          "with the article behind every sentence. Says so when the law does not answer it.", "question", "The question, in Arabic or English"),
    _tool("inspect_website", "Compare a website with its policy", "Find a website's privacy policy and compare it with what the site really does: outside trackers, "
          "form fields and cookies.", "url", "The address of the website", True)]


def _run(name: str, given: dict, index, ask) -> str:
    if name == "check_privacy_policy":
        result = audit(str(given["text"]), ask, index())
        lines = [f"Breaks the law ({NAMES[c['source']]}, Article {c['article']}): \"{c['quote']}\"\n  Law: \"{c['law_quote']}\"\n  Instead: {c.get('instead', '')}"
                 for c in result["conflicts"]]
        for status, label in (("missing", "Missing"), ("weak", "Too vague"), ("unsure", "Could not tell"), ("mentioned", "Mentioned"), ("met", "Covered")):
            lines += [f"{label} ({NAMES[f['source']]}, Article {f['article']}): {f['ask']}" + (f"\n  Could add: {f['clause']}" if status == "missing" else "")
                      for f in result["findings"] if f["status"] == status]
        return "\n".join(lines) + "\nThis is help with reading, not legal advice."
    if name == "ask_saudi_data_law":
        result = answer(str(given["question"])[:500], index(), ask)
        used = [p for p in result["passages"] if f"[{p['n']}]" in result["answer"]] or result["passages"][:4]
        return "\n".join([result["answer"] or "The closest passages:"] + [f"[{p['n']}] {NAMES[p['source']]}, Article {p['article']}: {p['text']}" for p in used])
    url = str(given["url"])
    found = visit(url if "://" in url else f"https://{url}")
    said = {"seen": "no policy could be read to compare it with", "silent": "the policy never mentions it", "hinted": "the policy only hints at it", "named": "the policy says so"}
    return "\n".join([f"Policy: {found['policy'] or 'none found'}", f"Cookies set before any consent: {found['cookies']}"]
                     + [f"{'Uses' if d['kind'] == 'service' else 'Asks for'} {d['name']}: {said[d['status']]}" for d in found["does"]])


def reply(message: dict, index, ask) -> dict:
    """The answer to one request. index is a function, so the law loads only when a tool needs it."""
    method, given = message.get("method"), message.get("params") or {}
    out = {"jsonrpc": "2.0", "id": message["id"]}
    if method == "initialize":
        return {**out, "result": {"protocolVersion": VERSION, "capabilities": {"tools": {}}, "serverInfo": {"name": "sundew", "title": "Sundew", "version": "1.0.0"}}}
    if method == "ping":
        return {**out, "result": {}}
    if method == "tools/list":
        return {**out, "result": {"tools": TOOLS}}
    if method != "tools/call":
        return {**out, "error": {"code": -32601, "message": "Sundew does not know that method."}}
    tool = next((t for t in TOOLS if t["name"] == given.get("name")), None)
    needs = tool and tool["inputSchema"]["required"][0]
    values = given.get("arguments")
    if not tool or not isinstance(values, dict) or not str(values.get(needs) or "").strip():
        return {**out, "error": {"code": -32602, "message": "Unknown tool, or its text is missing."}}
    try:
        text, failed = _run(tool["name"], values, index, ask), False
    except Unreadable as error:
        text, failed = str(error), True
    except Busy as problem:
        text, failed = "Sundew has reached today's AI limit. Try again after 11 in the morning, Riyadh time." if isinstance(problem, Spent) else "The model is overloaded. Try again in a minute.", True
    return {**out, "result": {"content": [{"type": "text", "text": text}], "isError": failed}}
