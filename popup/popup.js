import {
  collectToClipBox,
  detectPlatformInfo,
  getClipBoxHomeUrl,
  getSettings,
  normalizeApiUrl,
  saveSettings,
  testConnection,
} from "../shared/api.js";

const els = {
  openHomeBtn: document.getElementById("openHomeBtn"),
  toggleSetupBtn: document.getElementById("toggleSetupBtn"),
  setupSection: document.getElementById("setupSection"),
  collectSection: document.getElementById("collectSection"),
  setupForm: document.getElementById("setupForm"),
  apiUrlInput: document.getElementById("apiUrlInput"),
  apiTokenInput: document.getElementById("apiTokenInput"),
  toggleTokenBtn: document.getElementById("toggleTokenBtn"),
  saveConfigBtn: document.getElementById("saveConfigBtn"),
  cancelSetupBtn: document.getElementById("cancelSetupBtn"),
  openFullOptionsBtn: document.getElementById("openFullOptionsBtn"),
  platformBadge: document.getElementById("platformBadge"),
  urlPreview: document.getElementById("urlPreview"),
  coverCard: document.getElementById("coverCard"),
  coverImg: document.getElementById("coverImg"),
  removeCoverBtn: document.getElementById("removeCoverBtn"),
  collectForm: document.getElementById("collectForm"),
  titleInput: document.getElementById("titleInput"),
  tagsInput: document.getElementById("tagsInput"),
  noteInput: document.getElementById("noteInput"),
  savePageBtn: document.getElementById("savePageBtn"),
  captureScreenBtn: document.getElementById("captureScreenBtn"),
  statusBox: document.getElementById("statusBox"),
};

let activeTab = null;
let extractedMeta = {
  url: "",
  title: "",
  coverUrl: "",
  excerpt: "",
  selection: "",
};
let hasSavedConfig = false;

function setStatus(message, kind = "info") {
  if (!message) {
    els.statusBox.hidden = true;
    els.statusBox.textContent = "";
    els.statusBox.className = "status-box";
    return;
  }
  els.statusBox.hidden = false;
  els.statusBox.textContent = message;
  els.statusBox.className = `status-box${kind === "success" ? " is-success" : kind === "error" ? " is-error" : ""}`;
}

function showView(viewName) {
  const isSetup = viewName === "setup";
  els.setupSection.hidden = !isSetup;
  els.collectSection.hidden = isSetup;
  els.toggleSetupBtn.setAttribute("aria-expanded", String(isSetup));
  els.cancelSetupBtn.hidden = !hasSavedConfig;
  setStatus("");
}

function parseTags(raw) {
  return String(raw || "")
    .split(/[,，\s]+/)
    .map((t) => t.replace(/^#/, "").trim())
    .filter(Boolean)
    .slice(0, 8);
}

async function extractActiveTabMeta(tab) {
  if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
    return {
      url: /^https?:\/\//i.test(tab?.url || "") ? tab.url : "",
      title: tab?.title || "",
      coverUrl: "",
      excerpt: "",
      selection: "",
    };
  }
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content/extract.js"],
    });
    const res = results?.[0]?.result;
    if (res && typeof res === "object") {
      return {
        url: res.url || tab.url,
        title: res.title || tab.title || "",
        coverUrl: res.coverUrl || "",
        excerpt: res.excerpt || "",
        selection: res.selection || "",
      };
    }
  } catch {
    // Restricted pages fall back to tab metadata
  }
  return {
    url: tab.url,
    title: tab.title || "",
    coverUrl: "",
    excerpt: "",
    selection: "",
  };
}

function renderExtractedMeta(meta) {
  const info = detectPlatformInfo(meta.url);
  els.platformBadge.textContent = info.label;

  if (meta.url) {
    try {
      const u = new URL(meta.url);
      els.urlPreview.textContent = `${u.hostname}${u.pathname === "/" ? "" : u.pathname}`;
      els.urlPreview.title = meta.url;
    } catch {
      els.urlPreview.textContent = meta.url;
    }
  } else {
    els.platformBadge.textContent = "浏览器内置页";
    els.urlPreview.textContent = "当前标签页不支持保存链接";
  }

  els.titleInput.value = meta.title || "";
  if (meta.selection) {
    els.noteInput.value = meta.selection;
  }

  if (meta.coverUrl) {
    els.coverImg.src = meta.coverUrl;
    els.coverCard.hidden = false;
  } else {
    els.coverCard.hidden = true;
  }
}

function estimateDataUrlBytes(dataUrl) {
  const commaIdx = dataUrl.indexOf(",");
  const b64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.ceil((b64Len * 3) / 4);
}

async function compressScreenshotDataUrl(rawPngDataUrl) {
  const MAX_TARGET_BYTES = 850 * 1024;

  // If lossless Retina PNG is already compact (e.g. text/code/article pages), preserve 100% lossless pixels
  if (estimateDataUrlBytes(rawPngDataUrl) <= 780 * 1024) {
    return rawPngDataUrl;
  }

  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("读取截图画面失败"));
    img.src = rawPngDataUrl;
  });

  // Progressive high-DPI tiers: q >= 0.90 keeps 4:4:4 full chroma in Chromium so UI & Chinese text stay razor-sharp
  const tiers = [
    { maxWidth: 2880, quality: 0.92 },
    { maxWidth: 2560, quality: 0.92 },
    { maxWidth: 2560, quality: 0.86 },
    { maxWidth: 2240, quality: 0.85 },
    { maxWidth: 1920, quality: 0.82 },
    { maxWidth: 1600, quality: 0.78 },
  ];

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let lastRenderedWidth = 0;
  let output = "";

  for (const tier of tiers) {
    const scale = img.naturalWidth > tier.maxWidth ? tier.maxWidth / img.naturalWidth : 1;
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    if (targetW !== lastRenderedWidth) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, targetW, targetH);
      lastRenderedWidth = targetW;
    }

    output = canvas.toDataURL("image/jpeg", tier.quality);
    if (estimateDataUrlBytes(output) <= MAX_TARGET_BYTES) {
      return output;
    }
  }

  return output;
}

function setCollectButtonsDisabled(disabled) {
  els.savePageBtn.disabled = disabled;
  els.captureScreenBtn.disabled = disabled;
}

async function persistSetupDraft(editing = true) {
  await chrome.storage.local.set({
    setupDraft: {
      apiUrl: els.apiUrlInput.value,
      apiToken: els.apiTokenInput.value,
      editing,
    },
  });
}

async function persistCollectDraft() {
  if (!extractedMeta.url) return;
  await chrome.storage.local.set({
    collectDraft: {
      url: extractedMeta.url,
      title: els.titleInput.value,
      tags: els.tagsInput.value,
      note: els.noteInput.value,
    },
  });
}

// Clear field validation state & auto-save draft while typing so closing popup doesn't lose input
for (const input of [els.apiUrlInput, els.apiTokenInput]) {
  input.addEventListener("input", () => {
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    persistSetupDraft(true);
  });
}

for (const input of [els.titleInput, els.tagsInput, els.noteInput]) {
  input.addEventListener("input", () => {
    persistCollectDraft();
  });
}

els.apiUrlInput.addEventListener("blur", () => {
  const val = els.apiUrlInput.value.trim();
  if (!val) return;
  const normalized = normalizeApiUrl(val);
  if (!normalized) {
    els.apiUrlInput.setAttribute("aria-invalid", "true");
    els.apiUrlInput.setCustomValidity("请输入有效的 http/https 地址");
  } else {
    els.apiUrlInput.value = normalized;
    persistSetupDraft(true);
  }
});

// Accessible token unmask toggle
els.toggleTokenBtn.addEventListener("click", () => {
  const isRevealed = els.toggleTokenBtn.getAttribute("aria-pressed") === "true";
  const nextRevealed = !isRevealed;
  els.apiTokenInput.type = nextRevealed ? "text" : "password";
  els.toggleTokenBtn.setAttribute("aria-pressed", String(nextRevealed));
  els.toggleTokenBtn.textContent = nextRevealed ? "隐藏" : "显示";
});

els.toggleSetupBtn.addEventListener("click", async () => {
  const showingSetup = !els.setupSection.hidden;
  if (showingSetup && hasSavedConfig) {
    await chrome.storage.local.remove("setupDraft");
    showView("collect");
  } else {
    showView("setup");
    await persistSetupDraft(true);
    els.apiUrlInput.focus();
  }
});

els.cancelSetupBtn.addEventListener("click", async () => {
  if (hasSavedConfig) {
    await chrome.storage.local.remove("setupDraft");
    const { apiUrl, apiToken } = await getSettings();
    els.apiUrlInput.value = apiUrl;
    els.apiTokenInput.value = apiToken;
    showView("collect");
  }
});

els.openFullOptionsBtn.addEventListener("click", async () => {
  await chrome.runtime.openOptionsPage();
});

els.openHomeBtn.addEventListener("click", async () => {
  const { apiUrl } = await getSettings();
  const homeUrl = getClipBoxHomeUrl(apiUrl);
  if (homeUrl) {
    await chrome.tabs.create({ url: homeUrl });
    window.close();
  }
});

els.coverImg.addEventListener("error", () => {
  // Some sites hotlink-protect direct preview in extension origin; keep coverUrl for ClipBox proxy or hide broken thumb
  els.coverCard.hidden = true;
});

els.removeCoverBtn.addEventListener("click", () => {
  extractedMeta.coverUrl = "";
  els.coverCard.hidden = true;
});

els.setupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawUrl = els.apiUrlInput.value.trim();
  const rawToken = els.apiTokenInput.value.trim();
  const normalizedUrl = normalizeApiUrl(rawUrl);

  if (!normalizedUrl) {
    els.apiUrlInput.setAttribute("aria-invalid", "true");
    els.apiUrlInput.focus();
    setStatus("请输入有效的 API_URL（如 https://你的域名/api/collect）", "error");
    return;
  }
  if (rawToken.length < 16) {
    els.apiTokenInput.setAttribute("aria-invalid", "true");
    els.apiTokenInput.focus();
    setStatus("请输入至少 16 位的 API_TOKEN", "error");
    return;
  }

  els.saveConfigBtn.disabled = true;
  setStatus("正在验证连接...");

  try {
    const result = await testConnection(normalizedUrl, rawToken);
    const saved = await saveSettings({
      apiUrl: result.apiUrl,
      apiToken: rawToken,
    });
    els.apiUrlInput.value = saved.apiUrl;
    hasSavedConfig = true;
    els.openHomeBtn.hidden = !getClipBoxHomeUrl(saved.apiUrl);
    showView("collect");
    setStatus(`连接成功（ClipBox v${result.version}）`, "success");
  } catch (err) {
    setStatus(err?.message || "连接失败，请检查配置", "error");
  } finally {
    els.saveConfigBtn.disabled = false;
  }
});

els.collectForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!extractedMeta.url) {
    setStatus("当前页面不是普通 http/https 网页，无法保存链接", "error");
    return;
  }

  setCollectButtonsDisabled(true);
  setStatus("正在保存到 ClipBox...");

  try {
    const tags = parseTags(els.tagsInput.value);
    const payload = {
      url: extractedMeta.url,
      title: els.titleInput.value.trim() || undefined,
      note: els.noteInput.value.trim() || undefined,
      tags: tags.length > 0 ? tags : undefined,
      cover_url: extractedMeta.coverUrl || undefined,
      excerpt: extractedMeta.excerpt || undefined,
    };

    const res = await collectToClipBox(payload);
    await chrome.storage.local.remove("collectDraft");
    setStatus(
      res?.duplicate ? "已在 ClipBox 中（已同步更新标题与封面）" : "已保存到 ClipBox，AI 正在后台整理摘要",
      "success"
    );
    window.setTimeout(() => window.close(), 950);
  } catch (err) {
    setStatus(err?.message || "保存失败", "error");
    setCollectButtonsDisabled(false);
  }
});

// IME-safe Cmd/Ctrl+Enter submit in note textarea
els.noteInput.addEventListener("keydown", (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    els.collectForm.requestSubmit();
  }
});

els.captureScreenBtn.addEventListener("click", async () => {
  if (!activeTab || !extractedMeta.url) {
    setStatus("当前标签页不支持网页截屏（请在普通 http/https 页面使用）", "error");
    return;
  }

  setCollectButtonsDisabled(true);
  setStatus("正在截取当前屏幕并压缩上传...");

  try {
    const rawDataUrl = await chrome.tabs.captureVisibleTab(activeTab.windowId, {
      format: "png",
    });
    const compressedDataUrl = await compressScreenshotDataUrl(rawDataUrl);
    const tags = parseTags(els.tagsInput.value);
    const baseNote = els.noteInput.value.trim();
    const noteWithSource = [
      baseNote,
      extractedMeta.url ? `截屏来源：${extractedMeta.url}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    await collectToClipBox({
      image_base64: compressedDataUrl,
      title: els.titleInput.value.trim()
        ? `${els.titleInput.value.trim()}（截屏）`
        : undefined,
      note: noteWithSource || undefined,
      tags: tags.length > 0 ? tags : undefined,
    });
    await chrome.storage.local.remove("collectDraft");

    setStatus("截屏已保存到 ClipBox，AI 正在识别画面内容", "success");
    window.setTimeout(() => window.close(), 1000);
  } catch (err) {
    setStatus(err?.message || "截屏失败，请重试", "error");
    setCollectButtonsDisabled(false);
  }
});

async function initPopup() {
  const [{ apiUrl, apiToken }, draftStore, tabs] = await Promise.all([
    getSettings(),
    chrome.storage.local.get(["setupDraft", "collectDraft"]),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ]);

  activeTab = tabs?.[0] || null;
  hasSavedConfig = Boolean(apiUrl && apiToken);
  els.openHomeBtn.hidden = !hasSavedConfig || !getClipBoxHomeUrl(apiUrl);

  const setupDraft = draftStore?.setupDraft;
  const restoredUrl = setupDraft?.apiUrl ?? apiUrl ?? "";
  const restoredToken = setupDraft?.apiToken ?? apiToken ?? "";
  if (restoredUrl) els.apiUrlInput.value = restoredUrl;
  if (restoredToken) els.apiTokenInput.value = restoredToken;

  extractedMeta = await extractActiveTabMeta(activeTab);
  renderExtractedMeta(extractedMeta);

  // Restore unsent title/tags/note draft if reopening popup on the exact same page URL
  const collectDraft = draftStore?.collectDraft;
  if (collectDraft && extractedMeta.url && collectDraft.url === extractedMeta.url) {
    if (typeof collectDraft.title === "string" && collectDraft.title) {
      els.titleInput.value = collectDraft.title;
    }
    if (typeof collectDraft.tags === "string" && collectDraft.tags) {
      els.tagsInput.value = collectDraft.tags;
    }
    if (typeof collectDraft.note === "string" && collectDraft.note && !extractedMeta.selection) {
      els.noteInput.value = collectDraft.note;
    }
  }

  if (!extractedMeta.url) {
    els.savePageBtn.disabled = true;
    els.captureScreenBtn.disabled = true;
  }

  if (hasSavedConfig && !setupDraft?.editing) {
    showView("collect");
  } else {
    showView("setup");
    if (els.apiUrlInput.value.trim() && !els.apiTokenInput.value.trim()) {
      els.apiTokenInput.focus();
    } else {
      els.apiUrlInput.focus();
    }
  }
}

initPopup();
