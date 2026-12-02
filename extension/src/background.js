chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "notify" && sender.tab) {
    chrome.notifications.create(`${sender.tab.id}:${msg.id}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: msg.title,
      message: msg.message,
    });
  }
});

chrome.notifications.onClicked.addListener(async (id) => {
  const tabId = Number(id.split(":")[0]);
  try {
    const tab = await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } catch {
    // aba já foi fechada
  }
  chrome.notifications.clear(id);
});

// Abre o link do "Proceed with test" em guia nova (como o botão nativo faz). Só http(s).
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "open" && sender.tab) {
    try {
      if (/^https?:$/.test(new URL(msg.url).protocol)) chrome.tabs.create({ url: msg.url, openerTabId: sender.tab.id });
    } catch {
      // URL inválida: ignora
    }
  }
});
