const STORAGE_KEYS = ["apiUrl", "apiToken"];

export function normalizeApiUrl(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    if (!cleanPath || cleanPath === "") {
      parsed.pathname = "/api/collect";
    } else if (cleanPath === "/api") {
      parsed.pathname = "/api/collect";
    } else {
      parsed.pathname = cleanPath;
    }
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function getClipBoxHomeUrl(apiUrl) {
  const normalized = normalizeApiUrl(apiUrl);
  if (!normalized) return "";
  try {
    const parsed = new URL(normalized);
    return `${parsed.origin}/`;
  } catch {
    return "";
  }
}

export async function getSettings() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS);
  return {
    apiUrl: normalizeApiUrl(stored.apiUrl || ""),
    apiToken: String(stored.apiToken || "").trim(),
  };
}

export async function saveSettings({ apiUrl, apiToken }) {
  const normalizedUrl = normalizeApiUrl(apiUrl);
  const cleanToken = String(apiToken ?? "").trim();
  await chrome.storage.local.set({
    apiUrl: normalizedUrl,
    apiToken: cleanToken,
  });
  await chrome.storage.local.remove("setupDraft");
  return { apiUrl: normalizedUrl, apiToken: cleanToken };
}

export async function testConnection(rawApiUrl, rawApiToken) {
  const apiUrl = normalizeApiUrl(rawApiUrl);
  const apiToken = String(rawApiToken ?? "").trim();
  if (!apiUrl) {
    throw new Error("请输入有效的 API_URL（如 https://你的域名/api/collect）");
  }
  if (apiToken.length < 16) {
    throw new Error("API_TOKEN 长度至少需要 16 位");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(apiUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        Accept: "application/json",
      },
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error("API_TOKEN 验证失败，请检查令牌是否与 ClipBox 后台一致");
    }
    if (!res.ok) {
      throw new Error(`连接失败（HTTP ${res.status}），请确认地址和 ClipBox 版本`);
    }
    const data = await res.json().catch(() => ({}));
    return {
      ok: true,
      version: data?.version || "1.0.0",
      apiUrl,
    };
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error("连接超时，请检查域名是否可正常访问");
    }
    if (err instanceof TypeError) {
      throw new Error("无法连接到该地址，请检查域名拼写及 ClipBox 是否已更新支持插件跨域");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function collectToClipBox(payload) {
  const { apiUrl, apiToken } = await getSettings();
  if (!apiUrl || !apiToken) {
    const err = new Error("请先配置 ClipBox 的 API_URL 与 API_TOKEN");
    err.code = "MISSING_CONFIG";
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiToken}`,
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error("API_TOKEN 无效或已过期，请在设置中更新令牌");
      }
      throw new Error(data?.error || `保存失败（HTTP ${res.status}）`);
    }
    return data;
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error("请求超时，请稍后重试");
    }
    if (err instanceof TypeError) {
      throw new Error("网络请求失败，请检查 ClipBox 地址是否可访问");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function detectPlatformInfo(rawUrl) {
  if (!rawUrl) return { id: "text", label: "纯文本" };
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host.includes("mp.weixin.qq.com") || host.includes("weixin.qq.com")) {
      return { id: "wechat", label: "公众号" };
    }
    if (host.includes("xiaohongshu.com") || host.includes("xhslink.com")) {
      return { id: "xhs", label: "小红书" };
    }
    if (host.includes("zhihu.com")) {
      return { id: "zhihu", label: "知乎" };
    }
    if (host === "x.com" || host.endsWith(".x.com") || host.includes("twitter.com")) {
      return { id: "x", label: "X 推文" };
    }
    if (host.includes("douyin.com") || host.includes("iesdouyin.com")) {
      return { id: "douyin", label: "抖音" };
    }
    if (host.includes("bilibili.com") || host.includes("b23.tv")) {
      return { id: "bilibili", label: "B 站" };
    }
    return { id: "web", label: "普通网页" };
  } catch {
    return { id: "web", label: "普通网页" };
  }
}
