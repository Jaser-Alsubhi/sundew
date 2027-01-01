// The button opens the panel for the page you are on. Nothing is read before you click.
const SITE = "https://sundew.onrender.com";

chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.setOptions({ tabId: tab.id, path: `panel.html?tab=${tab.id}`, enabled: true });
  chrome.sidePanel.open({ tabId: tab.id });
});
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "link", title: "Check this link with Sundew", contexts: ["link"] });
});
chrome.contextMenus.onClicked.addListener((info) => {
  if (/^https?:/.test(info.linkUrl || "")) chrome.tabs.create({ url: `${SITE}/policy?check=${encodeURIComponent(info.linkUrl)}` });
});
