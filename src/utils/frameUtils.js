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
    { top: '8.5%', left: '4.25%', width: '42.17%', height: '16.22%' },
    { top: '8.5%', left: '53.83%', width: '42.17%', height: '16.22%' },
    { top: '30.0%', left: '4.25%', width: '42.17%', height: '16.22%' },
    { top: '30.0%', left: '53.83%', width: '42.17%', height: '16.22%' },
    { top: '51.5%', left: '4.25%', width: '42.17%', height: '16.28%' },
    { top: '51.56%', left: '53.83%', width: '42.17%', height: '16.22%' },
    { top: '73.06%', left: '4.25%', width: '42.17%', height: '16.22%' },
    { top: '73.0%', left: '53.83%', width: '42.17%', height: '16.28%' },
  ],
};

// Bentuk satu foto untuk tiap jumlah foto, diambil dari kotak di frame-nya.
// Dipakai di kamera, preview, dan download supaya yang terlihat = yang tercetak.
const slotRatio = ({ width, height }) => (parseFloat(width) * 1200) / (parseFloat(height) * 1800);

export const PHOTO_SHAPES = {
  3: { ratio: slotRatio(FRAME_CONFIGS.frame3_1[2]) },
  4: { ratio: slotRatio(FRAME_CONFIGS.frame4_1[2]) },
};

// Frame khas PHOTOCOFF: dua strip selebar 600 px. Angkanya (piksel cetakan
// 1200x1800) harus sama dengan LAYOUT di scripts/make_frames.py.
const STRIP_LAYOUTS = {
  3: { width: 480, top: 204, gap: 52 },
  4: { width: 496, top: 214, gap: 58 },
};
const CAPTION_WIDTHS = { denim: 400, gingham: 420, stars: 420 };

// Tempat tulisan di tiap frame (di area yang kosong), sekali untuk tiap strip.
// Angka dalam piksel cetakan 1200x1800.
const CAPTION_SPOTS = {
  frame3_1: { xs: [324, 890], y: 1728, maxWidth: 500 },
  frame4_1: { xs: [303, 900], y: 1660, maxWidth: 480 },
};

for (const count of [3, 4]) {
  const { width, top, gap } = STRIP_LAYOUTS[count];
  const height = width / PHOTO_SHAPES[count].ratio;
  const slots = Array.from({ length: count * 2 }, (_, i) => ({
    top: `${(top + Math.floor(i / 2) * (height + gap)) / 18}%`,
    left: `${((600 - width) / 2 + (i % 2) * 600) / 12}%`,
    width: `${width / 12}%`,
    height: `${height / 18}%`,
  }));
  const bottom = top + count * height + (count - 1) * gap;
  for (const [name, maxWidth] of Object.entries(CAPTION_WIDTHS)) {
    // Jendela oval hanya beda bentuk lubangnya; letak fotonya sama
    for (const id of [`frame${count}_${name}`, ...(count === 4 ? [`frame4_${name}_oval`] : [])]) {
      FRAME_CONFIGS[id] = slots;
      CAPTION_SPOTS[id] = { xs: [300, 900], y: bottom + 121, maxWidth };
    }
  }
}

export const resolveFrame = (frame) => (FRAME_CONFIGS[frame] ? frame : 'frame3_denim');

export const getPhotoShape = (photoCount) => PHOTO_SHAPES[photoCount] || PHOTO_SHAPES[3];

// Gambar `source` memenuhi area tujuan (seperti CSS object-cover)
export const drawCover = (ctx, source, sourceW, sourceH, x, y, w, h) => {
  const scale = Math.max(w / sourceW, h / sourceH);
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(source, (sourceW - sw) / 2, (sourceH - sh) / 2, sw, sh, x, y, w, h);
};

export const getFrameImagePath = (frame) => {
  return `/${resolveFrame(frame)}.webp`;
};

// Versi kecil untuk kartu pilihan dan selama frame ukuran cetak masih dimuat
export const getFrameThumbPath = (frame) => `/thumbs/${resolveFrame(frame)}.webp`;

export const preloadFrameThumbs = (count) => {
  for (const id of Object.keys(FRAME_CONFIGS)) {
    if (id.startsWith(`frame${count}_`)) new Image().src = getFrameThumbPath(id);
  }
};

export const loadImg = (src) => new Promise((resolve, reject) => {
  const img = new window.Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

const CAPTION_FONT = 'Caveat';

export const getCaptionText = (note, showDate, takenAt = new Date()) => {
  const date = takenAt.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }).replaceAll('/', '.');
  return [note.trim(), showDate && date].filter(Boolean).join('  ');
};

// Ukuran huruf mengecil untuk tulisan panjang; dipakai preview dan hasil cetak
export const getCaptionLayout = (frame, text) => {
  const spot = CAPTION_SPOTS[resolveFrame(frame)];
  return { ...spot, fontFamily: CAPTION_FONT, size: Math.min(62, Math.floor(spot.maxWidth / (text.length * 0.44))) };
};

export const drawCaption = async (ctx, frame, text) => {
  if (!text) return;
  const { xs, y, maxWidth, fontFamily, size } = getCaptionLayout(frame, text);
  const font = `700 ${size}px ${fontFamily}`;
  await document.fonts.load(font, text).catch(() => {});
  ctx.save();
  ctx.font = `${font}, cursive`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(16, 20, 42, 0.7)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  xs.forEach(x => ctx.fillText(text, x, y, maxWidth));
  ctx.restore();
};

// Komposisi foto ber-frame pada canvas 1200x1800 (untuk download PNG & share)
export const composeCanvas = async (photos, photoCount, frame, framePhotosMapping, caption = '') => {
  const W = 1200, H = 1800;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const configs = FRAME_CONFIGS[resolveFrame(frame)];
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
    drawCover(ctx, p, p.width, p.height, x, y, w, h);
  }

  const f = await loadImg(getFrameImagePath(frame));
  ctx.drawImage(f, 0, 0, W, H);
  await drawCaption(ctx, frame, caption);
  return canvas;
};

// Komposisi 1 foto polos tanpa frame, dengan rasio yang sama seperti di kamera
export const composePlainCanvas = async (photoSrc, ratio, W = 1280) => {
  const H = Math.round(W / ratio);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  const p = await loadImg(photoSrc);
  drawCover(ctx, p, p.width, p.height, 0, 0, W, H);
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

// MP4 didahulukan karena bisa disimpan ke galeri iPhone dan Android
export const getVideoType = () => ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp8', 'video/webm']
  .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));

// Perekam H.264 butuh waktu untuk siap, dan gambar di awal rekaman pertama hilang.
// Rekam canvas kecil dulu sampai data pertamanya keluar (paling lama 1,5 detik).
export const warmUpRecorder = async (mimeType) => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 240;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType });
    let n = 0;
    const timer = setInterval(() => { ctx.fillStyle = n++ % 2 ? '#fff' : '#000'; ctx.fillRect(0, 0, 320, 240); }, 33);
    await new Promise((resolve) => {
      recorder.ondataavailable = (e) => { if (e.data.size) resolve(); };
      recorder.start(100);
      setTimeout(resolve, 1500);
    });
    clearInterval(timer);
    if (recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach(t => t.stop());
  } catch { /* hanya persiapan; rekaman aslinya tetap berjalan */ }
};

// Nama file mengikuti isi videonya (mp4 atau webm)
export const downloadVideo = async (blobUrl, name) => {
  const { type } = await (await fetch(blobUrl)).blob();
  downloadBlobUrl(blobUrl, `${name}.${type.includes('mp4') ? 'mp4' : 'webm'}`);
};

// Render siklus foto (polos, tanpa frame) menjadi satu video —
// dipakai untuk menyimpan output "GIF" sebagai satu file.
export const generateGifVideo = async (photos, ratio, perPhotoMs = 700) => {
  const W = 960, H = Math.round(W / ratio / 2) * 2;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const stream = canvas.captureStream(30);
  const mimeType = getVideoType();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise((resolve) => { recorder.onstop = resolve; });

  recorder.start();
  for (const src of photos) {
    const p = await loadImg(src);
    drawCover(ctx, p, p.width, p.height, 0, 0, W, H);
    await new Promise(r => setTimeout(r, perPhotoMs));
  }
  recorder.stop();
  await done;
  stream.getTracks().forEach(t => t.stop());

  return new Blob(chunks, { type: recorder.mimeType });
};
