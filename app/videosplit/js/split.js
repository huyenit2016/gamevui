// Lõi tách video: đọc file bằng mediabunny (đọc theo từng đoạn, không nạp cả file vào RAM) rồi cắt từng đoạn.
//  - 'fast': sao chép gói dữ liệu (không mã hoá lại): gần như tức thì, giữ nguyên chất lượng. Điểm bắt đầu vẫn đúng giây nhờ
//            khung hình trước điểm cắt được ghi vào file nhưng đánh dấu "bỏ qua" (danh sách chỉnh sửa của MP4).
//  - 'exact': giải mã + mã hoá lại bằng WebCodecs: tương thích nhất, chậm hơn, cần Chrome/Edge.
import {
  Input, BlobSource, ALL_FORMATS, Output, BufferTarget, Conversion,
  Mp4OutputFormat, WebMOutputFormat, MkvOutputFormat, MovOutputFormat,
} from '../../mp3video/vendor/mediabunny.min.mjs';

const FORMATS = {
  mp4: { make: () => new Mp4OutputFormat(), ext: 'mp4', mime: 'video/mp4' },
  m4v: { make: () => new Mp4OutputFormat(), ext: 'mp4', mime: 'video/mp4' },
  mov: { make: () => new MovOutputFormat(), ext: 'mov', mime: 'video/quicktime' },
  webm: { make: () => new WebMOutputFormat(), ext: 'webm', mime: 'video/webm' },
  mkv: { make: () => new MkvOutputFormat(), ext: 'mkv', mime: 'video/x-matroska' },
};

export function outFormatFor(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  return FORMATS[ext] || FORMATS.mp4;
}

/** Mở file, trả về thông tin cơ bản. Ném lỗi (tiếng Việt) nếu định dạng không đọc được. */
export async function probe(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const duration = await input.computeDuration();
    const v = await input.getPrimaryVideoTrack();
    const a = await input.getPrimaryAudioTrack();
    if (!v && !a) throw new Error('Không có luồng hình hoặc tiếng.');
    return {
      duration, w: v ? v.displayWidth : 0, h: v ? v.displayHeight : 0,
      vcodec: v ? v.codec : null, acodec: a ? a.codec : null,
      hasVideo: !!v,
    };
  } catch (e) {
    const err = new Error('Không đọc được file này. Hãy thử MP4, MOV, WebM hoặc MKV.');
    err.cause = e;
    throw err;
  } finally {
    try { input.dispose(); } catch (_) { /* bản cũ không có dispose */ }
  }
}

/**
 * Cắt một đoạn [start, end] giây. Trả {blob, ext}. onProgress(0..1). handle.cancel() để huỷ.
 */
export async function cutSegment(file, start, end, { mode = 'fast', onProgress, handle } = {}) {
  const fmt = outFormatFor(file);
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const target = new BufferTarget();
  const output = new Output({ format: fmt.make(), target });
  const copy = mode === 'fast'
    ? { mode: 'preferred', shiftTolerance: 600, boundaryPolicy: 'expand', boundaryTolerance: Infinity }
    : false;
  const conv = await Conversion.init({ input, output, trim: { start, end }, copy });
  if (!conv.isValid) {
    const why = conv.discardedTracks.map((d) => d.reason).join(', ');
    throw new Error('Không thể xuất đoạn này' + (why ? ' (' + why + ')' : '') + (mode === 'exact' ? '. Thử chế độ Nhanh.' : '. Thử chế độ Mã hoá lại.'));
  }
  if (handle) handle.cancel = () => conv.cancel();
  conv.onProgress = (p) => onProgress && onProgress(p);
  await conv.execute();
  const buf = target.buffer;
  if (!buf || !buf.byteLength) throw new Error('Đoạn xuất ra trống (có thể điểm cắt nằm ngoài video).');
  return { blob: new Blob([buf], { type: fmt.mime }), ext: fmt.ext };
}
