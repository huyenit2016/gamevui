// Kiểm thử đầu-cuối Workflow A trên app thật (backend :8000 + frontend :3000 đang chạy).
// Chạy: NODE_PATH=$(npm root -g) node e2e/workflow-a.mjs [thư-mục-ảnh-chụp]
import { createRequire } from "module";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE || "http://localhost:3000";
const SHOT = process.argv[2] || "/tmp";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("✓", m); } else { fail++; console.log("✗", m); } };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|404/.test(m.text())) errors.push(m.text()); });

// 1. Dashboard → tạo dự án từ mẫu Rainy Night Developer
await page.goto(BASE + "/");
await page.getByTestId("quickstart").click();
await page.waitForURL(/\/images\?for=/);
const pid = new URL(page.url()).searchParams.get("for");
ok(!!pid, "tạo dự án từ mẫu Rainy Night Developer");
await page.screenshot({ path: `${SHOT}/1-dashboard-to-images.png` });

// 2. Image Studio: 4 prompt + 4 ảnh, chọn 1
await page.getByTestId("btn-prompts").click();
await page.getByText("4 prompt").waitFor();
ok(await page.locator("textarea[aria-label='Prompt đang chọn']").inputValue().then((v) => v.includes("huyenit")), "prompt có bộ nhận diện huyenit");
await page.getByTestId("btn-generate").click();
await page.locator("[data-testid=results] button").nth(3).waitFor({ timeout: 60000 });
ok(await page.locator("[data-testid=results] button").count() === 4, "tạo đủ 4 ảnh");
await page.locator("[data-testid=results] button").nth(1).click();
await page.screenshot({ path: `${SHOT}/2-image-studio.png` });
await page.getByTestId("use-for-project").click();
await page.waitForURL(/\/studio\?project=/);

// 3. Music Studio: tạo vòng nhạc demo + áp dụng vào dự án
await page.goto(BASE + "/music");
await page.getByRole("button", { name: "chill", exact: true }).click();
await page.getByText(/Demo chill/).first().waitFor({ timeout: 30000 });
await page.waitForTimeout(500);
await page.locator("select[aria-label='Chọn dự án']").selectOption(pid);
await page.getByText(/Đã thêm vào timeline/).waitFor();
ok(true, "thêm nhạc Chill Lofi vào timeline");
await page.screenshot({ path: `${SHOT}/3-music-studio.png` });

// 4. Video Studio
await page.goto(`${BASE}/studio?project=${pid}`);
await page.getByTestId("timeline").waitFor();
const count = async (k) => page.locator(`[data-track=${k}] [data-testid^=clip-]`).count();
ok(await count("background") === 1, "có ảnh nền");
ok(await count("rain") === 2, "có mưa + giọt nước trên kính");
ok(await count("lighting") >= 1, "có tia chớp");
ok(await count("countdown") === 1, "có đồng hồ 01:00:00");
ok(await count("music") === 1, "có nhạc");
ok(await count("rain_sound") === 1 && await count("thunder_sound") === 1, "có tiếng mưa + sấm xa");
await page.waitForTimeout(800);
const px = await page.getByTestId("preview").evaluate((c) => {
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 400) s += d[i] + d[i + 1] + d[i + 2]; return s;
});
ok(px > 100000, "khung xem trước có vẽ ảnh");
// mưa chuyển động: hai khung khác nhau
const frame = () => page.getByTestId("preview").evaluate((c) => c.toDataURL().length);
await page.getByTestId("btn-play").click();
await page.waitForTimeout(400); const a = await frame(); await page.waitForTimeout(400); const b = await frame();
await page.getByTestId("btn-play").click();
ok(a !== b, "xem trước có chuyển động khi phát");
// chọn clip mưa → inspector
await page.locator("[data-track=rain] [data-testid=clip-rain-0]").click();
ok(await page.getByTestId("inspector").isVisible(), "chọn clip mở bảng thuộc tính");
await page.screenshot({ path: `${SHOT}/4-video-studio.png` });
// kéo clip chữ? thêm chữ và kéo
await page.keyboard.press("Escape");
// 5. render xem thử 10 s
await page.getByRole("tab", { name: "Xuất video" }).click();
await page.getByTestId("btn-preview").click();
const t0 = Date.now();
await page.getByText("Tải MP4").first().waitFor({ timeout: 240000 });
ok(true, `render xem thử 10 s xong trong ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.screenshot({ path: `${SHOT}/5-render-done.png` });
const href = await page.getByText("Tải MP4").first().getAttribute("href");
const res = await page.request.get(BASE + href);
ok(res.status() === 200 && res.headers()["content-type"] === "video/mp4" && (await res.body()).length > 100000, "tải được file MP4");

// 6. các trang còn lại không lỗi
for (const p of ["/", "/projects", "/templates", "/providers", "/settings"]) {
  await page.goto(BASE + p); await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOT}/6${p.replace(/\//g, "_") || "_home"}.png` });
}
await page.goto(BASE + "/providers");
ok(await page.getByTestId("prov-openai").getByText("chưa cấu hình", { exact: true }).waitFor({ timeout: 8000 }).then(() => true, () => false), "OpenAI báo chưa cấu hình (không giả vờ)");
// điện thoại: không tràn ngang
const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
for (const p of ["/", "/images", "/music"]) {
  await m.goto(BASE + p); await m.waitForTimeout(500);
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(ov <= 1, `mobile ${p} không tràn ngang (${ov}px)`);
}
ok(errors.length === 0, "không có lỗi JS: " + errors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${pass} đạt, ${fail} lỗi`);
process.exit(fail ? 1 : 0);
