// Kiểm thử parser LRC/SRT và tra cứu dòng lời theo thời gian.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLrc, parseSrt, parseLyrics, lyricAt } from '../js/lyrics.js';

test('LRC: nhiều mốc trên một dòng và sắp xếp', () => {
  const lines = parseLrc('[00:12.50][01:05.00]Điệp khúc\n[00:03.10]Mở đầu\n[mm]bỏ qua');
  assert.deepEqual(lines.map(l => l.text), ['Mở đầu', 'Điệp khúc', 'Điệp khúc']);
  assert.ok(Math.abs(lines[0].time - 3.1) < 1e-9);
  assert.ok(Math.abs(lines[1].time - 12.5) < 1e-9);
  assert.ok(Math.abs(lines[2].time - 65) < 1e-9);
});

test('LRC: thẻ offset dịch toàn bộ lời (ms)', () => {
  const lines = parseLrc('[offset:+500]\n[00:01.00]Xin chào');
  assert.ok(Math.abs(lines[0].time - 1.5) < 1e-9);
});

test('SRT: khối nhiều dòng, bỏ thẻ HTML, có thời điểm kết thúc', () => {
  const srt = '1\n00:00:01,000 --> 00:00:03,500\n<i>Dòng một</i>\nDòng hai\n\n2\n00:00:04,000 --> 00:00:06,000\nDòng ba\n';
  const cues = parseSrt(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].text, 'Dòng một\nDòng hai');
  assert.equal(cues[0].end, 3.5);
  assert.equal(cues[1].time, 4);
});

test('parseLyrics tự nhận dạng SRT và LRC', () => {
  assert.equal(parseLyrics('1\n00:00:01,000 --> 00:00:02,000\nA')[0].text, 'A');
  assert.equal(parseLyrics('[00:01.00]B')[0].text, 'B');
});

test('lyricAt: LRC giữ đến dòng kế tiếp, SRT chỉ trong khoảng hiển thị', () => {
  const lrc = parseLrc('[00:01.00]A\n[00:05.00]B');
  assert.equal(lyricAt(lrc, 0.5), '');
  assert.equal(lyricAt(lrc, 2), 'A');
  assert.equal(lyricAt(lrc, 5), 'B');
  const srt = parseSrt('1\n00:00:01,000 --> 00:00:02,000\nX\n\n2\n00:00:04,000 --> 00:00:05,000\nY');
  assert.equal(lyricAt(srt, 1.5), 'X');
  assert.equal(lyricAt(srt, 3), '');
  assert.equal(lyricAt(srt, 4.5), 'Y');
  assert.equal(lyricAt([], 1), '');
});
