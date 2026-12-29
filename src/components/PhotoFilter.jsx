import { useEffect, useRef } from 'react';
import { drawCover, loadImg } from '../utils/frameUtils';
import { FILTERS, applyFilter } from '../utils/filters';

// Pratinjau filter digambar di canvas, sama seperti foto hasilnya. Jangan diganti
// mix-blend-mode: di Safari/iPhone campuran warna CSS tidak muncul di atas video.
const PREVIEW_W = 800;
const previewClass = 'absolute inset-0 w-full h-full pointer-events-none';

const drawPreview = (canvas, source, width, height, filter, mirrored) => {
  const ctx = canvas.getContext('2d');
  ctx.save();
  if (mirrored) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  drawCover(ctx, source, width, height, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  applyFilter(ctx, filter, canvas.width, canvas.height);
};

export const FilteredVideo = ({ videoRef, filter, ratio }) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const video = videoRef.current;
    if (filter === 'none' || !video) return;
    const perFrame = Boolean(video.requestVideoFrameCallback);
    let handle;
    const draw = () => {
      if (!canvasRef.current) return; // halaman sudah ditinggalkan
      if (video.videoWidth) drawPreview(canvasRef.current, video, video.videoWidth, video.videoHeight, filter, true);
      handle = perFrame ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    };
    draw();
    return () => (perFrame ? video.cancelVideoFrameCallback(handle) : cancelAnimationFrame(handle));
  }, [videoRef, filter]);
  if (filter === 'none') return null;
  return <canvas ref={canvasRef} width={PREVIEW_W} height={Math.round(PREVIEW_W / ratio)} className={previewClass} aria-hidden="true" />;
};

export const FilteredImage = ({ src, filter, ratio }) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    if (filter === 'none') return;
    let cancelled = false;
    loadImg(src).then((img) => {
      if (!cancelled) drawPreview(canvasRef.current, img, img.width, img.height, filter, false);
    }).catch(() => { /* foto aslinya tetap terlihat di bawahnya */ });
    return () => { cancelled = true; };
  }, [src, filter, ratio]);
  if (filter === 'none') return null;
  return <canvas ref={canvasRef} width={PREVIEW_W} height={Math.round(PREVIEW_W / ratio)} className={previewClass} aria-hidden="true" />;
};

export const FilterPicker = ({ value, onChange }) => (
  <div className="flex p-1 gap-0.5 rounded-full bg-white shadow-[0_4px_14px_rgba(48,21,14,0.12)]" role="group" aria-label="Photo filter">
    {FILTERS.map(({ id, name, swatch }) => (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        aria-pressed={value === id}
        className={`inline-flex items-center gap-1.5 h-10 px-3 sm:px-3.5 short:px-3 rounded-full text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${value === id ? 'bg-denim text-white' : 'text-wood/75 hover:bg-flax/60'}`}
      >
        <span className="hidden sm:block short:hidden w-3.5 h-3.5 rounded-full border border-white/70" style={{ background: swatch }} />
        {name}
      </button>
    ))}
  </div>
);
