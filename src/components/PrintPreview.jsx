import { useState } from 'react';
import { usePhotography } from '../context/PhotographyContext';
import { FRAME_CONFIGS, getCaptionLayout, getCaptionText, getFrameImagePath, getFrameThumbPath, getPhotoShape, resolveFrame } from '../utils/frameUtils';

// Preview hasil: 'live' & 'photo' di dalam frame, 'gif' foto polos bergantian.
// Ukuran diatur lewat className (tinggi atau lebar); rasionya mengikuti isi.
const PrintPreview = ({ tab, gifIndex = 0, className = '' }) => {
  const { photos, photoCount, frame, framePhotosMapping, liveClips, printNote, showDate, takenAt } = usePhotography();
  const [loadedFrame, setLoadedFrame] = useState(null);

  if (tab === 'gif') {
    return (
      <div className={`relative overflow-hidden bg-wood/5 ${className}`} style={{ aspectRatio: getPhotoShape(photoCount).ratio }}>
        <img src={photos[gifIndex % photos.length]} className="absolute inset-0 w-full h-full object-cover" alt={`GIF ${gifIndex + 1}`} />
      </div>
    );
  }

  const configs = FRAME_CONFIGS[resolveFrame(frame)];
  const caption = getCaptionText(printNote, showDate, takenAt);
  const layout = getCaptionLayout(frame, caption);

  return (
    <div className={`relative overflow-hidden bg-wood/5 aspect-[2/3] [container-type:size] ${className}`}>
      {configs.map(({ top, left, width, height }, slotIndex) => {
        // Tiap foto dicetak dua kali: kolom kiri dan kanan
        const slot = Math.floor(slotIndex / 2);
        const photoIndex = framePhotosMapping?.[slot] ?? slot;
        const clip = tab === 'live' ? liveClips?.[photoIndex] : null;
        const src = photos[photoIndex];
        if (!clip && !src) return null;
        return (
          <div key={slotIndex} className="absolute overflow-hidden" style={{ top, left, width, height }}>
            {clip ? (
              <video src={clip} poster={src} className="w-full h-full object-cover" autoPlay loop muted playsInline preload="auto" />
            ) : (
              <img src={src} className="w-full h-full object-cover" alt={`Slot ${slotIndex + 1}`} />
            )}
          </div>
        );
      })}
      {/* Versi kecil tampil dulu sampai frame ukuran cetak selesai dimuat */}
      {loadedFrame !== frame && <img src={getFrameThumbPath(frame)} className="absolute inset-0 w-full h-full" alt="" />}
      <img
        key={frame}
        src={getFrameImagePath(frame)}
        onLoad={() => setLoadedFrame(frame)}
        className={`absolute inset-0 w-full h-full ${loadedFrame === frame ? '' : 'opacity-0'}`}
        alt="Frame"
      />
      {caption && layout.xs.map(x => (
        <span
          key={x}
          className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-bold leading-none text-white"
          style={{
            left: `${x / 12}%`,
            top: `${layout.y / 18}%`,
            fontFamily: `${layout.fontFamily}, cursive`,
            fontSize: `${layout.size / 12}cqw`,
            textShadow: '0 1px 3px rgba(16, 20, 42, 0.7)',
          }}
        >
          {caption}
        </span>
      ))}
    </div>
  );
};

export default PrintPreview;
