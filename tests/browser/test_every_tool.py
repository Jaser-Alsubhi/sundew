"""Opens every page in a real browser, phone and laptop, both languages, then fills in every tool and presses its button.

Unit tests never ran the scripts on the pages, and one tool was down for half a day because of it. Needs `pip install playwright`."""
import os
import socket
import subprocess
import sys
import time
import urllib.request

import pytest

sync = pytest.importorskip("playwright.sync_api")
from web.app import PAGES  # noqa: E402

TEXT = ("Employment contract. The employee joins as an accountant in Riyadh on a salary of 8,000 riyals a month. The trial period is 12 months. "
        "The employee works ten hours a day, six days a week, with no overtime pay. Annual leave is 15 days. An employee who resigns gets no award.")
ONLY_READ = {"about", "privacy", "terms", "how", "scores", "study", "anywhere", "law", "prove", "start", "demo", "account", "answers", "status", "mycontracts", "team",
             "talk", "many", "leaving"}  # a microphone, files, and one that answers before it is asked


@pytest.fixture(scope="module")
def site():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    env = {k: v for k, v in os.environ.items() if k not in ("LLM_API_KEY", "DATABASE_URL", "RENDER")} | {"TEST_SITE": "1"}
    server = subprocess.Popen([sys.executable, "-m", "uvicorn", "web.app:app", "--port", str(port), "--log-level", "error"], env=env)
    address = f"http://127.0.0.1:{port}"
    for _ in range(120):
        try:
            urllib.request.urlopen(address + "/health", timeout=2)
            break
        except OSError:
            time.sleep(.5)
    yield address
    server.terminate()


@pytest.fixture(scope="module")
def browser():
    with sync.sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


def watched(browser, wide):
    page = browser.new_context(viewport={"width": wide, "height": 850}, reduced_motion="reduce").new_page()
    page.faults = []
    page.on("pageerror", lambda e: page.faults.append(str(e)))
    page.on("console", lambda m: page.faults.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    return page


@pytest.mark.parametrize("language", ["", "/ar"])
@pytest.mark.parametrize("wide", [390, 1360])
def test_every_page_opens_cleanly(site, browser, language, wide):
    page, wrong = watched(browser, wide), {}
    for path, name in PAGES.items():
        if name == "account":
            continue
        page.faults.clear()
        page.goto(f"{site}{language}/{path}" if path else site + (language or "/"))
        page.wait_for_timeout(60)
        over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        if page.faults or over > 1 or page.locator("h1").count() != 1:
            wrong[path] = (page.faults[:2], over)
    assert not wrong, wrong


FILL = """(text) => { const show = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
 const set = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
 const main = document.querySelector('main');
 for (const e of main.querySelectorAll('textarea')) if (show(e) && !e.value) set(e, text);
 for (const e of main.querySelectorAll('input')) { if (!show(e) || e.value && e.type !== 'radio' && e.type !== 'checkbox') continue;
   if (e.type === 'date') set(e, main.dataset.dated ? '2026-11-02' : (main.dataset.dated = 1, '2020-02-01')); else if (e.type === 'url') set(e, 'https://example.com'); else if (e.type === 'number' || e.inputMode === 'numeric' || e.inputMode === 'decimal') set(e, '8000');
   else if (['text', 'search', ''].includes(e.type)) set(e, /url|site|web/i.test(e.id) ? 'https://example.com' : 'Riyadh 8000'); }
 for (const e of main.querySelectorAll('input[type=radio]')) if (show(e.parentElement) && !main.querySelector(`input[name="${e.name}"]:checked`)) e.click();
 for (const e of main.querySelectorAll('select[data-heir]')) if (show(e) && e.options.length > 1) set(e, e.options[1].value); }"""


@pytest.mark.parametrize("language", ["", "/ar"])
def test_every_tool_answers_when_used(site, browser, language):
    """Whatever a visitor types, the tool has to answer: a result, or a plain sentence saying what is wrong."""
    page, wrong = watched(browser, 1360), {}
    for path, name in PAGES.items():
        if name in ONLY_READ:
            continue
        page.faults.clear()
        page.goto(f"{site}{language}/{path}")
        page.wait_for_timeout(80)
        before = page.evaluate("document.querySelector('main').innerText + document.querySelectorAll('main *').length")
        chips = page.locator("main .chips button:visible, main .names button:visible, main .pickgroup button:visible")
        if chips.count():
            chips.first.click()
            page.wait_for_timeout(120)
        page.evaluate(FILL, TEXT)
        go = page.locator("main button.main:visible, main form button[type=submit]:visible")
        if go.count() and go.first.is_enabled():
            go.first.click()
        page.wait_for_timeout(900)
        after = page.evaluate("document.querySelector('main').innerText + document.querySelectorAll('main *').length")
        if page.faults or before == after:
            wrong[path] = page.faults[:2] or "nothing happened"
    assert not wrong, wrong


@pytest.mark.skipif(not os.environ.get("AXE"), reason="AXE must point at axe.min.js from the axe-core package")
@pytest.mark.parametrize("look", ["dark", "light"])
def test_everyone_can_use_it(site, browser, look):
    """The axe checker on every page: contrast, names for screen readers, labels, order."""
    page = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce", bypass_csp=True).new_page()
    page.add_init_script(f"localStorage.setItem('look', '{look}')")
    axe, wrong = open(os.environ["AXE"], encoding="utf-8").read(), {}
    for language in ("", "/ar"):
        for path in [*(p for p, name in PAGES.items() if name != "account"), "answers/trial-period"]:
            page.goto(f"{site}{language}/{path}")
            page.evaluate(axe)
            found = page.evaluate("axe.run(document, {runOnly: ['wcag2a', 'wcag2aa']}).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`))")
            if found:
                wrong[f"{language}/{path}"] = found
    assert not wrong


# A microphone that hears one sentence and then never says it has finished, which is what an iPhone does.
DEAF_PHONE = """window.SpeechRecognition = window.webkitSpeechRecognition = class {
  start() { setTimeout(() => this.onresult({ results: [[{ transcript: 'What does Article 77 mean' }]] }), 100); }
  stop() {}
  abort() {}
};"""


@pytest.mark.parametrize("press", [False, True])
def test_what_was_said_is_sent_even_if_the_phone_never_stops_listening(site, browser, press):
    page = watched(browser, 390)
    page.add_init_script(DEAF_PHONE)
    asked = []
    page.on("request", lambda r: asked.append(r.post_data) if r.url.endswith("/api/chat") else None)
    page.goto(site + "/talk")
    page.click("#orb", force=True)
    page.wait_for_timeout(500)
    if press:
        page.click("#orb", force=True)  # pressing while it listens sends, and does not throw the words away
    page.wait_for_timeout(300 if press else 2500)
    assert len(asked) == 1 and "Article 77" in asked[0]
    assert not page.faults
