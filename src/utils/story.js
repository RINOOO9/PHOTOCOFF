// Cetakan di atas latar kain, ukuran story 1080x1920: gambar diam dan video.
import { FRAME_CONFIGS, composeCanvas, drawCaption, drawCover, getFrameImagePath, loadImg, resolveFrame, warmUpRecorder } from './frameUtils';

const W = 1080, H = 1920;
const CARD_W = 800, CARD_H = 1200, BORDER = 26;
const VIDEO_MS = 6000;

const newCanvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

// Titik nol pindah ke pojok kiri atas cetakan yang miring. Letaknya di area yang
// tidak tertutup nama akun (atas) dan kolom balasan (bawah).
const onCard = (ctx, draw) => {
  ctx.save();
  ctx.translate(W / 2, 925);
  ctx.rotate(-2 * Math.PI / 180);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);
  ctx.imageSmoothingQuality = 'high';
  draw();
  ctx.restore();
};

const drawBackdrop = async (ctx) => {
  ctx.drawImage(await loadImg('/bg_landingpage_mobile.webp'), 0, 0, W, H);
  onCard(ctx, () => {
    ctx.shadowColor = 'rgba(48, 21, 14, 0.42)';
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 26;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-BORDER, -BORDER, CARD_W + BORDER * 2, CARD_H + BORDER * 2);
  });
};

// Selotip kain, seperti di Recap
const drawTape = async (ctx) => {
  const tape = await loadImg('/plaid_band.webp');
  onCard(ctx, () => {
    ctx.translate(CARD_W / 2, -BORDER);
    ctx.rotate(4 * Math.PI / 180);
    ctx.shadowColor = 'rgba(48, 21, 14, 0.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    drawCover(ctx, tape, tape.width, tape.height, -150, -38, 300, 76);
  });
};

export const composeStory = async ({ photos, photoCount, frame, mapping, caption }) => {
  const card = await composeCanvas(photos, photoCount, frame, mapping, caption);
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  await drawBackdrop(ctx);
  onCard(ctx, () => ctx.drawImage(card, 0, 0, CARD_W, CARD_H));
  await drawTape(ctx);
  return canvas;
};

// Ukuran 1080x1920 butuh H.264 level 4.0 ke atas (akhiran 28)
export const getStoryVideoType = () => ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4D0028', 'video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm']
  .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));

const loadClip = async (src) => {
  const video = Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true });
  await video.play();
  return video;
};

// Rekam story bergerak ke `canvas` (sekaligus jadi pratinjaunya). Berjalan sesuai
// waktu asli, jadi video 6 detik butuh sekitar 6 detik.
export const recordStory = async (canvas, { photos, clips, frame, mapping, caption }, { signal, onProgress }) => {
  Object.assign(canvas, { width: W, height: H });
  const ctx = canvas.getContext('2d');

  // Bagian yang diam digambar sekali: latar di bawah foto, frame dan selotip di atasnya
  const back = newCanvas(W, H), front = newCanvas(W, H), print = newCanvas(1200, 1800);
  await drawBackdrop(back.getContext('2d'));
  print.getContext('2d').drawImage(await loadImg(getFrameImagePath(frame)), 0, 0, 1200, 1800);
  await drawCaption(print.getContext('2d'), frame, caption);
  onCard(front.getContext('2d'), () => front.getContext('2d').drawImage(print, 0, 0, CARD_W, CARD_H));
  await drawTape(front.getContext('2d'));

  // Foto tanpa clip tetap tampil sebagai gambar diam
  const warmUp = warmUpRecorder(getStoryVideoType());
  const sources = await Promise.all(photos.map((photo, i) => (clips[i] ? loadClip(clips[i]) : loadImg(photo))));
  await warmUp;
  const slots = FRAME_CONFIGS[resolveFrame(frame)].map((slot, i) => {
    const row = Math.floor(i / 2); // tiap foto dicetak dua kali: kolom kiri dan kanan
    return {
      source: sources[mapping?.[row] ?? row],
      box: [parseFloat(slot.left) * CARD_W / 100, parseFloat(slot.top) * CARD_H / 100, parseFloat(slot.width) * CARD_W / 100, parseFloat(slot.height) * CARD_H / 100],
    };
  });
  const draw = () => {
    ctx.drawImage(back, 0, 0);
    onCard(ctx, () => slots.forEach(({ source, box }) => {
      if (source) drawCover(ctx, source, source.videoWidth || source.width, source.videoHeight || source.height, ...box);
    }));
    ctx.drawImage(front, 0, 0);
  };

  const stream = canvas.captureStream(30);
  try {
    signal.throwIfAborted();
    draw();
    const recorder = new MediaRecorder(stream, { mimeType: getStoryVideoType(), videoBitsPerSecond: 8000000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = (e) => reject(e.error);
    });
    recorder.start();

    // Browser menghentikan gambar saat halaman disembunyikan (pindah tab atau
    // aplikasi), jadi rekamannya ikut dijeda supaya videonya tidak macet.
    let start = performance.now(), pausedAt = 0;
    const followVisibility = () => {
      if (document.hidden && recorder.state === 'recording') {
        recorder.pause();
        pausedAt = performance.now();
      } else if (!document.hidden && recorder.state === 'paused') {
        recorder.resume();
        start += performance.now() - pausedAt;
      }
    };
    document.addEventListener('visibilitychange', followVisibility);
    await new Promise((resolve) => {
      let last = 0;
      const tick = (now) => {
        if (signal.aborted || recorder.state === 'inactive') return resolve();
        if (recorder.state === 'recording' && now - last > 30) { // cukup ~30 gambar per detik
          last = now;
          draw();
          onProgress(Math.min(1, Math.max(0, now - start) / VIDEO_MS));
          if (now - start >= VIDEO_MS) return resolve();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    document.removeEventListener('visibilitychange', followVisibility);
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    signal.throwIfAborted();
    return new Blob(chunks, { type: recorder.mimeType.split(';')[0] });
  } finally {
    stream.getTracks().forEach(t => t.stop());
    sources.forEach((s) => { if (s?.pause) { s.pause(); s.removeAttribute('src'); s.load(); } });
  }
};
