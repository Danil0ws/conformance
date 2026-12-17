// Roda em todas as páginas da suite (document_start): aplica o modo escuro salvo.
(function (root) {
  const CH = (root.CH = root.CH || {});
  const KEY = "ch:dark";
  const html = root.document.documentElement;
  const subs = [];
  let on = false;

  function apply(v) {
    on = !!v;
    html.classList.toggle("ch-dark", on);
    // Bootstrap 5.3 já escurece cards, formulários, modais e dropdowns com data-bs-theme.
    if (on) html.setAttribute("data-bs-theme", "dark");
    else if (html.getAttribute("data-bs-theme") === "dark") html.removeAttribute("data-bs-theme");
    subs.forEach((f) => f(on));
  }

  CH.theme = {
    get: () => on,
    set(v) {
      apply(v);
      chrome.storage.local.set({ [KEY]: on });
    },
    onChange: (f) => (subs.push(f), f(on)),
  };

  // Tema dark por padrão; só volta ao claro se o usuário tiver escolhido explicitamente.
  chrome.storage.local.get(KEY, (o) => apply(o[KEY] ?? true));
  chrome.storage.onChanged.addListener((c, area) => area === "local" && c[KEY] && apply(c[KEY].newValue));

  // Páginas sem o painel (índice, plano, tokens): botão flutuante.
  if (!/log-detail\.html$/.test(root.location.pathname)) {
    root.document.addEventListener("DOMContentLoaded", () => {
      const b = root.document.createElement("button");
      b.className = "ch-theme-fab";
      b.type = "button";
      b.addEventListener("click", () => CH.theme.set(!on));
      CH.theme.onChange((v) => {
        b.textContent = v ? `☀ ${CH.t("themeLight")}` : `☾ ${CH.t("themeDark")}`;
        b.title = CH.t(v ? "themeToLight" : "themeToDark");
      });
      root.document.body.append(b);
    });
  }
})(globalThis);
