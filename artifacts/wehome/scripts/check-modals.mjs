// Real-browser check of the site's pop-ups (never sends a form: every request other than GET/HEAD/OPTIONS is aborted).
// Usage: node scripts/check-modals.mjs [baseUrl]   (default http://localhost:4412, a built site served locally, e.g. dist/public)
// Needs puppeteer-core (not a dependency of the site: install it where you run this) and Chrome: set CHROME=/path/to/chrome if it is not in the usual place.
// For every pop-up and every screen size it measures: the pop-up fits the window, the close button is on screen (also after scrolling inside),
// the send button is reachable, Escape and a click outside close it. Exit code 1 when something is wrong.
const base = process.argv[2] || "http://localhost:4412";
let puppeteer;
try {
  puppeteer = (await import("puppeteer-core")).default;
} catch {
  console.error(
    "puppeteer-core is not installed (npm i --no-save puppeteer-core), then run this again."
  );
  process.exit(2);
}
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const SIZES = [
  [1536, 665],
  [375, 667],
  [375, 400], // a phone with the keyboard open
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inView = (r, w, h) =>
  r &&
  r.width > 0 &&
  r.height > 0 &&
  r.top >= -0.5 &&
  r.left >= -0.5 &&
  r.bottom <= h + 0.5 &&
  r.right <= w + 0.5;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox"],
});
const results = [];
const note = (size, modal, check, ok, detail = "") =>
  results.push({ size: size.join("x"), modal, check, ok, detail });

async function page(size) {
  const p = await browser.newPage();
  await p.setViewport({
    width: size[0],
    height: size[1],
    deviceScaleFactor: 1,
    isMobile: size[0] < 600,
    hasTouch: size[0] < 600,
  });
  await p.setRequestInterception(true);
  p.on("request", (r) =>
    ["GET", "HEAD", "OPTIONS"].includes(r.method()) ? r.continue() : r.abort()
  );
  return p;
}
const rectOf = (p, fn) => p.evaluate(fn);

// Measures a pop-up that is open: box = its card, close = its close button, submit = its send button (or null), scroller = the element that scrolls inside.
async function measure(p, size, name, sel) {
  const [w, h] = size;
  const m = await p.evaluate((sel) => {
    const q = (s) => (s ? document.querySelector(s) : null);
    const r = (e) => {
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return {
        top: b.top,
        bottom: b.bottom,
        left: b.left,
        right: b.right,
        width: b.width,
        height: b.height,
      };
    };
    const box = q(sel.box),
      close = q(sel.close),
      submit = q(sel.submit),
      scroller = q(sel.scroller);
    return {
      box: r(box),
      close: r(close),
      submit: r(submit),
      scroller: scroller
        ? {
            sh: scroller.scrollHeight,
            ch: scroller.clientHeight,
            oy: getComputedStyle(scroller).overflowY,
          }
        : null,
    };
  }, sel);
  note(
    size,
    name,
    "pop-up fits the window",
    inView(m.box, w, h),
    m.box ? `top ${Math.round(m.box.top)} bottom ${Math.round(m.box.bottom)} of ${h}` : "not found"
  );
  note(
    size,
    name,
    "close button on screen",
    inView(m.close, w, h),
    m.close ? `top ${Math.round(m.close.top)} bottom ${Math.round(m.close.bottom)}` : "not found"
  );
  if (sel.submit)
    note(
      size,
      name,
      "send button reachable without scrolling",
      inView(m.submit, w, h),
      m.submit ? `bottom ${Math.round(m.submit.bottom)} of ${h}` : "not found"
    );
  if (sel.scroller && m.scroller && m.scroller.sh > m.scroller.ch + 1) {
    note(
      size,
      name,
      "content scrolls inside",
      /auto|scroll/.test(m.scroller.oy),
      `${m.scroller.sh}px of content in ${m.scroller.ch}px`
    );
    await p.evaluate((s) => {
      const e = document.querySelector(s);
      e.scrollTop = e.scrollHeight;
    }, sel.scroller);
    await sleep(100);
    const after = await p.evaluate((sel) => {
      const r = (e) =>
        e &&
        (({ top, bottom, left, right, width, height }) => ({
          top,
          bottom,
          left,
          right,
          width,
          height,
        }))(e.getBoundingClientRect());
      return {
        close: r(document.querySelector(sel.close)),
        submit: r(document.querySelector(sel.submit || "body")),
      };
    }, sel);
    note(
      size,
      name,
      "close button still on screen after scrolling to the end",
      inView(after.close, w, h)
    );
    if (sel.submit)
      note(
        size,
        name,
        "send button still on screen after scrolling to the end",
        inView(after.submit, w, h)
      );
    await p.evaluate((s) => {
      document.querySelector(s).scrollTop = 0;
    }, sel.scroller);
  }
}
async function closes(p, size, name, sel, how) {
  if (how === "escape") await p.keyboard.press("Escape");
  else await p.mouse.click(3, 3); // a corner of the backdrop
  await sleep(700);
  const still = await p.evaluate((s) => !!document.querySelector(s), sel.box);
  note(size, name, how === "escape" ? "Escape closes" : "a click outside closes", !still);
  return !still;
}

const PAGES = { biensList: "/biens?lang=fr" };
async function firstListingPath() {
  const p = await page([1536, 665]);
  await p.goto(base + PAGES.biensList, { waitUntil: "networkidle2" });
  await sleep(1500);
  const href = await p.evaluate(
    () =>
      [...document.querySelectorAll("a")]
        .map((a) => a.getAttribute("href") || "")
        .find((h) => /^\/biens?\/[^/?#]+/.test(h) && !/^\/biens\/?$/.test(h)) || ""
  );
  await p.close();
  return href;
}
const listing = await firstListingPath();
if (!listing) console.error("no listing found on /biens (is the API proxy running?)");

for (const size of SIZES) {
  // 1. financement: the partner-bank form
  {
    const p = await page(size);
    await p.goto(base + "/financement?lang=fr", { waitUntil: "networkidle2" });
    await sleep(800);
    const sel = {
      box: '[data-modal="financement"]',
      close: '[data-modal="financement"] [data-modal-close]',
      submit: '[data-modal="financement"] button[type="submit"]',
      scroller: '[data-modal="financement"] [data-modal-scroll]',
    };
    for (const how of ["escape", "outside", "measure"]) {
      const opened = await p.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find((x) =>
          /partenaire bancaire/i.test(x.textContent || "")
        );
        if (b) {
          b.scrollIntoView();
          b.click();
        }
        return !!b;
      });
      await sleep(600);
      if (!opened) {
        note(size, "financement", "opens", false, "button not found");
        break;
      }
      if (how === "measure") {
        await measure(p, size, "financement", sel);
        break;
      }
      if (!(await closes(p, size, "financement", sel, how)))
        await p.reload({ waitUntil: "networkidle2" });
    }
    await p.close();
  }
  // 2. visit request
  if (listing) {
    const p = await page(size);
    await p.goto(base + listing + "?lang=fr", { waitUntil: "networkidle2" });
    await sleep(1500);
    const sel = {
      box: '[role="dialog"]',
      close: '[role="dialog"] button:has(.sr-only)',
      submit: '[role="dialog"] button[type="submit"]',
      scroller: '[role="dialog"] form > div',
    };
    const open = () =>
      p.evaluate(() => {
        const b = [...document.querySelectorAll("button")].filter(
          (x) =>
            /Demander une visite|^\s*RDV|Prendre rendez-vous/i.test(x.textContent || "") &&
            x.offsetParent !== null
        )[0];
        if (b) {
          b.scrollIntoView({ block: "center" });
          b.click();
        }
        return !!b;
      });
    for (const how of ["escape", "outside", "measure"]) {
      const opened = await open();
      await sleep(700);
      if (!opened) {
        note(size, "visit request", "opens", false, "button not found");
        break;
      }
      if (how === "measure") {
        await measure(p, size, "visit request", sel);
        break;
      }
      if (!(await closes(p, size, "visit request", sel, how)))
        await p.reload({ waitUntil: "networkidle2" });
    }
    await p.close();
  }
  // 3. mobile filters (phones only: the button does not exist on a wide screen)
  if (size[0] < 1024) {
    const p = await page(size);
    await p.goto(base + "/biens?lang=fr", { waitUntil: "networkidle2" });
    await sleep(1500);
    const sel = {
      box: '[data-modal="filters"]',
      close: '[data-modal="filters"] button:has(.sr-only)',
      scroller: '[data-modal="filters"] [data-modal-scroll]',
    };
    const open = () =>
      p.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find(
          (x) => /^\s*Filtres/.test(x.textContent || "") && x.offsetParent !== null
        );
        if (b) b.click();
        return !!b;
      });
    for (const how of ["escape", "outside", "measure"]) {
      const opened = await open();
      await sleep(700);
      if (!opened) {
        note(size, "mobile filters", "opens", false, "button not found");
        break;
      }
      if (how === "measure") {
        await measure(p, size, "mobile filters", sel);
        break;
      }
      if (how === "outside") {
        await p.mouse.click(size[0] - 3, 3);
        await sleep(700);
        const still = await p.evaluate(() => !!document.querySelector('[role="dialog"]'));
        note(size, "mobile filters", "a click outside closes", !still);
        if (still) break;
      } else if (!(await closes(p, size, "mobile filters", sel, how))) break;
    }
    await p.close();
  }
  // 3b. the phone menu (burger): the burger stays on screen and the links scroll inside
  if (size[0] < 1280) {
    const p = await page(size);
    await p.goto(base + "/?lang=fr", { waitUntil: "networkidle2" });
    await sleep(1200);
    const sel = {
      box: '[data-modal="mobile-menu"]',
      close: '[data-modal-toggle="mobile-menu"]',
      scroller: '[data-modal="mobile-menu"] [data-modal-scroll]',
    };
    const opened = await p.evaluate(() => {
      const b = document.querySelector('[data-modal-toggle="mobile-menu"]');
      if (b) b.click();
      return !!b;
    });
    await sleep(600);
    if (!opened) note(size, "phone menu", "opens", false, "burger not found");
    else await measure(p, size, "phone menu", sel);
    await p.close();
  }
  // 4. photo viewer
  if (listing) {
    const p = await page(size);
    await p.goto(base + listing + "?lang=fr", { waitUntil: "networkidle2" });
    await sleep(1800);
    const opened = await p.evaluate(() => {
      const i = [...document.querySelectorAll("img")].find(
        (x) => x.className.includes("cursor-pointer") && x.offsetParent !== null
      );
      if (i) {
        i.scrollIntoView({ block: "center" });
        i.click();
        return true;
      }
      return false;
    });
    await sleep(700);
    if (!opened) note(size, "photo viewer", "opens", false, "no photo to click on this listing");
    else {
      const sel = {
        box: ".fixed.inset-0.bg-black.flex-col",
        close: '.fixed.inset-0.bg-black.flex-col button[aria-label="Fermer"]',
      };
      await measure(p, size, "photo viewer", sel);
      await p.keyboard.press("Escape");
      await sleep(500);
      const still = await p.evaluate(
        () => !!document.querySelector(".fixed.inset-0.bg-black.flex-col")
      );
      note(size, "photo viewer", "Escape closes", !still);
    }
    await p.close();
  }
}
await browser.close();
let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log(
    `${r.ok ? "ok  " : "FAIL"} ${r.size.padEnd(9)} ${r.modal.padEnd(15)} ${r.check}${r.detail ? "  (" + r.detail + ")" : ""}`
  );
}
console.log(bad ? `\n${bad} problem(s)` : `\nall ${results.length} checks pass`);
process.exit(bad ? 1 : 0);
