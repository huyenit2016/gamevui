// Đọc phụ đề .srt / .vtt
export function parseSubs(text) {
  const out = [];
  const t = (text || '').replace(/\r/g, '').replace(/^\uFEFF/, '');
  const re = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})[^\n]*\n([\s\S]*?)(?=\n\s*\n|\n?$)/g;
  const sec = (h, m, s, ms) => (+h || 0) * 3600 + +m * 60 + +s + +(ms.padEnd(3, '0')) / 1000;
  let m;
  while ((m = re.exec(t))) {
    const txt = m[9].replace(/<[^>]+>/g, '').split('\n').map((x) => x.trim()).filter(Boolean).join(' ').trim();
    if (txt) out.push({ s: sec(m[1], m[2], m[3], m[4]), e: sec(m[5], m[6], m[7], m[8]), text: txt.slice(0, 300) });
  }
  return out.filter((c) => c.e > c.s).sort((a, b) => a.s - b.s);
}
export function toSrt(caps) {
  const f = (x) => { const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), s = Math.floor(x % 60), ms = Math.round((x % 1) * 1000); return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':') + ',' + String(ms).padStart(3, '0'); };
  return caps.map((c, i) => `${i + 1}\n${f(c.s)} --> ${f(c.e)}\n${c.text}\n`).join('\n');
}
