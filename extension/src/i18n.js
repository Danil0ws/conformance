// Textos vêm de _locales/ (idioma do navegador; sem tradução cai em en).
(function (root) {
  const CH = (root.CH = root.CH || {});
  CH.t = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || key;
})(globalThis);
