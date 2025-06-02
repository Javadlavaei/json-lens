const enabledEl = document.getElementById("enabled");
const themeEl = document.getElementById("theme");

chrome.storage.local.get({ enabled: true, theme: "dark" }, (cfg) => {
  enabledEl.checked = cfg.enabled;
  themeEl.value = cfg.theme;
});

enabledEl.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: enabledEl.checked });
});

themeEl.addEventListener("change", () => {
  chrome.storage.local.set({ theme: themeEl.value });
});
