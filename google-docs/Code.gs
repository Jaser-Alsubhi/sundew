// Sundew inside Google Docs: a side panel that checks the open contract against Saudi law and marks each finding in the text.
const SITE = 'https://sundew.onrender.com';

function onOpen() {
  DocumentApp.getUi().createAddonMenu().addItem('Check this contract', 'openPanel').addToUi();
}

function onInstall() { onOpen(); }

function openPanel() {
  DocumentApp.getUi().showSidebar(HtmlService.createHtmlOutputFromFile('Panel').setTitle('Sundew'));
}

// Runs when the button is pressed, and never before it. Only the text of the open document is sent.
function check() {
  const text = DocumentApp.getActiveDocument().getBody().getText();
  if (text.trim().split(/\s+/).length < 8) throw new Error('There is not enough text in this document.');
  const reply = UrlFetchApp.fetch(SITE + '/api/library/review', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ text: text.slice(0, 60000) }), muteHttpExceptions: true });
  const data = JSON.parse(reply.getContentText());
  if (reply.getResponseCode() !== 200) throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Try again.');
  return data.points.map(function (p) { return { kind: p.kind, title: p.title, why: p.why, quote: p.quote, law: p.law_title ? p.law_title + '، ' + p.article : '', instead: p.instead || '' }; });
}

function find(quote) {
  const words = quote.trim().split(/\s+/).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('\\s+');
  return DocumentApp.getActiveDocument().getBody().findText(words);
}

function show(quote) {
  const hit = find(quote);
  if (!hit) return false;
  const doc = DocumentApp.getActiveDocument();
  doc.setSelection(doc.newRange().addElement(hit.getElement().asText(), hit.getStartOffset(), hit.getEndOffsetInclusive()).build());
  return true;
}

// Puts the lawful wording in place of the sentence. Google's own undo brings the old one back.
function replace(quote, instead) {
  const hit = find(quote);
  if (!hit) return false;
  const text = hit.getElement().asText(), at = hit.getStartOffset();
  text.deleteText(at, hit.getEndOffsetInclusive());
  text.insertText(at, instead);
  text.setBackgroundColor(at, at + instead.length - 1, '#e6efb4');
  return true;
}
