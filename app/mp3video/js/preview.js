// Xem trước: dùng thẻ <audio> làm đồng hồ chính, rAF vẽ lại theo audio.currentTime.
// Cùng renderFrame với xuất file; chỉ khác là canvas xem trước nhỏ hơn cho mượt.
import { renderFrame, prepareBackground, makeCanvas } from './renderer.js';

const PREVIEW_SHORT = 540; // cạnh ngắn của khung xem trước (px)

export class Preview {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLAudioElement} audio
   * @param {(t:number)=>void} [onTime] gọi mỗi khi đồng hồ thay đổi (để cập nhật thanh tiến độ)
   */
  constructor(canvas, audio, onTime) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = audio;
    this.onTime = onTime || (() => {});
    this.data = null;
    this.raf = 0;
    this.onPlay = () => this.loop();
    this.onPause = () => { this.stopLoop(); this.draw(); };
    this.onSeek = () => this.draw();
    audio.addEventListener('play', this.onPlay);
    audio.addEventListener('pause', this.onPause);
    audio.addEventListener('ended', this.onPause);
    audio.addEventListener('seeked', this.onSeek);
  }

  /** Gán dữ liệu hình (kích thước đầy đủ); xem trước tự thu nhỏ và làm lại nền. */
  setData(data) {
    const scale = Math.min(1, PREVIEW_SHORT / Math.min(data.w, data.h));
    const w = Math.max(2, Math.round(data.w * scale)), h = Math.max(2, Math.round(data.h * scale));
    this.canvas.width = w;
    this.canvas.height = h;
    const pdata = { ...data, w, h };
    pdata.bg = prepareBackground(pdata);
    this.data = pdata;
    this.draw();
  }

  /** Vẽ đúng khung ứng với audio.currentTime hiện tại. */
  draw() {
    if (!this.data) return;
    const t = this.audio.currentTime || 0;
    renderFrame(this.ctx, t, this.data);
    this.onTime(t);
  }

  loop() {
    this.stopLoop();
    const tick = () => {
      this.draw();
      if (!this.audio.paused && !this.audio.ended) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  destroy() {
    this.stopLoop();
    this.audio.removeEventListener('play', this.onPlay);
    this.audio.removeEventListener('pause', this.onPause);
    this.audio.removeEventListener('ended', this.onPause);
    this.audio.removeEventListener('seeked', this.onSeek);
  }
}
