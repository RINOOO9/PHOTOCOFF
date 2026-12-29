// Shared frame utilities: slot configs, canvas composition.
// Frame .webp sudah transparan di area foto (dibuat oleh scripts/optimize_images.py).
// Used by Result.jsx and Recap.jsx.

export const FRAME_CONFIGS = {
  frame3_1: [
    { top: '17.11%', left: '10.0%', width: '33.75%', height: '19.67%' },
    { top: '17.11%', left: '57.42%', width: '33.75%', height: '19.67%' },
    { top: '40.72%', left: '10.25%', width: '33.75%', height: '19.67%' },
    { top: '40.72%', left: '57.58%', width: '33.75%', height: '19.67%' },
    { top: '65.06%', left: '10.25%', width: '33.75%', height: '19.67%' },
    { top: '65.06%', left: '57.58%', width: '33.75%', height: '19.67%' },
  ],
  frame4_1: [
    { top: '10.22%', left: '4.25%', width: '42.17%', height: '14.5%' },
    { top: '10.33%', left: '53.83%', width: '42.17%', height: '14.39%' },
    { top: '30.0%', left: '4.25%', width: '42.17%', height: '16.22%' },
    { top: '30.0%', left: '53.83%', width: '42.17%', height: '16.22%' },
    { top: '51.5%', left: '4.25%', width: '42.17%', height: '16.28%' },
    { top: '51.56%', left: '53.83%', width: '42.17%', height: '16.22%' },
    { top: '73.06%', left: '4.25%', width: '42.17%', height: '16.22%' },
    { top: '73.0%', left: '53.83%', width: '42.17%', height: '16.28%' },
  ],
};

export const getFrameImagePath = (frame) => {
  const map = { frame3_1: '/frame3_1.webp', frame4_1: '/frame4_1.webp' };
  return map[frame] || '/frame3_1.webp';
};

export const loadImg = (src) => new Promise((resolve, reject) => {
  const img = new window.Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

// Komposisi foto ber-frame pada canvas 1200x1800 (untuk download PNG & share)
export const composeCanvas = async (photos, photoCount, frame, framePhotosMapping) => {
  const W = 1200, H = 1800;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const configs = FRAME_CONFIGS[frame] || FRAME_CONFIGS.frame3_1;
  const dup = [];
  for (let i = 0; i < photoCount; i++) {
    const mi = framePhotosMapping?.[i] ?? i;
    dup.push(photos[mi]); dup.push(photos[mi]);
  }

  for (let i = 0; i < configs.length; i++) {
    if (!dup[i]) continue;
    const c = configs[i];
    const x = parseFloat(c.left) / 100 * W, y = parseFloat(c.top) / 100 * H;
    const w = parseFloat(c.width) / 100 * W, h = parseFloat(c.height) / 100 * H;
    const p = await loadImg(dup[i]);
    const scale = Math.max(w / p.width, h / p.height);
    const sw = w / scale, sh = h / scale;
    ctx.drawImage(p, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, x, y, w, h);
  }

  const f = await loadImg(getFrameImagePath(frame));
  ctx.drawImage(f, 0, 0, W, H);
  return canvas;
};

// Komposisi 1 foto plain full-canvas (tampilan GIF / take-photo, tanpa frame)
export const composePlainCanvas = async (photoSrc, W = 1200, H = 1800) => {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  const p = await loadImg(photoSrc);
  const scale = Math.max(W / p.width, H / p.height);
  const sw = W / scale, sh = H / scale;
  ctx.drawImage(p, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, 0, 0, W, H);
  return canvas;
};

// Foto upload dari HP bisa >10 MB; perkecil dulu supaya halaman berikutnya tetap ringan.
export const fileToPhoto = async (file, maxSide = 1600) => {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF'; // JPEG tidak punya transparansi
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    // Format yang tidak bisa didecode di sini: pakai file aslinya
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
};

export const downloadDataUrl = (dataUrl, filename) => {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
};

export const downloadBlobUrl = (blobUrl, filename) => {
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
};

// Render siklus foto (plain, tanpa frame) menjadi video webm looping —
// dipakai untuk menyimpan output "GIF" sebagai satu file. Format kotak 4:3
// seperti tampilan take-photo.
export const generateGifVideo = async (photos, perPhotoMs = 700) => {
  const W = 960, H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const stream = canvas.captureStream(30);
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise((resolve) => { recorder.onstop = resolve; });

  recorder.start();
  for (const src of photos) {
    const p = await loadImg(src);
    const scale = Math.max(W / p.width, H / p.height);
    const sw = W / scale, sh = H / scale;
    ctx.drawImage(p, (p.width - sw) / 2, (p.height - sh) / 2, sw, sh, 0, 0, W, H);
    await new Promise(r => setTimeout(r, perPhotoMs));
  }
  recorder.stop();
  await done;
  stream.getTracks().forEach(t => t.stop());

  return new Blob(chunks, { type: 'video/webm' });
};
