import { loadImg } from './frameUtils';

// Tiap filter adalah lapisan warna [mode campuran, warna].
// Pratinjau dan foto hasil sama-sama digambar lewat applyFilter,
// jadi yang terlihat di kamera = yang tersimpan, juga di Safari.
export const FILTERS = [
  { id: 'none', name: 'Original', swatch: '#F3A0AA', layers: [] },
  { id: 'mono', name: 'B&W', swatch: '#6b6b6b', layers: [['color', '#808080']] },
  { id: 'sepia', name: 'Sepia', swatch: '#8F6B45', layers: [['color', '#8F6A42'], ['multiply', '#FFEBCC'], ['screen', '#3A2A1C']] },
  { id: 'warm', name: 'Warm', swatch: '#F0A04B', layers: [['soft-light', 'rgba(255, 140, 40, 0.65)'], ['multiply', '#FFF1DC']] },
];

export const getFilterLayers = (id) => FILTERS.find(f => f.id === id)?.layers ?? [];

export const applyFilter = (ctx, id, w, h) => {
  for (const [mode, color] of getFilterLayers(id)) {
    ctx.save();
    ctx.globalCompositeOperation = mode;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
};

// Untuk foto yang sudah jadi (hasil upload)
export const filterPhoto = async (src, id) => {
  if (getFilterLayers(id).length === 0) return src;
  const img = await loadImg(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.width; canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  applyFilter(ctx, id, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.92);
};
