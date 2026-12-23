import {
  getClipBoxHomeUrl,
  getSettings,
  normalizeApiUrl,
  saveSettings,
  testConnection,
} from "../shared/api.js";

const els = {
  form: document.getElementById("optionsForm"),
  apiUrl: document.getElementById("apiUrl"),
  apiToken: document.getElementById("apiToken"),
  toggleToken: document.getElementById("toggleToken"),
  saveBtn: document.getElementById("saveBtn"),
  testOnlyBtn: document.getElementById("testOnlyBtn"),
  statusBanner: document.getElementById("statusBanner"),
  openClipBoxBtn: document.getElementById("openClipBoxBtn"),
  openShortcutsBtn: document.getElementById("openShortcutsBtn"),
  shortcutStatusRow: document.getElementById("shortcutStatusRow"),
  popupShortcutVal: document.getElementById("popupShortcutVal"),
  quickSaveShortcutVal: document.getElementById("quickSaveShortcutVal"),
};

function showStatus(text, kind = "info") {
  if (!text) {
    els.statusBanner.hidden = true;
    els.statusBanner.textContent = "";
    els.statusBanner.className = "status-banner";
    return;
  }
  els.statusBanner.hidden = false;
  els.statusBanner.textContent = text;
  els.statusBanner.className = `status-banner${kind === "success" ? " is-success" : kind === "error" ? " is-error" : ""}`;
}

for (const input of [els.apiUrl, els.apiToken]) {
  input.addEventListener("input", () => {
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
  });
}

els.apiUrl.addEventListener("blur", () => {
  const val = els.apiUrl.value.trim();
  if (!val) return;
  const normalized = normalizeApiUrl(val);
  if (!normalized) {
    els.apiUrl.setAttribute("aria-invalid", "true");
  } else {
    els.apiUrl.value = normalized;
  }
});

els.toggleToken.addEventListener("click", () => {
  const pressed = els.toggleToken.getAttribute("aria-pressed") === "true";
  const next = !pressed;
  els.apiToken.type = next ? "text" : "password";
  els.toggleToken.setAttribute("aria-pressed", String(next));
  els.toggleToken.textContent = next ? "隐藏" : "显示";
});

els.openClipBoxBtn.addEventListener("click", async () => {
  const { apiUrl } = await getSettings();
  const home = getClipBoxHomeUrl(apiUrl);
  if (home) {
    await chrome.tabs.create({ url: home });
  }
});

els.openShortcutsBtn.addEventListener("click", async () => {
  if (/firefox/i.test(navigator.userAgent)) {
    showStatus(
      "Firefox 浏览器请手动打开 about:addons → 点击右上角齿轮 → 选择「管理扩展快捷键」进行修改。",
      "info"
    );
    return;
  }
  await chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
});

function splitShortcutKeys(raw) {
  const value = String(raw || "").trim();
  if (!value) return [];
  if (value.includes("+")) {
    return value
      .split("+")
      .map((part) => part.trim())
      .filter(Boolean);
  }
  const match = value.match(/^([⌘⌥⇧⌃]+)(.+)$/);
  if (!match) return [value];
  return [...match[1], match[2]];
}

function renderShortcutKeys(container, rawShortcut) {
  container.textContent = "";
  const keys = splitShortcutKeys(rawShortcut);
  if (keys.length === 0) {
    const badge = document.createElement("span");
    badge.className = "shortcut-unbound";
    badge.textContent = "未设置";
    container.appendChild(badge);
    return;
  }

  keys.forEach((key, index) => {
    if (index > 0) {
      container.appendChild(document.createTextNode("+"));
    }
    const kbd = document.createElement("kbd");
    kbd.textContent = key;
    container.appendChild(kbd);
  });
}

async function refreshShortcutStatus() {
  if (!chrome.commands?.getAll) return;
  try {
    const commands = await chrome.commands.getAll();
    const popupCmd = commands.find((c) => c.name === "_execute_action");
    const quickCmd = commands.find((c) => c.name === "quick-save-page");

    renderShortcutKeys(els.popupShortcutVal, popupCmd?.shortcut || "");
    renderShortcutKeys(els.quickSaveShortcutVal, quickCmd?.shortcut || "");
    els.shortcutStatusRow.hidden = false;
  } catch {
    // ignore if browser restricts commands query
  }
}

function validateInputs() {
  const normalizedUrl = normalizeApiUrl(els.apiUrl.value);
  const token = els.apiToken.value.trim();
  if (!normalizedUrl) {
    els.apiUrl.setAttribute("aria-invalid", "true");
    els.apiUrl.focus();
    showStatus("请输入有效的 API_URL（如 https://你的域名/api/collect）", "error");
    return null;
  }
  if (token.length < 16) {
    els.apiToken.setAttribute("aria-invalid", "true");
    els.apiToken.focus();
    showStatus("请输入至少 16 位的 API_TOKEN", "error");
    return null;
  }
  return { normalizedUrl, token };
}

els.testOnlyBtn.addEventListener("click", async () => {
  const valid = validateInputs();
  if (!valid) return;

  els.testOnlyBtn.disabled = true;
  els.saveBtn.disabled = true;
  showStatus("正在测试连接...");

  try {
    const res = await testConnection(valid.normalizedUrl, valid.token);
    els.apiUrl.value = res.apiUrl;
    showStatus(`连接正常（ClipBox v${res.version}）`, "success");
  } catch (err) {
    showStatus(err?.message || "连接测试失败", "error");
  } finally {
    els.testOnlyBtn.disabled = false;
    els.saveBtn.disabled = false;
  }
});

els.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const valid = validateInputs();
  if (!valid) return;

  els.saveBtn.disabled = true;
  els.testOnlyBtn.disabled = true;
  showStatus("正在验证并保存配置...");

  try {
    const res = await testConnection(valid.normalizedUrl, valid.token);
    const saved = await saveSettings({
      apiUrl: res.apiUrl,
      apiToken: valid.token,
    });
    els.apiUrl.value = saved.apiUrl;
    els.openClipBoxBtn.hidden = !getClipBoxHomeUrl(saved.apiUrl);
    showStatus(`已保存并连接成功（ClipBox v${res.version}）`, "success");
  } catch (err) {
    showStatus(err?.message || "保存失败，请检查地址与令牌", "error");
  } finally {
    els.saveBtn.disabled = false;
    els.testOnlyBtn.disabled = false;
  }
});

async function initOptions() {
  const { apiUrl, apiToken } = await getSettings();
  if (apiUrl) els.apiUrl.value = apiUrl;
  if (apiToken) els.apiToken.value = apiToken;
  els.openClipBoxBtn.hidden = !getClipBoxHomeUrl(apiUrl);
  await refreshShortcutStatus();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    refreshShortcutStatus();
  }
});

initOptions();
