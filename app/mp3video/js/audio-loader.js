// Giải mã file âm thanh bằng AudioContext.decodeAudioData (MP3/WAV/OGG… tuỳ trình duyệt).
// Trả về PCM từng kênh (tối đa 2 kênh), sampleRate, duration. Không gửi file đi đâu cả.

/** Tạo AudioContext dùng chung (trình duyệt chỉ cho tạo sau thao tác của người dùng). */
export function createAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error('Trình duyệt không hỗ trợ Web Audio');
  return new Ctx();
}

/**
 * @param {File|Blob} file
 * @param {AudioContext} ctx
 * @returns {Promise<{channels: Float32Array[], sampleRate: number, numberOfChannels: number, duration: number}>}
 */
export async function loadAudio(file, ctx) {
  const buf = await file.arrayBuffer();
  // decodeAudioData làm "đứt" ArrayBuffer nên phải truyền buffer mới
  const decoded = await ctx.decodeAudioData(buf);
  const n = Math.min(2, decoded.numberOfChannels);
  const channels = [];
  for (let c = 0; c < n; c++) channels.push(decoded.getChannelData(c).slice());
  return {
    channels,
    sampleRate: decoded.sampleRate,
    numberOfChannels: n,
    duration: decoded.duration,
  };
}
