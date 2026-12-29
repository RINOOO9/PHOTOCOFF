import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Share2, RotateCcw, X, Link, ArrowRight, QrCode, Play, Image, Film, CalendarDays } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePhotography } from '../context/PhotographyContext';
import {
  composeCanvas,
  composePlainCanvas,
  downloadDataUrl,
  downloadVideo,
  getCaptionText,
  getPhotoShape,
} from '../utils/frameUtils';
import PrintPreview from '../components/PrintPreview';
import PhotoPrinter from '../components/PhotoPrinter';
import RecapQr from '../components/RecapQr';
import StoryButton from '../components/StoryButton';
import { KEEP_DAYS, getShareOrigin, publishRecap } from '../utils/cloudRecap';

const WhatsAppIcon = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.42 9.864-9.864.002-2.637-1.03-5.115-2.906-6.99C16.257 1.875 13.777 1.84 11.994 1.84c-5.438 0-9.863 4.42-9.867 9.864 0 1.73.465 3.42 1.345 4.922L2.463 20.35l3.96-.91c-.001-.285-.001-1.077 0-1.077-.042.062.137-.091.224-.131z" />
    <path d="M17.472 14.382c-.302-.151-1.787-.882-2.063-.982-.277-.1-.478-.151-.68.151-.202.302-.782.982-.96 1.182-.178.2-.355.226-.657.076-.301-.15-1.272-.469-2.422-1.494-.894-.797-1.498-1.782-1.674-2.083-.177-.302-.019-.465.132-.615.136-.135.302-.353.454-.53.151-.177.202-.302.302-.503.101-.2.05-.377-.025-.527-.075-.15-.68-1.64-.932-2.245-.246-.59-.496-.51-.68-.52-.177-.01-.38-.01-.583-.01-.203 0-.533.076-.812.379-.279.302-1.065 1.042-1.065 2.541s1.09 2.946 1.242 3.147c.152.202 2.146 3.277 5.197 4.59.726.313 1.292.5 1.735.64.73.232 1.393.199 1.918.121.585-.087 1.787-.73 2.039-1.433.253-.703.253-1.306.177-1.432-.076-.127-.279-.203-.581-.354z" />
  </svg>
);

const InstagramIcon = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const TABS = [
  { id: 'live', label: 'Live Photo', icon: Play },
  { id: 'photo', label: 'Photo', icon: Image },
  { id: 'gif', label: 'GIF', icon: Film },
];

const Result = () => {
  const resultRef = useRef(null);
  const navigate = useNavigate();
  const { photos, photoCount, frame, framePhotosMapping, resetAll, liveClips, printNote, setPrintNote, showDate, setShowDate } = usePhotography();
  const caption = getCaptionText(printNote, showDate);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [isWhatsAppFormOpen, setIsWhatsAppFormOpen] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState('');

  // Live Photo tampil pertama; foto hasil upload tidak punya clip, jadi langsung ke Photo
  const [activeTab, setActiveTab] = useState(liveClips?.length ? 'live' : 'photo');

  // GIF slideshow (no frame, plain photos)
  const [gifIndex, setGifIndex] = useState(0);

  // GIF auto-slideshow timer (no frame)
  useEffect(() => {
    if (activeTab !== 'gif') return;
    const timer = setInterval(() => {
      setGifIndex(prev => (prev + 1) % photoCount);
    }, 700);
    return () => clearInterval(timer);
  }, [activeTab, photoCount]);

  // Unggah untuk QR. Perubahan tulisan ditunda sebentar supaya tidak mengunggah tiap huruf.
  const [recapLink, setRecapLink] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const hasPublishedRef = useRef(false);
  useEffect(() => {
    if (!photos?.length) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setRecapLink({ status: 'loading' });
      try {
        const { path, uploaded } = await publishRecap({
          photos, clips: liveClips, photoCount, frame,
          mapping: framePhotosMapping, note: printNote, showDate,
        });
        const url = getShareOrigin() + path;
        hasPublishedRef.current = true;
        if (!cancelled) setRecapLink({ status: 'ready', url, isUploading: true });
        await uploaded;
        if (!cancelled) setRecapLink({ status: 'ready', url });
      } catch (err) {
        console.error('Recap upload error:', err);
        if (!cancelled) setRecapLink({ status: 'error' });
      }
    }, hasPublishedRef.current ? 900 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [photos, liveClips, photoCount, frame, framePhotosMapping, printNote, showDate, attempt]);

  if (!photos || photos.length === 0) {
    return (
      <div className="min-h-dvh px-5 bg-[#FDFBF9] flex items-center justify-center">
        <button onClick={() => navigate('/')} className="text-wood hover:text-wood/60 transition-colors font-sans text-base font-semibold underline underline-offset-4 min-h-11 cursor-pointer">
          No photos found. Go back to start.
        </button>
      </div>
    );
  }

  const isLiveTab = activeTab === 'live';
  const isGifTab = activeTab === 'gif';

  const handleDownload = async () => {
    try {
      if (isLiveTab && liveClips && liveClips.length > 0) {
        // Download all live video clips sequentially
        for (let i = 0; i < liveClips.length; i++) {
          if (!liveClips[i]) continue;
          await new Promise(r => setTimeout(r, i * 600));
          await downloadVideo(liveClips[i], `photocoff-live-${i + 1}-${Date.now()}`);
        }
        return;
      }
      if (isGifTab) {
        const canvas = await composePlainCanvas(photos[gifIndex], getPhotoShape(photoCount).ratio);
        downloadDataUrl(canvas.toDataURL('image/png', 1.0), `photocoff-gif-${Date.now()}.png`);
        return;
      }
      // Photo mode: canvas compose with frame
      const canvas = await composeCanvas(photos, photoCount, frame, framePhotosMapping, caption);
      downloadDataUrl(canvas.toDataURL('image/png', 1.0), `photocoff-${Date.now()}.png`);
    } catch (err) {
      console.error('Download error:', err);
    }
  };

  const handleShare = async () => {
    try {
      let canvas;
      if (isGifTab) {
        canvas = await composePlainCanvas(photos[gifIndex], getPhotoShape(photoCount).ratio);
      } else {
        // Live Photo & Photo: bagikan hasil ber-frame
        canvas = await composeCanvas(photos, photoCount, frame, framePhotosMapping, caption);
      }
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/png', 1.0));
      const file = new File([blob], `photocoff-${Date.now()}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'PhotoCoff' });
      } else {
        setIsShareModalOpen(true);
      }
    } catch {
      setIsShareModalOpen(true);
    }
  };

  const sendWhatsAppDirect = () => {
    if (!whatsappNumber.trim()) return;
    let num = whatsappNumber.replace(/[^0-9]/g, '');
    if (num.startsWith('0')) num = '62' + num.substring(1);
    const text = `Look at my photobooth from PhotoCoff! ${recapLink.url}`;
    window.open(`https://api.whatsapp.com/send?phone=${num}&text=${encodeURIComponent(text)}`, '_blank');
    setIsWhatsAppFormOpen(false); setIsShareModalOpen(false);
  };

  const shareInstagram = () => {
    navigator.clipboard.writeText(recapLink.url);
    setShowToast(true); setTimeout(() => setShowToast(false), 2500);
    window.open('https://www.instagram.com/', '_blank');
  };

  const copyLink = () => {
    navigator.clipboard.writeText(recapLink.url);
    setShowToast(true); setTimeout(() => setShowToast(false), 2500);
  };

  const handleStartOver = () => { resetAll(); navigate('/'); };

  return (
    <div className="min-h-dvh bg-silk py-6 sm:py-8 px-4 flex flex-col items-center justify-center gap-5 sm:gap-6 font-sans relative overflow-y-auto">
      <div className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none z-0" style={{ backgroundImage: "url('/bg_soft.webp')" }} />

      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-1.5 flex-shrink-0 relative z-10">
        <h1 className="text-4xl sm:text-5xl md:text-6xl short:text-4xl font-display text-star">There u go!</h1>
        <div className="h-[1px] w-10 sm:w-12 bg-wood/20 mx-auto" />
      </motion.div>

      {/* Main Content */}
      <div className="flex-1 w-full max-w-[950px] flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12 lg:gap-20 px-2 relative z-10">
        {/* Left: Frame Preview + Tabs */}
        <div className="flex-shrink-0 flex flex-col items-center gap-5">
          <PhotoPrinter printKey={activeTab}>
          <div ref={resultRef} className="bg-white p-2.5 pt-4 pb-3 sm:p-3.5 sm:pt-5 sm:pb-4 flex flex-col gap-2 items-center justify-center">
            <PrintPreview
              tab={activeTab}
              gifIndex={gifIndex}
              className={`rounded-sm ${isGifTab ? 'w-[min(76vw,400px)] md:w-[min(400px,100vw_-_508px)]' : 'h-[46svh] sm:h-[50svh] md:h-[min(52svh,150vw_-_762px)] min-h-[290px] max-h-[620px]'}`}
            />
          </div>
          </PhotoPrinter>

          {/* Tab Switcher */}
          <div className="flex bg-[#EFE6DC] rounded-full p-1 gap-1">
            {TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const disabled = tab.id === 'live' && (!liveClips || liveClips.length === 0);
              return (
                <button
                  key={tab.id}
                  onClick={() => !disabled && setActiveTab(tab.id)}
                  disabled={disabled}
                  className={`flex items-center gap-1.5 h-11 px-3 sm:px-4 rounded-full text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive ? 'bg-[#30150E] text-white shadow-md' : disabled ? 'text-wood/35 cursor-not-allowed' : 'text-wood/70 hover:text-wood hover:bg-white/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* GIF photo selector */}
          {isGifTab && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setGifIndex(i)}
                  className={`flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${gifIndex === i ? 'border-[#91545B] ring-2 ring-[#91545B]/20' : 'border-wood/10 hover:border-wood/30'}`}
                >
                  <img src={photos[i]} className="w-full h-full object-cover" alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: QR + Actions */}
        <div className="flex flex-col gap-4 sm:gap-5 w-full max-w-sm md:w-[320px] shrink-0">
          {!isGifTab && (
            <div className="flex items-center gap-2 w-full">
              <input
                type="text"
                value={printNote}
                onChange={(e) => setPrintNote(e.target.value)}
                maxLength={24}
                placeholder="Write on your print"
                aria-label="Write on your print"
                className="flex-1 min-w-0 h-12 px-5 max-[359px]:px-4 rounded-full bg-white border-2 border-wood/15 focus:border-denim outline-none text-base text-wood placeholder:text-wood/55"
              />
              <button
                type="button"
                onClick={() => setShowDate(!showDate)}
                aria-pressed={showDate}
                className={`inline-flex items-center gap-1.5 h-12 px-4 rounded-full border-2 text-base font-semibold transition-colors cursor-pointer ${showDate ? 'bg-denim border-denim text-white' : 'bg-white border-wood/15 text-wood/75'}`}
              >
                <CalendarDays className="w-4 h-4" strokeWidth={2.25} />
                <span className="max-[359px]:sr-only">Date</span>
              </button>
            </div>
          )}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.15 }} className="bg-[#FAF0E6]/95 rounded-[24px] border border-wood/10 p-5 sm:p-6 flex flex-col items-center text-center shadow-[0_15px_30px_rgba(48,21,14,0.04)]">
            <div className="w-10 h-10 rounded-full bg-[#FCE6DF] flex items-center justify-center text-[#91545B] mb-3">
              <QrCode className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base sm:text-lg font-serif font-bold text-wood">Scan for Recap</h3>
            <p className="text-sm text-[#725A54] mt-1 mb-3 leading-snug font-sans max-w-[250px]">
              {recapLink.status === 'error'
                ? 'The upload did not work. Check your internet connection.'
                : `Anyone with this QR can see your photos. Deleted after ${KEEP_DAYS} days.`}
            </p>
            <RecapQr url={recapLink.url} status={recapLink.status} onOpen={() => navigate('/recap')} onRetry={() => setAttempt(attempt + 1)} />
            {/* Tingginya tetap supaya kartu tidak bergeser saat unggahan selesai */}
            <p className="h-5 mt-2 text-sm font-semibold text-star" role="status">
              {recapLink.isUploading && 'Sending photos, keep this page open'}
            </p>
            <button onClick={() => navigate('/recap')} className="h-11 px-4 -mb-2 flex items-center gap-1.5 text-base text-[#7a4249] hover:text-star font-sans font-bold transition-colors cursor-pointer">
              Open Recap <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>

          <div className="flex flex-col items-center gap-3">
            <div className="flex gap-2 sm:gap-3 w-full">
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleDownload} className="stitched flex-1 h-12 flex items-center justify-center gap-2 bg-star hover:bg-[#7d0a20] text-white rounded-full font-sans text-sm font-bold uppercase transition-colors cursor-pointer">
                <Download className="w-4 h-4" strokeWidth={2.25} />
                DOWNLOAD
              </motion.button>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleShare} className="stitched flex-1 h-12 flex items-center justify-center gap-2 bg-denim hover:bg-[#1d2547] text-white rounded-full font-sans text-sm font-bold uppercase transition-colors cursor-pointer">
                <Share2 className="w-4 h-4" strokeWidth={2.25} />
                SHARE
              </motion.button>
            </div>
            <StoryButton />
            <button onClick={handleStartOver} className="h-11 px-4 flex items-center gap-2 text-wood/70 hover:text-wood transition-colors font-sans text-base font-semibold cursor-pointer">
              <RotateCcw className="w-4 h-4" strokeWidth={2.25} /> Start over
            </button>
          </div>
        </div>
      </div>

      {/* Share Modal */}
      <AnimatePresence>
        {isShareModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setIsShareModalOpen(false); setIsWhatsAppFormOpen(false); }} className="absolute inset-0 bg-wood/75 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-[#FDFBF9] w-full max-w-md rounded-[20px] sm:rounded-[28px] shadow-2xl p-5 sm:p-6 md:p-8 short:p-4 max-h-full overflow-y-auto flex flex-col items-center border border-wood/5 z-10">
              <button onClick={() => { setIsShareModalOpen(false); setIsWhatsAppFormOpen(false); }} aria-label="Close" className="absolute top-2 right-2 sm:top-4 sm:right-4 short:top-2 short:right-2 z-10 w-11 h-11 rounded-full flex items-center justify-center text-wood/60 hover:text-wood transition-colors cursor-pointer">
                <X className="w-6 h-6" />
              </button>

              {isWhatsAppFormOpen ? (
                <div className="w-full flex flex-col items-center space-y-4">
                  <div className="text-center w-full mb-2">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#E8F8F0] short:hidden flex items-center justify-center mx-auto mb-3 text-[#25D366] shadow-sm"><WhatsAppIcon className="w-5 h-5 sm:w-6 sm:h-6" /></div>
                    <h3 className="text-lg sm:text-xl font-serif font-bold text-wood">Send to WhatsApp</h3>
                    <p className="text-sm text-wood/75 mt-1 font-sans leading-relaxed">Enter phone number to send recap link.</p>
                  </div>
                  <div className="w-full space-y-3">
                    <input type="tel" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="e.g. 08123456789" aria-label="Phone number" className="w-full px-4 h-12 bg-[#FFF9F6] border border-wood/10 rounded-xl font-sans text-base text-wood focus:outline-none focus:ring-2 focus:ring-[#91545B]/20 focus:border-[#91545B] transition-all" autoFocus />
                    <div className="flex gap-2.5 pt-2">
                      <button onClick={() => setIsWhatsAppFormOpen(false)} className="flex-1 h-12 border border-wood/20 hover:bg-wood/5 rounded-xl font-sans text-base font-bold text-wood/80 cursor-pointer">Back</button>
                      <button onClick={sendWhatsAppDirect} className="flex-1 h-12 bg-[#25D366] hover:bg-[#20ba59] text-white rounded-xl font-sans text-base font-bold shadow-md cursor-pointer">Send</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center">
                  <div className="text-center w-full mb-4 sm:mb-6">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#FCE6DF] short:hidden flex items-center justify-center mx-auto mb-3 sm:mb-4 animate-bounce"><Share2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#91545B]" /></div>
                    <h3 className="text-xl sm:text-2xl font-serif font-bold text-wood">Share Your Portrait</h3>
                  </div>
                  <div className="flex flex-col gap-2.5 sm:gap-3.5 w-full">
                    <button onClick={() => setIsWhatsAppFormOpen(true)} disabled={!recapLink.url} className="disabled:opacity-40 disabled:cursor-not-allowed w-full flex items-center justify-between p-3 sm:p-4 bg-[#E8F8F0] hover:bg-[#D5F2E1] rounded-[14px] sm:rounded-[18px] group cursor-pointer border border-[#c3ecd4]">
                      <div className="flex items-center gap-2.5 sm:gap-3.5"><div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-md"><WhatsAppIcon className="w-4 h-4 sm:w-5 sm:h-5" /></div><div className="text-left"><div className="text-base font-bold text-wood font-sans">WhatsApp</div></div></div>
                      <ArrowRight className="w-3.5 h-3.5 text-wood/40 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button onClick={shareInstagram} disabled={!recapLink.url} className="disabled:opacity-40 disabled:cursor-not-allowed w-full flex items-center justify-between p-3 sm:p-4 bg-[#FFF0F3] hover:bg-[#FFE0E6] rounded-[14px] sm:rounded-[18px] group cursor-pointer border border-[#ffd2dc]">
                      <div className="flex items-center gap-2.5 sm:gap-3.5"><div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-tr from-[#FD1D1D] via-[#F56040] to-[#E1306C] text-white flex items-center justify-center shadow-md"><InstagramIcon className="w-4 h-4 sm:w-5 sm:h-5" /></div><div className="text-left"><div className="text-base font-bold text-wood font-sans">Instagram</div></div></div>
                      <ArrowRight className="w-3.5 h-3.5 text-wood/40 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button onClick={copyLink} disabled={!recapLink.url} className="disabled:opacity-40 disabled:cursor-not-allowed w-full flex items-center justify-between p-3 sm:p-4 bg-[#FFF9F6] hover:bg-[#FCE6DF] rounded-[14px] sm:rounded-[18px] group cursor-pointer border border-wood/5">
                      <div className="flex items-center gap-2.5 sm:gap-3.5"><div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#30150E] text-white flex items-center justify-center shadow-md"><Link className="w-4 h-4" /></div><div className="text-left"><div className="text-base font-bold text-wood font-sans">Copy Link</div></div></div>
                      <ArrowRight className="w-3.5 h-3.5 text-wood/40 group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div initial={{ opacity: 0, y: 50, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.9 }} className="fixed bottom-6 sm:bottom-8 z-[60] bg-[#30150E] text-white px-5 py-3 rounded-full text-base font-semibold whitespace-nowrap shadow-xl flex items-center gap-2 border border-white/10">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" /> Link copied
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Result;
