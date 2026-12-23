import { collectToClipBox } from "../shared/api.js";

const MENU_IDS = {
  PAGE: "clipbox-save-page",
  SELECTION: "clipbox-save-selection",
  LINK: "clipbox-save-link",
  IMAGE: "clipbox-save-image",
};

const CLEAR_BADGE_ALARM = "clipbox-clear-badge";

async function recreateContextMenus() {
  await new Promise((resolve) => {
    chrome.contextMenus.removeAll(() => resolve());
  });

  chrome.contextMenus.create({
    id: MENU_IDS.PAGE,
    title: "保存当前网页到 ClipBox",
    contexts: ["page"],
  });

  chrome.contextMenus.create({
    id: MENU_IDS.SELECTION,
    title: "保存选中文字到 ClipBox",
    contexts: ["selection"],
  });

  chrome.contextMenus.create({
    id: MENU_IDS.LINK,
    title: "保存链接到 ClipBox",
    contexts: ["link"],
  });

  chrome.contextMenus.create({
    id: MENU_IDS.IMAGE,
    title: "保存图片链接到 ClipBox",
    contexts: ["image"],
  });
}

async function flashBadge(text, color) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  await chrome.alarms.create(CLEAR_BADGE_ALARM, { delayInMinutes: 0.06 });
}

async function showPageToast(tabId, message, tone = "success") {
  if (!tabId || tabId < 0) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      args: [message, tone],
      func: (msg, kind) => {
        const existing = document.getElementById("__clipbox_ext_toast__");
        if (existing) existing.remove();

        const host = document.createElement("div");
        host.id = "__clipbox_ext_toast__";
        host.setAttribute("role", "status");
        host.setAttribute("aria-live", "polite");

        const isDark = window.matchMedia?.("(prefers-color-scheme: dark)")?.matches;
        const bg = isDark ? "rgba(36, 35, 31, 0.96)" : "rgba(250, 249, 245, 0.96)";
        const fg = isDark ? "#F4F2EC" : "#141413";
        const border =
          kind === "error"
            ? "rgba(194, 65, 53, 0.42)"
            : isDark
              ? "rgba(245, 242, 232, 0.16)"
              : "rgba(20, 20, 19, 0.12)";
        const dotColor = kind === "error" ? "#C24135" : "#529E66";

        Object.assign(host.style, {
          position: "fixed",
          top: "20px",
          right: "20px",
          zIndex: "2147483647",
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          maxWidth: "320px",
          padding: "10px 14px",
          borderRadius: "9999px",
          background: bg,
          color: fg,
          border: `1px solid ${border}`,
          boxShadow: "0 12px 30px rgba(20, 20, 19, 0.16)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
          fontSize: "13px",
          fontWeight: "500",
          lineHeight: "1.35",
          pointerEvents: "none",
          opacity: "0",
          transform: "translateY(-6px)",
          transition: "opacity 160ms ease, transform 160ms ease",
        });

        const dot = document.createElement("span");
        Object.assign(dot.style, {
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          flexShrink: "0",
          background: dotColor,
        });

        const label = document.createElement("span");
        label.textContent = msg;

        host.append(dot, label);
        (document.body || document.documentElement).appendChild(host);

        requestAnimationFrame(() => {
          host.style.opacity = "1";
          host.style.transform = "translateY(0)";
        });

        window.setTimeout(() => {
          host.style.opacity = "0";
          host.style.transform = "translateY(-6px)";
          window.setTimeout(() => host.remove(), 180);
        }, 2300);
      },
    });
  } catch {
    // Restricted pages (chrome://, Web Store, PDF viewer) block script injection; badge still confirms state.
  }
}

async function extractFromTab(tab) {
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
    const extracted = results?.[0]?.result;
    if (extracted && typeof extracted === "object") {
      return {
        url: extracted.url || tab.url,
        title: extracted.title || tab.title || "",
        coverUrl: extracted.coverUrl || "",
        excerpt: extracted.excerpt || "",
        selection: extracted.selection || "",
      };
    }
  } catch {
    // Fallback to tab title & URL when script injection isn't permitted
  }
  return {
    url: tab.url,
    title: tab.title || "",
    coverUrl: "",
    excerpt: "",
    selection: "",
  };
}

async function saveCurrentTabSilently(tab) {
  if (!tab?.url || !/^https?:\/\//i.test(tab.url)) {
    await flashBadge("!", "#C24135");
    return;
  }

  await chrome.action.setBadgeBackgroundColor({ color: "#D97757" });
  await chrome.action.setBadgeText({ text: "..." });

  try {
    const meta = await extractFromTab(tab);
    const payload = {
      url: meta.url,
      title: meta.title || undefined,
      cover_url: meta.coverUrl || undefined,
      excerpt: meta.excerpt || undefined,
      note: meta.selection || undefined,
    };
    const res = await collectToClipBox(payload);
    await flashBadge("✓", "#529E66");
    await showPageToast(
      tab.id,
      res?.duplicate ? "已在 ClipBox 中（已同步最新信息）" : "已保存到 ClipBox",
      "success"
    );
  } catch (err) {
    await flashBadge("!", "#C24135");
    if (err?.code === "MISSING_CONFIG") {
      await showPageToast(tab.id, "请先配置 ClipBox 地址与 API_TOKEN", "error");
      await chrome.runtime.openOptionsPage();
      return;
    }
    await showPageToast(tab.id, err?.message || "保存到 ClipBox 失败", "error");
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await recreateContextMenus();
  } catch (err) {
    console.error("Failed to create ClipBox context menus:", err);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === CLEAR_BADGE_ALARM) {
    await chrome.action.setBadgeText({ text: "" });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "quick-save-page") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    await saveCurrentTabSilently(tab);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const tabId = tab?.id;
  await chrome.action.setBadgeBackgroundColor({ color: "#D97757" });
  await chrome.action.setBadgeText({ text: "..." });

  try {
    let payload = null;

    if (info.menuItemId === MENU_IDS.PAGE) {
      await saveCurrentTabSilently(tab);
      return;
    }

    if (info.menuItemId === MENU_IDS.SELECTION) {
      const selected = String(info.selectionText || "").trim();
      const pageUrl = /^https?:\/\//i.test(info.pageUrl || tab?.url || "")
        ? info.pageUrl || tab.url
        : "";
      payload = {
        text: selected,
        title: selected.slice(0, 60) || tab?.title || "网页摘录",
        note: pageUrl ? `来源：${tab?.title || pageUrl}\n${pageUrl}` : undefined,
      };
    } else if (info.menuItemId === MENU_IDS.LINK) {
      const linkUrl = String(info.linkUrl || "").trim();
      if (!/^https?:\/\//i.test(linkUrl)) {
        throw new Error("仅支持保存 http/https 链接");
      }
      payload = {
        url: linkUrl,
        title: String(info.selectionText || "").trim() || undefined,
        note: tab?.title ? `来自页面：${tab.title}` : undefined,
      };
    } else if (info.menuItemId === MENU_IDS.IMAGE) {
      const srcUrl = String(info.srcUrl || "").trim();
      if (!/^https?:\/\//i.test(srcUrl)) {
        throw new Error("该图片不是可直接保存的网络地址，请使用弹窗内的「截屏保存」");
      }
      const pageUrl = /^https?:\/\//i.test(info.pageUrl || tab?.url || "")
        ? info.pageUrl || tab.url
        : srcUrl;
      payload = {
        url: pageUrl,
        title: tab?.title ? `${tab.title}（图片）` : "网页图片收藏",
        cover_url: srcUrl,
        note: pageUrl !== srcUrl ? `原图地址：${srcUrl}` : undefined,
      };
    }

    if (!payload) {
      await chrome.action.setBadgeText({ text: "" });
      return;
    }

    const res = await collectToClipBox(payload);
    await flashBadge("✓", "#529E66");
    await showPageToast(
      tabId,
      res?.duplicate ? "已在 ClipBox 中" : "已保存到 ClipBox",
      "success"
    );
  } catch (err) {
    await flashBadge("!", "#C24135");
    if (err?.code === "MISSING_CONFIG") {
      await showPageToast(tabId, "请先配置 ClipBox 地址与 API_TOKEN", "error");
      await chrome.runtime.openOptionsPage();
      return;
    }
    await showPageToast(tabId, err?.message || "保存失败", "error");
  }
});
