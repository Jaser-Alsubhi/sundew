// One "Download" button for every document the site writes: Word, PDF, text, copy or print.
// A document is a list of blocks: { t: "h1" | "h2" | "p" | "small", x: "text" }, or { pair: [blocks, blocks], dirs: ["ltr", "rtl"] }.
// Everything is made here in the browser. Nothing is uploaded.
const Paper = (() => {
  const arabic = typeof document !== "undefined" && document.documentElement.lang === "ar", say = (en, ar) => (arabic ? ar : en);
  const xml = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const words = (x) => (typeof x === "string" ? x : x.filter((r) => !r.del).map((r) => r.x).join(""));

  // Text with an empty line between parts. With headed, the first line of each part is its title.
  const plain = (text, dir, headed) => ({ dir, blocks: text.split("\n\n").flatMap((part, i) => {
    if (!headed) return [{ t: "p", x: part }];
    const [head, ...rest] = part.split("\n");
    return [{ t: i ? "h2" : "h1", x: head }, ...rest.map((x) => ({ t: "p", x }))];
  }) });
  // A company's own logo, if it chose one. It is kept in this browser as a small JPEG: { url, w, h }.
  const logo = () => { try { const kept = JSON.parse(localStorage.getItem("logo")); return kept && /^data:image\/jpeg;base64,/.test(kept.url) ? kept : null; } catch { return null; } };
  const bytes = (url) => Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
  const fit = (own, high, wide) => { const k = Math.min(high / own.h, wide / own.w); return [Math.round(own.w * k), Math.round(own.h * k)]; };
  const asText = (paper) => paper.blocks.map((b) => (b.pair ? b.pair.map((side) => side.map((s) => words(s.x)).join("\n")).join("\n\n") : words(b.x))).join("\n\n");

  // A zip with no compression, which is all a Word file needs.
  function zip(files) {
    const coder = new TextEncoder(), parts = [], index = [];
    const crc = (bytes) => { let c = ~0; for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
    let at = 0;
    for (const [name, text] of files) {
      const title = coder.encode(name), body = typeof text === "string" ? coder.encode(text) : text, sum = crc(body);
      const head = (central) => {
        const v = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0;
        v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
        if (central) v.setUint16(4, 20, true);
        v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x800, true); v.setUint16(12 + o, 0x21, true);
        v.setUint32(14 + o, sum, true); v.setUint32(18 + o, body.length, true); v.setUint32(22 + o, body.length, true); v.setUint16(26 + o, title.length, true);
        if (central) v.setUint32(42, at, true);
        return new Uint8Array(v.buffer);
      };
      index.push(head(true), title);
      parts.push(head(false), title, body);
      at += 30 + title.length + body.length;
    }
    const size = index.reduce((n, p) => n + p.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    return [...parts, ...index, new Uint8Array(end.buffer)];
  }

  const LOOK = { h1: [36, 1, 160], h2: [26, 1, 80], p: [22, 0, 140], small: [17, 0, 140] };  // half points, bold, space after
  let mark = 0;
  function paragraph(block, dir) {
    const rtl = dir === "rtl", [size, bold, gap] = LOOK[block.t];
    const look = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${bold ? "<w:b/><w:bCs/>" : ""}${block.t === "small" ? '<w:color w:val="666666"/>' : ""}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${rtl ? "<w:rtl/>" : ""}</w:rPr>`;
    const run = (text, tag) => `<w:r>${look}${text.split("\n").map((l) => `<${tag} xml:space="preserve">${xml(l)}</${tag}>`).join("<w:br/>")}</w:r>`;
    const who = () => `w:id="${++mark}" w:author="Sundew" w:date="${new Date().toISOString().slice(0, 19)}Z"`;
    const runs = (typeof block.x === "string" ? [{ x: block.x }] : block.x).map((r) => (r.del ? `<w:del ${who()}>${run(r.x, "w:delText")}</w:del>` : r.ins ? `<w:ins ${who()}>${run(r.x, "w:t")}</w:ins>` : run(r.x, "w:t")));
    return `<w:p><w:pPr>${bold ? "<w:keepNext/>" : ""}${rtl ? "<w:bidi/>" : ""}<w:spacing w:before="${block.t === "h2" ? 160 : 0}" w:after="${gap}"/></w:pPr>${runs.join("")}</w:p>`;
  }
  function docx(paper) {
    const cell = (side, dir) => `<w:tc><w:tcPr><w:tcW w:w="4819" w:type="dxa"/></w:tcPr>${side.map((b) => paragraph(b, dir)).join("")}</w:tc>`;
    const table = (rows) => `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="160" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="4819"/><w:gridCol w:w="4819"/></w:tblGrid>${rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.pair.map((s, i) => cell(s, r.dirs[i])).join("")}</w:tr>`).join("")}</w:tbl><w:p/>`;
    let body = "", rows = [];
    for (const b of paper.blocks) {
      if (b.pair) { rows.push(b); continue; }
      if (rows.length) { body += table(rows); rows = []; }
      body += paragraph(b, b.dir || paper.dir);
    }
    if (rows.length) body += table(rows);
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', types = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";
    const own = logo();
    let picture = "";
    if (own) {
      const [w, h] = fit(own, 55, 200).map((px) => px * 9525);
      picture = `<w:p><w:pPr>${paper.dir === "rtl" ? "<w:bidi/>" : ""}<w:spacing w:after="200"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="1" name="Logo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="Logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    }
    return new Blob(zip([
      ["[Content_Types].xml", `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>${own ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : ""}<Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${types}"/></Types>`],
      ["_rels/.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
      ["word/document.xml", `${head}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${picture}${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`],
      ...(own ? [["word/_rels/document.xml.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.jpg"/></Relationships>`], ["word/media/logo.jpg", bytes(own.url)]] : []),
    ]), { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }

  // The browser shapes the Arabic, so each page is drawn first and then put in the PDF at 200 dots an inch.
  const W = 1654, H = 2339, EDGE = 158, INK = { h1: [50, 800, 30], h2: [36, 600, 12], p: [30, 400, 26], small: [24, 400, 26] };
  async function pdf(paper) {
    const family = '"SD Text", "SD Arabic", Arial, sans-serif', pages = [];
    await Promise.all(["400", "600"].flatMap((w) => [document.fonts.load(`${w} 30px "SD Text"`, "a"), document.fonts.load(`${w} 30px "SD Arabic"`, "ع")]));
    let pen = null, y = 0;
    const open = () => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [W, H];
      pen = canvas.getContext("2d");
      pen.fillStyle = "#fff";
      pen.fillRect(0, 0, W, H);
      pages.push(canvas);
      y = EDGE;
    };
    const style = (t) => { const [size, weight] = INK[t]; pen.font = `${weight === 800 ? 600 : weight} ${size}px ${family}`; return size * 1.6; };
    const lines = (block, width) => {
      style(block.t);
      const out = [];
      for (const line of words(block.x).split("\n")) {
        let now = "";
        for (let word of line.split(/\s+/)) {
          while (pen.measureText(word).width > width) { let n = word.length - 1; while (n > 1 && pen.measureText(word.slice(0, n)).width > width) n--; if (now) out.push(now); now = ""; out.push(word.slice(0, n)); word = word.slice(n); }
          const longer = now ? `${now} ${word}` : word;
          if (now && pen.measureText(longer).width > width) { out.push(now); now = word; } else now = longer;
        }
        out.push(now);
      }
      return out;
    };
    const write = (text, t, dir, x, width) => {
      const step = style(t);
      pen.fillStyle = t === "small" ? "#666" : "#111";
      pen.direction = dir;
      pen.textAlign = dir === "rtl" ? "right" : "left";
      pen.textBaseline = "middle";
      pen.fillText(text, dir === "rtl" ? x + width : x, y + step / 2);
      y += step;
    };
    const tall = (blocks, width) => blocks.reduce((n, b) => n + lines(b, width).length * style(b.t) + INK[b.t][2], 0);
    open();
    const own = logo();
    if (own) {
      const image = Object.assign(new Image(), { src: own.url }), [w, h] = fit(own, 130, 480);
      try { await image.decode(); pen.drawImage(image, paper.dir === "rtl" ? W - EDGE - w : EDGE, y, w, h); y += h + 50; } catch { /* the page is fine without it */ }
    }
    for (const block of paper.blocks) {
      if (block.pair) {
        const width = (W - EDGE * 2 - 70) / 2, height = Math.max(...block.pair.map((s) => tall(s, width)));
        if (y + height > H - EDGE && y > EDGE) open();
        const top = y;
        let low = y;
        block.pair.forEach((side, i) => {
          y = top;
          for (const b of side) { for (const line of lines(b, width)) write(line, b.t, block.dirs[i], EDGE + i * (width + 70), width); y += INK[b.t][2]; }
          low = Math.max(low, y);
        });
        y = low + 14;
        continue;
      }
      const width = W - EDGE * 2, all = lines(block, width), step = style(block.t), heading = block.t[0] === "h";
      if (heading && y > EDGE) y += 16;
      if (heading && y + step * 3 > H - EDGE) open();
      for (const line of all) { if (y + step > H - EDGE) open(); write(line, block.t, block.dir || paper.dir, EDGE, width); }
      y += INK[block.t][2];
    }
    if (pages.length > 1) pages.forEach((canvas, i) => {  // a page number, once it is known how many there are
      const foot = canvas.getContext("2d");
      Object.assign(foot, { font: `400 22px ${family}`, fillStyle: "#666", textAlign: "center", textBaseline: "middle", direction: "ltr" });
      foot.fillText(`${i + 1} / ${pages.length}`, W / 2, H - EDGE / 2);
    });
    const coder = new TextEncoder(), parts = [], places = [];
    let at = 0;
    const put = (p) => { const bytes = typeof p === "string" ? coder.encode(p) : p; parts.push(bytes); at += bytes.length; };
    const thing = (n, head, body) => { places[n] = at; put(`${n} 0 obj\n${head}\n`); if (body) { put("stream\n"); put(body); put("\nendstream\n"); } put("endobj\n"); };
    put("%PDF-1.4\n");
    thing(1, "<< /Type /Catalog /Pages 2 0 R >>");
    thing(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
    for (const [i, canvas] of pages.entries()) {
      const n = 3 + i * 3, draw = coder.encode("q 595.28 0 0 841.89 0 0 cm /P Do Q"), image = new Uint8Array(await (await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.92))).arrayBuffer());
      thing(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${n + 1} 0 R /Resources << /XObject << /P ${n + 2} 0 R >> >> >>`);
      thing(n + 1, `<< /Length ${draw.length} >>`, draw);
      thing(n + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image);
    }
    const start = at;
    put(`xref\n0 ${places.length}\n0000000000 65535 f \n${places.slice(1).map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${places.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }

  function give(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  function sheet(paper) {
    const page = document.createElement("div");
    page.id = "printout";
    const own = logo();
    if (own) { const image = Object.assign(new Image(), { src: own.url, alt: "" }); [image.width, image.height] = fit(own, 55, 200); page.append(image); }
    const add = (box, blocks, dir) => { for (const b of blocks) { const n = document.createElement({ h1: "h1", h2: "h2", p: "p", small: "small" }[b.t]); n.textContent = words(b.x); n.dir = b.dir || dir; box.append(n); } };
    for (const b of paper.blocks) {
      if (!b.pair) { add(page, [b], paper.dir); continue; }
      const row = document.createElement("section");
      b.pair.forEach((side, i) => { const box = document.createElement("div"); add(box, side, b.dirs[i]); row.append(box); });
      page.append(row);
    }
    document.body.append(page);
    document.body.classList.add("printing");
    addEventListener("afterprint", () => { page.remove(); document.body.classList.remove("printing"); }, { once: true });
    print();
  }

  // Saving needs an account. Without one this opens the page that explains it, and nothing is lost: the tool stays open.
  async function store(name, make, tell) {
    const paper = await make(), head = paper.blocks.find((b) => b.t === "h1"), about = asText(paper).match(/^(?:Subject|الموضوع): (.+)$/m);
    const reply = await fetch("/api/account/items", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "paper", title: (head ? words(head.x) : about ? about[1] : name.charAt(0).toUpperCase() + name.slice(1)).slice(0, 180), body: JSON.stringify(paper) }) });
    if (reply.status === 401) { open(`${arabic ? "/ar" : ""}/account`, "_blank", "noopener"); return; }
    if (!reply.ok) throw new Error();
    tell(say("Saved", "حُفظ"));
  }

  // make() is asked for the document each time, so the file always holds what is on the page now.
  function menu(slot, name, make, extras = [], keep = true) {
    const box = document.createElement("details"), label = document.createElement("summary"), list = document.createElement("div");
    box.className = "get";
    label.className = slot.dataset.look || "main";
    label.textContent = say("Download", "تنزيل");
    const tell = (text) => { label.textContent = text; setTimeout(() => { label.textContent = say("Download", "تنزيل"); }, 1800); };
    const jobs = [[say("Word", "Word"), async () => give(docx(await make()), `${name}.docx`)], ["PDF", async () => give(await pdf(await make()), `${name}.pdf`)], ...extras,
      [say("Plain text", "نص عادي"), async () => give(new Blob(["\ufeff", asText(await make())], { type: "text/plain" }), `${name}.txt`)],
      [say("Copy the text", "نسخ النص"), async () => { await navigator.clipboard.writeText(asText(await make())); tell(say("Copied", "تم النسخ")); }], [say("Print", "طباعة"), async () => sheet(await make())]];
    if (keep && document.body.dataset.account) jobs.push([say("Save to my account", "احفظ في حسابي"), () => store(name, make, tell)]);
    list.append(...jobs.map(([text, run]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.onclick = async () => { box.open = false; label.focus(); try { await run(); } catch { tell(say("That did not work", "لم ينجح ذلك")); } };
      return button;
    }));
    box.append(label, list);
    // Near the edge of a phone the list opens towards the middle instead.
    box.addEventListener("toggle", () => { list.classList.remove("flip"); const r = list.getBoundingClientRect(); if (box.open && (r.right > innerWidth - 8 || r.left < 8)) list.classList.add("flip"); });
    addEventListener("click", (event) => { if (!box.contains(event.target)) box.open = false; });
    box.addEventListener("keydown", (event) => { if (event.key === "Escape" && box.open) { box.open = false; label.focus(); } });
    slot.replaceWith(box);
    return box;
  }
  return { menu, plain, docx, pdf, give, asText };
})();
if (typeof module !== "undefined") module.exports = Paper;
