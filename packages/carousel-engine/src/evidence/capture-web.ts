import { resolveChromeLaunchOptions } from "../export/chrome";
import type { Browser, Page } from "playwright";

/**
 * Screenshot a real web page, over the network.
 *
 * This is the ONLY part of the service that is allowed to reach the internet with a
 * browser, and it is deliberately its own module with its own Chromium.
 * `captureCarousel` / `captureCarouselServer` / `captureQueue` render the finished deck
 * from an HTML string with every asset inlined, and stay offline — a final export that
 * depends on a third party being up is an export that fails at midnight in the cron.
 * Nothing here touches that path: this browser is launched, used and closed on its own,
 * and its output leaves as bytes, not as a URL the renderer would have to fetch.
 */

/**
 * Base width of the capture viewport.
 *
 * 1024 rather than a wider desktop: the shot ends up ~384px wide on the slide (the crop
 * ratio against `.diag-screenshot img`'s 480px ceiling), so every extra pixel of viewport
 * width is a pixel of shrink. 1024 is the narrowest width mainstream sites still lay out
 * as desktop rather than folding to a mobile nav, which makes it the widest usable
 * evidence and the largest readable text at slide scale.
 */
const BASE_WIDTH = 1024;
const NAV_TIMEOUT_MS = 20_000;
const SETTLE_MS = 900;
/**
 * Default headless UA advertises HeadlessChrome, which a fair number of sites answer
 * with a consent wall or a 403 — the capture then "succeeds" onto a blocking page.
 */
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
/** Hard ceiling on one page: a site that hangs must not hold up a deck. */
export const CAPTURE_BUDGET_MS = 35_000;

export interface WebEvidenceMeta {
  url: string;
  finalUrl: string;
  status: number;
  cookieBanner: "none" | "clicked" | "hidden";
  target: string;
  width: number;
  height: number;
  /** What the page says about itself in its own data: the name of the site, and when it was published. */
  site?: string;
  published?: string;
}

export interface WebEvidenceShot {
  buffer: Buffer;
  meta: WebEvidenceMeta;
  /** The same page as a phone shows it, screen after screen from where its text begins, when `screens` asked for it. */
  more: Buffer[];
  /** What the page says, when `text` asked for it. */
  text: string;
  /** The headline alone, in the page's own letters, broken into short lines so that it reads on a phone; with `text`, when the page has one. */
  headline?: Buffer;
}

const MAX_TEXT = 60_000;
/** Narrow enough that a line of text fills a vertical video from edge to edge and still reads. */
const NARROW = { width: 420, height: 1050 };

/** The headline by itself, over the page and as narrow as a phone would set it, on its own background. Changes the page, so it comes last. */
async function captureHeadline(page: Page): Promise<Buffer | undefined> {
  const found = await page.evaluate(() => {
    const title = [...document.querySelectorAll<HTMLElement>("h1")].filter((h) => h.offsetHeight > 0 && h.innerText.trim().length > 14 && h.innerText.trim().length < 260).sort((a, b) => b.innerText.length - a.innerText.length)[0];
    if (!title) return false;
    const ink = getComputedStyle(title).color;
    let ground = "rgb(255, 255, 255)";
    for (let n: HTMLElement | null = title; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && !/^(transparent|rgba\(.*, 0\))$/.test(c)) { ground = c; break; }
      n.style.setProperty("transform", "none", "important");                       // a moved parent would carry the fixed headline with it
    }
    // white letters that stood on a photo get a dark ground of their own, dark ones a white one: in the top layer the photo is gone
    const [letters, behind] = [ink, ground].map((c) => { const [r, g, b] = (c.match(/[\d.]+/g) ?? ["0", "0", "0"]).map(Number); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; });
    if (Math.abs(letters - behind) < 0.35) ground = letters > 0.5 ? "rgb(27, 27, 27)" : "rgb(255, 255, 255)";
    for (const [k, v] of Object.entries({ position: "fixed", left: "20px", top: "20px", right: "auto", bottom: "auto", width: "480px", "max-width": "480px", "max-height": "none", height: "auto", margin: "0", padding: "22px", "box-sizing": "border-box", "z-index": "2147483647", background: ground, "white-space": "normal", overflow: "visible", opacity: "1", "text-align": "left" })) title.style.setProperty(k, v, "important");
    // into the browser's top layer: nothing of the page can lie over it there, whatever its z-index
    title.style.setProperty("color", ink, "important"); title.style.setProperty("border", "0", "important");
    title.setAttribute("popover", "manual"); title.showPopover();
    title.dataset.evidence = "headline";
    return true;
  });
  if (!found) return undefined;
  await page.waitForTimeout(150);
  const box = await page.evaluate(() => { const r = document.querySelector("[data-evidence=headline]")!.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  // set large it would not be a headline any more but a banner; hidden by something on top it would be a picture of that
  if (box.width < 300 || box.height < 30 || box.height > 620) return undefined;
  return page.screenshot({ type: "jpeg", quality: 94, clip: box });
}

/** A page as a phone lays it out: whole lines, large letters. */
async function captureNarrow(browser: Browser, url: string, screens: number, userAgent: string): Promise<Buffer[]> {
  const context = await browser.newContext({ viewport: NARROW, deviceScaleFactor: 3, locale: "en-US", userAgent });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(NAV_TIMEOUT_MS);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => document.fonts?.ready).catch(() => {});
    await dismissCookieBanner(page);
    // bars that stay while the page scrolls would lie over the text of every screen
    const { from, height } = await page.evaluate(() => {
      for (const d of document.querySelectorAll<HTMLElement>("body *")) if (["fixed", "sticky"].includes(getComputedStyle(d).position)) d.style.position = "static";
      // a table or a line of code that is wider than a phone is made smaller, or its last column would be cut off
      for (const d of document.querySelectorAll<HTMLElement>("table, pre")) {
        const room = Math.min(d.clientWidth, d.parentElement?.clientWidth ?? d.clientWidth);
        if (room > 0 && d.scrollWidth > room + 1) d.style.setProperty("zoom", String(Math.max(0.62, (room / d.scrollWidth) * 0.985)));
      }
      // a site that lays itself out for a desktop all the same: its paragraphs are brought back to what a phone shows
      if (document.documentElement.scrollWidth > window.innerWidth + 8) for (const d of document.querySelectorAll<HTMLElement>("p, li, blockquote, h1, h2, h3")) {
        const { left, right } = d.getBoundingClientRect();
        if (left >= 0 && left < window.innerWidth * 0.5 && right > window.innerWidth) { d.style.maxWidth = `${window.innerWidth - left - 12}px`; d.style.whiteSpace = "normal"; }
      }
      const body = [...document.querySelectorAll<HTMLElement>("article")].sort((a, b) => b.innerText.length - a.innerText.length)[0];
      return { from: body ? Math.max(0, body.getBoundingClientRect().top + window.scrollY - 24) : 0, height: document.documentElement.scrollHeight };
    });
    const shots: Buffer[] = [];
    for (let i = 0; i < screens && from + i * NARROW.height < height - NARROW.height * 0.15; i++) {
      await page.evaluate((y: number) => window.scrollTo(0, y), from + i * (NARROW.height - 60));
      await page.waitForTimeout(SETTLE_MS / 2);
      shots.push(await page.screenshot({ type: "jpeg", quality: 88 }));
    }
    return shots;
  } finally {
    await context.close().catch(() => {});
  }
}

/** `"4:5"` -> 0.8. Anything unparseable falls back to the deck's default ratio. */
export function parseCropRatio(ratio: string | undefined): number {
  const m = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(ratio ?? "");
  if (!m) return 4 / 5;
  const w = parseFloat(m[1]);
  const h = parseFloat(m[2]);
  if (!(w > 0) || !(h > 0)) return 4 / 5;
  return w / h;
}

/**
 * Consent dialogs, in the two ways they can be got rid of.
 *
 * Clicking is tried first and is the honest one — it is what a reader would do, and the
 * page then renders in its normal post-consent state. Hiding a known consent container
 * is the fallback for the dialogs whose accept button is inside a shadow root or an
 * iframe we cannot reach; it removes the banner without touching the content behind it.
 */
const ACCEPT_TEXT = /^(accept|accept all|accept cookies|allow all|agree|i agree|got it|ok|okay|understood|setuju|saya setuju|izinkan|terima)\b/i;

const CONSENT_CONTAINERS = [
  "#onetrust-consent-sdk",
  "#onetrust-banner-sdk",
  "#CybotCookiebotDialog",
  "#cookiebot",
  ".cc-window",
  ".cookie-banner",
  "#cookie-banner",
  "#cookie-consent",
  ".cookie-consent",
  "#gdpr-cookie-message",
  "[id*='cookie-consent']",
  "[class*='cookie-consent']",
  "[aria-label*='cookie' i][role='dialog']",
];

/**
 * Is something still covering the page?
 *
 * Written as source text for `page.evaluate` for the reason the rest of this repo does
 * it: tsx compiles named functions with an esbuild `__name` helper that does not exist
 * inside the page realm.
 *
 * Two shapes count. A container from the known-library list, and any fixed/sticky element
 * that covers most of the viewport AND talks about cookies — the second catches the
 * bespoke banners nobody's selector list has, without hiding a legitimate full-bleed hero
 * that happens to be fixed.
 */
const BLOCKERS = (selectors: string[]) => `(() => {
  const SELECTORS = ${JSON.stringify(selectors)};
  const vw = window.innerWidth, vh = window.innerHeight;
  const found = [];
  const covers = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 80 || r.height < 40) return 0;
    const w = Math.min(r.right, vw) - Math.max(r.left, 0);
    const h = Math.min(r.bottom, vh) - Math.max(r.top, 0);
    if (w <= 0 || h <= 0) return 0;
    return (w * h) / (vw * vh);
  };
  for (const sel of SELECTORS) {
    document.querySelectorAll(sel).forEach((el) => {
      if (covers(el) > 0.02) found.push(el);
    });
  }
  const CONSENT_WORDS = /cookie|consent|gdpr|privacy|setuju|persetujuan/i;
  document.querySelectorAll("body *").forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" && cs.position !== "sticky") return;
    if (cs.display === "none" || cs.visibility === "hidden") return;
    if (covers(el) < 0.35) return;
    if (!CONSENT_WORDS.test(el.textContent || "")) return;
    found.push(el);
  });
  return { count: found.length, hide: ${"${HIDE}"} ? found.map((el) => {
    el.style.setProperty("display", "none", "important");
    return true;
  }).length : 0 };
})()`;

const findBlockers = (selectors: string[]) => BLOCKERS(selectors).replace("${HIDE}", "false");
const hideBlockers = (selectors: string[]) => BLOCKERS(selectors).replace("${HIDE}", "true");

async function countBlockers(page: Page): Promise<number> {
  const res = await page
    .evaluate<{ count: number; hide: number }>(findBlockers(CONSENT_CONTAINERS))
    .catch(() => ({ count: 0, hide: 0 }));
  return res.count;
}

/**
 * Get the consent dialog out of the way, and CHECK that it worked.
 *
 * Clicking accept is tried first and is the honest one — it is what a reader does, and
 * the page then renders in its normal post-consent state. But a click that lands on a
 * button with no handler, or on an overlay intercepting it, leaves the wall exactly where
 * it was; without the re-check afterwards the capture reports "clicked" and photographs a
 * flat sheet of consent dialog. So anything still covering the page after the click is
 * hidden outright, which removes the banner without touching the content behind it.
 */
async function dismissCookieBanner(page: Page): Promise<WebEvidenceMeta["cookieBanner"]> {
  const before = await countBlockers(page);

  let clicked = false;
  for (const role of ["button", "link"] as const) {
    if (clicked) break;
    const candidates = page.getByRole(role, { name: ACCEPT_TEXT });
    const count = await candidates.count().catch(() => 0);
    for (let i = 0; i < Math.min(count, 4); i++) {
      const el = candidates.nth(i);
      try {
        if (!(await el.isVisible({ timeout: 500 }))) continue;
        await el.click({ timeout: 2000, noWaitAfter: true });
        await page.waitForTimeout(500);
        clicked = true;
        break;
      } catch {
        // Not clickable (covered, detached, inside a closed shadow root) — try the next.
      }
    }
  }

  const after = await countBlockers(page);
  if (after === 0) return clicked && before > 0 ? "clicked" : "none";

  const hidden = await page
    .evaluate<{ count: number; hide: number }>(hideBlockers(CONSENT_CONTAINERS))
    .catch(() => ({ count: 0, hide: 0 }));
  if (hidden.hide > 0) {
    // Consent libraries lock scrolling on the document as well as covering it.
    await page
      .evaluate(() => {
        document.documentElement.style.removeProperty("overflow");
        document.body.style.removeProperty("overflow");
      })
      .catch(() => {});
    await page.waitForTimeout(200);
    return "hidden";
  }
  return clicked ? "clicked" : "none";
}

/**
 * Where on the page to point the camera.
 *
 * The brief's `mustShow` is written for a human ("the hero section", "the pricing
 * table"), so it is matched by keyword rather than parsed. Anything unrecognised gets
 * the top of the page, which is what "above the fold" means and is the right default:
 * it is the part of a site that is designed to be looked at.
 */
const TARGET_HINTS: Array<{ test: RegExp; selectors: string[] }> = [
  { test: /\b(hero|headline|banner|landing|beranda|halaman utama)\b/i, selectors: ["main section:first-of-type", "header + section", "main > :first-child", "header"] },
  { test: /\b(pricing|harga|paket|plan)\b/i, selectors: ["#pricing", "[id*='pricing' i]", "[class*='pricing' i]"] },
  { test: /\b(docs?|documentation|dokumentasi|guide|readme)\b/i, selectors: ["main article", "article", "main"] },
  { test: /\b(feature|fitur)\b/i, selectors: ["#features", "[id*='feature' i]", "[class*='feature' i]"] },
  { test: /\b(dashboard|console|panel)\b/i, selectors: ["main", "[role='main']"] },
];

async function resolveTarget(page: Page, instruction: string | undefined): Promise<{ y: number; label: string }> {
  const hint = TARGET_HINTS.find((h) => h.test.test(instruction ?? ""));
  if (!hint) return { y: 0, label: "above-the-fold" };

  for (const selector of hint.selectors) {
    const box = await page
      .locator(selector)
      .first()
      .boundingBox({ timeout: 1500 })
      .catch(() => null);
    // A match that is a sliver or is off-screen furniture is worse than the default.
    if (box && box.height >= 200) {
      return { y: Math.max(0, Math.round(box.y)), label: selector };
    }
  }
  return { y: 0, label: "above-the-fold" };
}

/** Launch a Chromium that may reach the internet. Callers own closing it. */
export async function launchEvidenceBrowser(): Promise<Browser> {
  const { chromium } = await import("playwright");
  return chromium.launch(resolveChromeLaunchOptions());
}

/**
 * Capture one page. Throws on anything that makes the shot meaningless (bad status,
 * navigation failure) — the caller treats a throw exactly like a failed validation.
 *
 * `browser` is passed in so one launch can serve a whole plan, and so the validator can
 * decode the resulting bytes in the same instance.
 */
export async function captureWebEvidence(
  browser: Browser,
  url: string,
  instruction?: string,
  opts: { cropRatio?: string; screens?: number; text?: boolean } = {}
): Promise<WebEvidenceShot> {
  const ratio = parseCropRatio(opts.cropRatio);
  const width = BASE_WIDTH;
  const height = Math.round(width / ratio);

  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale: "en-US",
    userAgent: USER_AGENT,
  });

  try {
    const page = await context.newPage();
    page.setDefaultTimeout(NAV_TIMEOUT_MS);

    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
    const status = response?.status() ?? 0;
    if (!response) throw new Error(`no response from ${url}`);
    if (status >= 400) throw new Error(`HTTP ${status} from ${url}`);

    // Best-effort quiet: a page that keeps a socket open forever must not block the shot.
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => document.fonts?.ready).catch(() => {});

    const cookieBanner = await dismissCookieBanner(page);
    const target = await resolveTarget(page, instruction);

    if (target.y > 0) {
      await page.evaluate((y: number) => window.scrollTo(0, y), target.y).catch(() => {});
    }
    // Lazy-loaded imagery below the fold needs a frame or two after any scroll.
    await page.waitForTimeout(SETTLE_MS);

    const pageHeight = await page
      .evaluate(() => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight))
      .catch(() => height);
    const clipY = Math.min(target.y, Math.max(0, pageHeight - height));

    const buffer = await page.screenshot({
      type: "jpeg",
      quality: 90,
      clip: { x: 0, y: clipY, width, height },
    });

    const text = opts.text
      ? await page.evaluate(() => (document.querySelector<HTMLElement>("main, [role=main], article") ?? document.body).innerText).catch(() => "")
      : "";
    // no named functions in here: a bundler wraps their names in a helper the page does not have
    const about = await page.evaluate(([names, days]) => {
      let site = "", published = "";
      for (const n of names) site ||= document.querySelector<HTMLMetaElement>(`meta[property="${n}"], meta[name="${n}"]`)?.content.trim() ?? "";
      for (const n of days) published ||= document.querySelector<HTMLMetaElement>(`meta[property="${n}"], meta[name="${n}"], meta[itemprop="${n}"]`)?.content.trim() ?? "";
      for (const s of document.querySelectorAll('script[type="application/ld+json"]')) published ||= /"datePublished"\s*:\s*"([^"]+)"/.exec(s.textContent ?? "")?.[1] ?? "";
      return { site, published: published || (document.querySelector("article time[datetime]")?.getAttribute("datetime") ?? "") };
    }, [["og:site_name", "application-name"], ["article:published_time", "datePublished", "publishdate", "pubdate"]]).catch(() => ({ site: "", published: "" }));
    const headline = opts.text ? await captureHeadline(page).catch(() => undefined) : undefined;
    const more = opts.screens ? await captureNarrow(browser, url, opts.screens, USER_AGENT).catch(() => []) : [];

    return {
      buffer,
      more,
      ...(headline ? { headline } : {}),
      text: text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXT),
      meta: {
        url,
        finalUrl: page.url(),
        status,
        cookieBanner,
        target: target.label,
        width,
        height,
        ...(about.site ? { site: about.site.replace(/\s+/g, " ").trim().slice(0, 80) } : {}),
        ...(about.published ? { published: about.published.slice(0, 40) } : {}),
      },
    };
  } finally {
    await context.close().catch(() => {});
  }
}
