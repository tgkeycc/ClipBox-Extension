(() => {
  function getMeta(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const val = (el?.getAttribute("content") || "").trim();
      if (val) return val;
    }
    return "";
  }

  function toAbsHttpUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
      return "";
    }
    try {
      const normalized = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
      const abs = new URL(normalized, location.href);
      if (abs.protocol !== "http:" && abs.protocol !== "https:") return "";
      if (abs.protocol === "http:" && abs.hostname.endsWith(".hdslb.com")) {
        abs.protocol = "https:";
      }
      return abs.toString();
    } catch {
      return "";
    }
  }

  function cleanText(str, maxLen = 2200) {
    return String(str || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim()
      .slice(0, maxLen);
  }

  function getText(selector) {
    const el = document.querySelector(selector);
    return el ? cleanText(el.innerText || el.textContent || "", 1800) : "";
  }

  function stripBiliImageResize(url) {
    if (!url) return "";
    return url.replace(/@[0-9A-Za-z_.-]+\.(?:webp|avif|jpg|jpeg|png)$/i, "");
  }

  function findLargestArticleImage(rootSelector) {
    const root = (rootSelector && document.querySelector(rootSelector)) || document;
    const imgs = Array.from(root.querySelectorAll("img"));
    let bestUrl = "";
    let bestArea = 0;

    for (const img of imgs) {
      if (
        img.classList.contains("avatar") ||
        img.classList.contains("emoji") ||
        img.closest("nav, header, footer")
      ) {
        continue;
      }
      const src =
        img.currentSrc ||
        img.getAttribute("src") ||
        img.getAttribute("data-src") ||
        "";
      const abs = toAbsHttpUrl(src);
      if (!abs || /\.svg(?:$|\?)/i.test(abs)) continue;
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (w > 0 && h > 0 && (w < 160 || h < 100)) continue;
      const area = (w || 300) * (h || 200);
      if (area > bestArea) {
        bestArea = area;
        bestUrl = abs;
      }
    }
    return bestUrl;
  }

  const host = location.hostname.toLowerCase();
  const selection = cleanText(window.getSelection?.()?.toString() || "", 1200);

  let title = "";
  let coverUrl = "";
  let excerpt = "";

  // 1. Bilibili (bilibili.com)
  if (host.includes("bilibili.com")) {
    const h1 =
      document.querySelector("h1.video-title") ||
      document.querySelector(".video-info-title h1") ||
      document.querySelector("h1");
    title =
      cleanText(h1?.getAttribute("title") || h1?.textContent || "", 200) ||
      getMeta(['meta[property="og:title"]', 'meta[name="title"]']) ||
      document.title;
    title = title.replace(/_哔哩哔哩_bilibili$/i, "").replace(/ - 哔哩哔哩$/i, "").trim();

    const rawCover =
      getMeta(['meta[property="og:image"]', 'meta[itemprop="image"]']) ||
      findLargestArticleImage(".bpx-player-video-area");
    coverUrl = stripBiliImageResize(toAbsHttpUrl(rawCover));

    const upName =
      getText(".up-name") ||
      getMeta(['meta[name="author"]']);
    const desc =
      getText(".desc-info-text") ||
      getText("#v_desc") ||
      getMeta(['meta[name="description"]', 'meta[property="og:description"]']);
    excerpt = cleanText(
      [upName ? `UP主：${upName}` : "", desc ? `简介：${desc}` : ""].filter(Boolean).join("\n")
    );
  }
  // 2. Xiaohongshu (xiaohongshu.com)
  else if (host.includes("xiaohongshu.com")) {
    title =
      getText("#detail-title") ||
      getMeta(['meta[name="og:title"]', 'meta[property="og:title"]']) ||
      document.title;
    title = title
      .replace(/\s*-\s*小红书.*$/i, "")
      .replace(/\s*\|\s*小红书.*$/i, "")
      .trim();

    const rawCover =
      getMeta(['meta[name="og:image"]', 'meta[property="og:image"]']) ||
      findLargestArticleImage(".media-container, .note-slider, main");
    coverUrl = toAbsHttpUrl(rawCover);

    const author = getText(".author-container .username, .author-wrapper .name");
    const desc =
      getText("#detail-desc") ||
      getMeta(['meta[name="description"]', 'meta[property="og:description"]']);
    excerpt = cleanText(
      [author ? `作者：${author}` : "", desc].filter(Boolean).join("\n")
    );
  }
  // 3. Linux.do & Discourse Forums
  else if (
    host.includes("linux.do") ||
    /discourse/i.test(getMeta(['meta[name="generator"]']))
  ) {
    title =
      getText("#topic-title h1 a.fancy-title, #topic-title h1") ||
      getMeta(['meta[property="og:title"]']) ||
      document.title;
    title = title.replace(/\s*-\s*LINUX DO$/i, "").trim();

    const postImg = findLargestArticleImage(".topic-body .cooked");
    const ogImg = toAbsHttpUrl(
      getMeta(['meta[property="og:image"]', 'meta[name="twitter:image"]'])
    );
    coverUrl = postImg || ogImg;

    const posts = Array.from(document.querySelectorAll(".topic-body .cooked"))
      .slice(0, 3)
      .map((el) => cleanText(el.innerText || el.textContent || "", 900))
      .filter(Boolean);
    excerpt = cleanText(
      posts.join("\n---\n") ||
        getMeta(['meta[property="og:description"]', 'meta[name="description"]'])
    );
  }
  // 4. WeChat Official Accounts (mp.weixin.qq.com)
  else if (host.includes("mp.weixin.qq.com")) {
    title =
      getText("#activity-name") ||
      getMeta(['meta[property="og:title"]']) ||
      document.title;
    coverUrl = toAbsHttpUrl(
      getMeta(['meta[property="og:image"]', 'meta[name="twitter:image"]']) ||
        findLargestArticleImage("#js_content")
    );
    const author = getText("#js_name");
    const content = getText("#js_content");
    excerpt = cleanText(
      [author ? `公众号：${author}` : "", content].filter(Boolean).join("\n")
    );
  }
  // 5. X / Twitter (x.com, twitter.com)
  else if (host === "x.com" || host.endsWith(".x.com") || host.includes("twitter.com")) {
    const tweetText = getText('article [data-testid="tweetText"]');
    const userName = cleanText(
      document.querySelector('article [data-testid="User-Name"]')?.textContent || "",
      80
    );
    if (tweetText) {
      const firstLine = tweetText.split("\n")[0].slice(0, 80);
      title = userName ? `${userName.split("@")[0].trim()}: ${firstLine}` : firstLine;
    } else {
      title = (getMeta(['meta[property="og:title"]']) || document.title)
        .replace(/\s*\/\s*X$/i, "")
        .trim();
    }
    const tweetPhoto = document.querySelector('article [data-testid="tweetPhoto"] img');
    const videoPoster = document.querySelector("article video[poster]")?.getAttribute("poster");
    coverUrl =
      toAbsHttpUrl(tweetPhoto?.currentSrc || tweetPhoto?.getAttribute("src")) ||
      toAbsHttpUrl(videoPoster) ||
      toAbsHttpUrl(getMeta(['meta[property="og:image"]']));
    excerpt = cleanText(tweetText || getMeta(['meta[property="og:description"]']));
  }
  // 6. Zhihu (zhihu.com)
  else if (host.includes("zhihu.com")) {
    title =
      getText("h1.QuestionHeader-title, h1.Post-Title") ||
      getMeta(['meta[property="og:title"]']) ||
      document.title;
    title = title.replace(/\s*-\s*知乎$/i, "").replace(/^\(\d+\s*封私信.*?\)\s*/, "").trim();
    coverUrl =
      findLargestArticleImage(".Post-Main, .QuestionAnswer-content, .AnswerItem") ||
      toAbsHttpUrl(getMeta(['meta[property="og:image"]']));
    excerpt = cleanText(
      getText(".RichContent-inner, .Post-RichTextContainer") ||
        getMeta(['meta[name="description"]', 'meta[property="og:description"]'])
    );
  }

  // 7. Generic Web Fallback
  if (!title) {
    title =
      getMeta(['meta[property="og:title"]', 'meta[name="twitter:title"]']) ||
      document.title ||
      location.hostname;
  }
  if (!coverUrl) {
    coverUrl =
      toAbsHttpUrl(
        getMeta([
          'meta[property="og:image"]',
          'meta[name="twitter:image"]',
          'meta[name="twitter:image:src"]',
        ])
      ) || findLargestArticleImage("article, main");
  }
  if (!excerpt) {
    const metaDesc = getMeta([
      'meta[property="og:description"]',
      'meta[name="description"]',
      'meta[name="twitter:description"]',
    ]);
    const mainEl = document.querySelector("article, main, [role='main']");
    const bodyText = mainEl
      ? cleanText(mainEl.innerText || "", 1800)
      : cleanText(document.body?.innerText || "", 1400);
    excerpt = cleanText([metaDesc, bodyText].filter(Boolean).join("\n"));
  }

  return {
    url: location.href,
    title: cleanText(title, 200),
    coverUrl,
    excerpt,
    selection,
  };
})();
