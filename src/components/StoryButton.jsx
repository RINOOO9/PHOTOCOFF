import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Loader2, Share2, Smartphone, X } from 'lucide-react';
import { usePhotography } from '../context/PhotographyContext';
import { downloadBlobUrl, getCaptionText } from '../utils/frameUtils';
import { composeStory, getStoryVideoType, recordStory } from '../utils/story';

const toStory = (blob) => {
  const ext = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4' }[blob.type] || 'webm';
  return {
    status: 'ready',
    url: URL.createObjectURL(blob),
    file: new File([blob], `photocoff-story-${Date.now()}.${ext}`, { type: blob.type }),
  };
};

// Gambar dan video disiapkan sebelum tombol Share ditekan: di iPhone, menu bagikan
// hanya boleh dibuka langsung setelah sentuhan, tidak setelah menunggu proses lain.
const StoryDialog = ({ onClose }) => {
  const { photos, photoCount, frame, framePhotosMapping: mapping, liveClips: clips, printNote, showDate, takenAt } = usePhotography();
  const caption = getCaptionText(printNote, showDate, takenAt);
  const canvasRef = useRef(null);
  const [kind, setKind] = useState('photo');
  const [videoWanted, setVideoWanted] = useState(false);
  const [stories, setStories] = useState({ photo: { status: 'loading' }, video: { status: 'loading' } });
  const [progress, setProgress] = useState(0);
  const story = stories[kind];
  const hasVideo = clips?.some(Boolean) && Boolean(getStoryVideoType());

  useEffect(() => {
    let cancelled = false;
    composeStory({ photos, photoCount, frame, mapping, caption })
      .then((canvas) => new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Story kosong'))), 'image/jpeg', 0.93);
      }))
      .then((blob) => { if (!cancelled) setStories(prev => ({ ...prev, photo: toStory(blob) })); })
      .catch((err) => {
        console.error('Story error:', err);
        if (!cancelled) setStories(prev => ({ ...prev, photo: { status: 'error' } }));
      });
    return () => { cancelled = true; };
  }, [photos, photoCount, frame, mapping, caption]);

  // Video baru direkam saat pilihannya dibuka, lalu disimpan selama jendela ini terbuka
  useEffect(() => {
    if (!videoWanted) return;
    const controller = new AbortController();
    const { signal } = controller;
    recordStory(canvasRef.current, { photos, clips, frame, mapping, caption }, { signal, onProgress: setProgress })
      .then((blob) => { if (!signal.aborted) setStories(prev => ({ ...prev, video: toStory(blob) })); })
      .catch((err) => {
        if (signal.aborted) return;
        console.error('Story video error:', err);
        setStories(prev => ({ ...prev, video: { status: 'error' } }));
      });
    return () => controller.abort();
  }, [videoWanted, photos, clips, frame, mapping, caption]);

  // Lepaskan file dari memori saat diganti atau jendela ditutup
  const { url: photoUrl } = stories.photo;
  const { url: videoUrl } = stories.video;
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  useEffect(() => {
    const closeOnEscape = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const canShare = story.file && navigator.canShare?.({ files: [story.file] });

  const save = () => downloadBlobUrl(story.url, story.file.name);

  const share = async () => {
    try {
      await navigator.share({ files: [story.file] });
    } catch (err) {
      if (err.name !== 'AbortError') save(); // AbortError: pengguna menutup menu bagikan
    }
  };

  const button = 'stitched flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-full text-white text-base font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait';
  const isRecording = kind === 'video' && story.status === 'loading';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 short:p-3">
      <div className="absolute inset-0 bg-wood/75" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Your story" className="relative bg-white rounded-[28px] shadow-2xl p-5 w-full max-w-[380px] max-h-full overflow-y-auto flex flex-col items-center gap-4 short:p-4 short:max-w-[520px] short:grid short:grid-cols-[auto_1fr] short:grid-rows-[auto_auto_1fr] short:gap-x-6 short:gap-y-3">
        <div className="flex items-center justify-between w-full short:col-start-2">
          <h2 className="font-display text-2xl text-star">Your story</h2>
          <button type="button" onClick={onClose} autoFocus aria-label="Close" className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-wood/70 hover:bg-flax transition-colors cursor-pointer">
            <X className="w-6 h-6" />
          </button>
        </div>
        {hasVideo && (
          <div className="flex w-full p-1 gap-1 rounded-full bg-flax/70 short:col-start-2" role="group" aria-label="Story type">
            {[['photo', 'Photo'], ['video', 'Video']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => { setKind(id); if (id === 'video') setVideoWanted(true); }}
                aria-pressed={kind === id}
                className={`flex-1 h-10 rounded-full text-base font-semibold transition-colors cursor-pointer ${kind === id ? 'bg-denim text-white' : 'text-wood hover:bg-flax'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="relative h-[min(100dvh_-_290px,540px)] min-h-[220px] max-w-full short:h-[calc(100dvh_-_56px)] short:col-start-1 short:row-start-1 short:row-span-3 aspect-[9/16] rounded-[18px] overflow-hidden bg-flax flex items-center justify-center text-center">
          {videoWanted && stories.video.status === 'loading' && (
            <canvas ref={canvasRef} className={`absolute inset-0 w-full h-full ${kind === 'video' ? '' : 'invisible'}`} aria-hidden="true" />
          )}
          {story.status === 'ready' && (kind === 'video'
            ? <video src={story.url} className="w-full h-full object-cover" autoPlay loop muted playsInline aria-label="Your moving story" />
            : <img src={story.url} className="w-full h-full object-cover" alt="Your print on a 1080 by 1920 story" />)}
          {story.status === 'loading' && kind === 'photo' && <Loader2 className="w-8 h-8 animate-spin text-star" aria-label="Making your story" />}
          {story.status === 'error' && <p role="alert" className="px-6 text-base text-wood">Your story could not be made. Close this and try again.</p>}
        </div>
        {isRecording ? (
          <div className="w-full h-12 flex flex-col justify-center gap-2 short:col-start-2 short:self-end">
            <p className="text-base font-semibold text-wood text-center leading-none">Recording your video...</p>
            <div className="h-2 rounded-full bg-flax overflow-hidden" role="progressbar" aria-label="Recording" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full bg-star rounded-full origin-left" style={{ transform: `scaleX(${progress})` }} />
            </div>
          </div>
        ) : (
          <div className="flex gap-3 w-full short:col-start-2 short:self-end">
            <button type="button" onClick={save} disabled={story.status !== 'ready'} className={`${button} bg-star hover:bg-[#7d0a20]`}>
              <Download className="w-5 h-5" strokeWidth={2.25} />
              Save
            </button>
            {canShare && (
              <button type="button" onClick={share} className={`${button} bg-denim hover:bg-[#1d2547]`}>
                <Share2 className="w-5 h-5" strokeWidth={2.25} />
                Share
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const StoryButton = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-full bg-flax hover:bg-[#dfcba4] text-wood text-base font-bold transition-colors cursor-pointer"
      >
        <Smartphone className="w-5 h-5" strokeWidth={2.25} />
        Make a story
      </button>
      {open && createPortal(<StoryDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
};

export default StoryButton;
