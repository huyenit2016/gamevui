// Đọc file lời bài hát: .lrc (theo mốc [mm:ss.xx]) và .srt (khối số thứ tự + mốc thời gian).
// Hàm thuần, không phụ thuộc DOM nên chạy được cả trong Node để kiểm thử.

/** Đổi chuỗi thời gian sang giây. Hỗ trợ "mm:ss.xx", "mm:ss:xx", "hh:mm:ss,mmm". */
function parseTime(str) {
  const m = str.trim().match(/^(?:(\d+):)?(\d+):(\d+)(?:[.,:](\d+))?$/);
  if (!m) return NaN;
  const h = m[1] ? +m[1] : 0;
  const min = +m[2];
  const sec = +m[3];
  const frac = m[4] ? +('0.' + m[4]) : 0;
  return h * 3600 + min * 60 + sec + frac;
}

/**
 * Parse file LRC. Một dòng có thể có nhiều mốc: [00:10.00][00:50.00]điệp khúc.
 * Hỗ trợ thẻ [offset:+-ms] để dịch toàn bộ lời.
 * @returns {{time:number, end:number, text:string}[]} sắp xếp tăng dần theo time
 */
export function parseLrc(text) {
  const lines = [];
  let offset = 0;
  for (const raw of String(text).split(/\r?\n/)) {
    const off = raw.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]/i);
    if (off) { offset = +off[1] / 1000; continue; }
    const stamps = [...raw.matchAll(/\[(\d+:\d+(?:[.:]\d+)?)\]/g)];
    if (!stamps.length) continue;
    const content = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) {
      const t = parseTime(s[1]);
      if (Number.isFinite(t)) lines.push({ time: Math.max(0, t + offset), end: NaN, text: content });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  // LRC không có thời điểm kết thúc: dòng kéo dài đến khi có dòng kế tiếp
  return lines;
}

/**
 * Parse file SRT.
 * @returns {{time:number, end:number, text:string}[]}
 */
export function parseSrt(text) {
  const cues = [];
  const blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/);
  for (const block of blocks) {
    const rows = block.split('\n').map(r => r.trim()).filter(Boolean);
    const idx = rows.findIndex(r => r.includes('-->'));
    if (idx < 0) continue;
    const [a, b] = rows[idx].split('-->').map(s => s.trim().split(/\s+/)[0]);
    const time = parseTime(a), end = parseTime(b);
    if (!Number.isFinite(time)) continue;
    const content = rows.slice(idx + 1).join('\n').replace(/<[^>]+>/g, '');
    cues.push({ time, end: Number.isFinite(end) ? end : NaN, text: content });
  }
  cues.sort((x, y) => x.time - y.time);
  return cues;
}

/** Tự nhận dạng định dạng: có "-->" là SRT, ngược lại thử LRC. */
export function parseLyrics(text) {
  return /-->/.test(text) ? parseSrt(text) : parseLrc(text);
}

/**
 * Dòng lời đang hiển thị tại thời điểm t (giây). Trả về '' nếu không có.
 * - SRT: hiển thị trong [time, end).
 * - LRC: hiển thị từ time đến trước dòng kế tiếp (tối đa 8 giây để tránh kéo dài vô hạn).
 */
export function lyricAt(lines, t) {
  if (!lines || !lines.length) return '';
  // Tìm dòng cuối cùng có time <= t (tìm nhị phân)
  let lo = 0, hi = lines.length - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= t) { idx = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (idx < 0) return '';
  const cur = lines[idx];
  if (Number.isFinite(cur.end)) return t < cur.end ? cur.text : '';
  const nextTime = idx + 1 < lines.length ? lines[idx + 1].time : Infinity;
  return t < Math.min(nextTime, cur.time + 8) ? cur.text : '';
}
