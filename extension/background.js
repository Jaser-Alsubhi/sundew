// One click sends the address of the page to Sundew. A link can be checked from its right-click menu. Nothing runs until you click.
const SITE = "https://sundew.onrender.com";
const website = (url) => /^https?:/.test(url || "");

chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.create({ url: website(tab.url) ? `${SITE}/policy?check=${encodeURIComponent(tab.url)}` : SITE });
});
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "link", title: "Check this link with Sundew", contexts: ["link"] });
});
chrome.contextMenus.onClicked.addListener((info) => {
  if (website(info.linkUrl)) chrome.tabs.create({ url: `${SITE}/policy?check=${encodeURIComponent(info.linkUrl)}` });
});
