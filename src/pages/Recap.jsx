import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Download, Loader2, Check, Play, Image as ImageIcon, Film } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePhotography } from '../context/PhotographyContext';
import PrintPreview from '../components/PrintPreview';
import StoryButton from '../components/StoryButton';
import { KEEP_DAYS } from '../utils/cloudRecap';
import {
  composeCanvas,
  composePlainCanvas,
  generateGifVideo,
  getCaptionText,
  getPhotoShape,
  downloadDataUrl,
  downloadVideo,
} from '../utils/frameUtils';

const TABS = [
  { id: 'live', label: 'Live', icon: Play },
  { id: 'photo', label: 'Photo', icon: ImageIcon },
  { id: 'gif', label: 'GIF', icon: Film },
];

const wait = (ms) => new Promise(r => setTimeout(r, ms));

const videoName = (name) => `photocoff-${name}-${Date.now()}`;

const fileName = (name, ext) => `${videoName(name)}.${ext}`;

const savePose = (src, name) => downloadDataUrl(src, fileName(name, 'jpg'));

const SaveIconButton = ({ label, onClick, disabled, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={`flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
  >
    <Download className="w-5 h-5" strokeWidth={2.25} />
  </button>
);

const Recap = () => {
  const navigate = useNavigate();
  const {
    photos, photoCount, frame, framePhotosMapping,
    liveClips, deletedPhotos, retakenPhotos, resetAll, printNote, showDate, takenAt, isShared, clipsPending,
  } = usePhotography();

  const savedClips = (liveClips || []).filter(Boolean);
  const hasLive = savedClips.length > 0;
  const showLive = hasLive || clipsPending; // video dari QR bisa menyusul setelah fotonya
  const hasPhotos = photos && photos.length > 0;
  const { ratio } = getPhotoShape(photoCount);

  const [activeTab, setActiveTab] = useState(showLive ? 'live' : 'photo');
  const [gifIndex, setGifIndex] = useState(0);
  const [saving, setSaving] = useState(''); // nama output yang sedang disimpan
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (activeTab !== 'gif' || photos.length <= 1) return;
    const timer = setInterval(() => setGifIndex(prev => (prev + 1) % photos.length), 700);
    return () => clearInterval(timer);
  }, [activeTab, photos.length]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleStartOver = () => { resetAll(); navigate('/'); };

  const savePhoto = async () => {
    const canvas = await composeCanvas(photos, photoCount, frame, framePhotosMapping, getCaptionText(printNote, showDate, takenAt));
    downloadDataUrl(canvas.toDataURL('image/png'), fileName('print', 'png'));
  };

  const saveLive = async () => {
    for (let i = 0; i < savedClips.length; i++) {
      if (i > 0) await wait(600);
      await downloadVideo(savedClips[i], videoName(`live-${i + 1}`));
    }
  };

  const saveGif = async () => {
    try {
      const blob = await generateGifVideo(photos, ratio);
      await downloadVideo(URL.createObjectURL(blob), videoName('gif'));
    } catch {
      // Browser tidak bisa merekam video: simpan tiap foto secara terpisah
      for (let i = 0; i < photos.length; i++) {
        const canvas = await composePlainCanvas(photos[i], ratio);
        downloadDataUrl(canvas.toDataURL('image/png'), fileName(`gif-frame-${i + 1}`, 'png'));
        await wait(400);
      }
    }
  };

  const outputs = [
    { id: 'photo', name: 'Framed photo', detail: 'PNG, ready to print', save: savePhoto },
    ...(hasLive ? [{ id: 'live', name: 'Live photos', detail: `${savedClips.length} video clip${savedClips.length > 1 ? 's' : ''}`, save: saveLive }] : []),
    { id: 'gif', name: 'GIF', detail: 'All your poses in one short video', save: saveGif },
  ];

  const runSave = async (items, doneMessage) => {
    if (saving) return;
    try {
      for (const [i, item] of items.entries()) {
        if (i > 0) await wait(600);
        setSaving(item.name);
        await item.save();
      }
      setToast(doneMessage);
    } catch (err) {
      console.error('Save error:', err);
      setToast('That did not save. Please try again.');
    } finally {
      setSaving('');
    }
  };

  const outtakes = [
    ...(deletedPhotos || []).map(src => ({ src, label: 'Deleted' })),
    ...(retakenPhotos || []).map(src => ({ src, label: 'Retaken' })),
  ];

  if (!hasPhotos) {
    return (
      <div className="bg-fabric min-h-dvh flex items-center justify-center px-5">
        <div className="max-w-md text-center space-y-5">
          <h1 className="font-display text-4xl sm:text-5xl leading-[1.05] text-star">No photos here yet</h1>
          <p className="text-lg text-wood/80">Photos only show up in the browser that took them. Start a session to make some.</p>
          <button
            type="button"
            onClick={handleStartOver}
            className="inline-flex items-center gap-2.5 h-14 px-8 stitched rounded-full bg-star hover:bg-[#7d0a20] text-white text-lg font-bold transition-colors cursor-pointer"
          >
            <Camera className="w-5 h-5" strokeWidth={2.25} />
            Start a session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh text-wood">
      <div className="bg-fabric fixed inset-0" aria-hidden="true" />

      <main className="relative">
        {/* Hasil cetak + simpan */}
        <section className="mx-auto max-w-[1040px] min-h-dvh px-5 max-[359px]:px-4 pt-24 pb-14 lg:py-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:gap-16 lg:grid-cols-[auto_400px] short:grid-cols-[auto_minmax(0,1fr)] short:gap-8 short:items-start lg:justify-center items-center">
          <div className="flex flex-col items-center gap-6">
            <motion.div
              initial={{ opacity: 0, y: -40, rotate: 3 }}
              animate={{ opacity: 1, y: 0, rotate: -2 }}
              transition={{ type: 'spring', stiffness: 120, damping: 14 }}
              className="relative bg-white p-3 sm:p-4 shadow-[0_2px_0_rgba(48,21,14,0.12),0_22px_44px_rgba(48,21,14,0.28)]"
            >
              <span className="bg-plaid absolute z-10 -top-4 left-1/2 w-32 h-8 -ml-16 rotate-2 shadow-[0_2px_4px_rgba(48,21,14,0.25)]" aria-hidden="true" />
              <PrintPreview
                tab={activeTab}
                gifIndex={gifIndex}
                className={activeTab === 'gif' ? 'w-[min(74vw,400px)] short:w-[min(38vw,400px)]' : 'h-[min(66svh,105vw)] lg:h-[70svh] min-h-[250px] max-h-[640px]'}
              />
            </motion.div>

            <div className="flex p-1 gap-1 rounded-full bg-white shadow-[0_6px_18px_rgba(48,21,14,0.14)]" role="group" aria-label="Preview type">
              {TABS.filter(tab => tab.id !== 'live' || showLive).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-pressed={activeTab === id}
                  className={`inline-flex items-center gap-2 h-11 px-5 max-[359px]:px-3.5 rounded-full text-base font-semibold transition-colors cursor-pointer ${activeTab === id ? 'bg-denim text-white' : 'text-wood/75 hover:bg-flax/60'}`}
                >
                  <Icon className="w-4 h-4" strokeWidth={2.25} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Di HP teks berada di atas kertas putih supaya terbaca di atas motif */}
          <div className="space-y-6 w-full max-w-[460px] mx-auto lg:mx-0 max-lg:bg-white max-lg:rounded-[28px] max-lg:p-5 max-lg:pt-6 max-lg:shadow-[0_14px_34px_rgba(48,21,14,0.2)]">
            <div className="space-y-2">
              <h1 className="font-display text-[38px] sm:text-[46px] leading-[1.04] text-star lg:max-w-[270px]">Your prints are ready</h1>
              <p className="text-lg text-wood/80">
                {photos.length} poses, {(takenAt || new Date()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>

            <button
              type="button"
              onClick={() => runSave(outputs, 'Everything is saved')}
              disabled={Boolean(saving)}
              className="stitched w-full h-16 rounded-full bg-star hover:bg-[#7d0a20] disabled:hover:bg-star text-white text-lg font-bold inline-flex items-center justify-center gap-3 shadow-[0_10px_22px_rgba(156,18,48,0.32)] transition-colors cursor-pointer disabled:cursor-wait"
            >
              {saving ? <Loader2 className="w-6 h-6 animate-spin" /> : <Download className="w-6 h-6" strokeWidth={2.25} />}
              {saving ? `Saving ${saving.toLowerCase().replace('gif', 'GIF')}...` : 'Save everything'}
            </button>

            {clipsPending && (
              <p className="flex items-center gap-2 text-base text-wood/80" role="status">
                <Loader2 className="w-5 h-5 shrink-0 animate-spin text-star" aria-hidden="true" />
                Your live photos are on the way. Wait a moment to save them too.
              </p>
            )}

            <StoryButton />

            <ul className="lg:bg-white lg:rounded-[22px] lg:px-5 py-1 divide-y divide-wood/10 lg:shadow-[0_10px_26px_rgba(48,21,14,0.12)]">
              {outputs.map(output => (
                <li key={output.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-lg font-bold leading-tight">{output.name}</p>
                    <p className="text-[15px] text-wood/70">{output.detail}</p>
                  </div>
                  <SaveIconButton
                    label={`Save ${output.name}`}
                    onClick={() => runSave([output], `${output.name} saved`)}
                    disabled={Boolean(saving)}
                    className="bg-flax text-wood hover:bg-denim hover:text-white"
                  />
                </li>
              ))}
            </ul>

            <p className="text-[15px] text-wood/75">{isShared
                ? `Anyone with this link can see these photos. They are deleted ${KEEP_DAYS} days after the session.`
                : 'Save before you leave. Your photos disappear when this tab is closed.'}</p>
          </div>
        </section>

        {/* Pose terpilih sebagai rol film */}
        <section className="bg-denim text-white py-10 sm:py-14">
          <h2 className="font-display text-3xl sm:text-4xl px-5 mx-auto max-w-[1040px] mb-6">Every pose you kept</h2>
          <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-max min-w-full bg-[#141a33]">
              <div className="film-holes" aria-hidden="true" />
              <div className="flex justify-center gap-3 px-5">
                {photos.map((src, index) => (
                  <figure key={index} className="film-frame relative flex-shrink-0 rounded-[6px] overflow-hidden" style={{ aspectRatio: ratio, '--ratio': ratio, '--count': photos.length }}>
                    <img src={src} className="w-full h-full object-cover" alt={`Pose ${index + 1}`} />
                    <SaveIconButton
                      label={`Save pose ${index + 1}`}
                      onClick={() => savePose(src, `pose-${index + 1}`)}
                      className="absolute right-2 bottom-2 bg-white text-wood hover:bg-star hover:text-white"
                    />
                  </figure>
                ))}
              </div>
              <div className="film-holes" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* Foto yang dihapus / diulang */}
        {outtakes.length > 0 && (
          <section className="bg-flax py-10 sm:py-14 px-5">
            <div className="mx-auto max-w-[1040px]">
              <h2 className="font-display text-3xl sm:text-4xl text-wood">Outtakes</h2>
              <p className="text-lg text-wood/80 mt-1 mb-8">You skipped these, but they are still yours to keep.</p>
              <div className="flex flex-wrap gap-x-5 gap-y-7 sm:gap-x-8">
                {outtakes.map((item, index) => (
                  <figure
                    key={index}
                    className={`bg-white p-2.5 pb-2 w-[calc(50%-10px)] sm:w-[220px] shadow-[0_10px_22px_rgba(48,21,14,0.2)] ${['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2'][index % 4]}`}
                  >
                    <img src={item.src} className="w-full object-cover" style={{ aspectRatio: ratio }} alt={`${item.label} photo`} />
                    <figcaption className="flex items-center justify-between pt-2 pl-1 text-base font-semibold">
                      {item.label}
                      <SaveIconButton
                        label={`Save ${item.label.toLowerCase()} photo`}
                        onClick={() => savePose(item.src, `outtake-${index + 1}`)}
                        className="text-wood hover:bg-star hover:text-white"
                      />
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="bg-plaid h-12 sm:h-16" aria-hidden="true" />
        <section className="bg-star text-white px-5 py-12 sm:py-16 text-center space-y-6">
          <h2 className="font-display text-4xl sm:text-5xl leading-[1.05]">One more round?</h2>
          <button
            type="button"
            onClick={handleStartOver}
            className="inline-flex items-center gap-2.5 h-14 px-8 stitched rounded-full bg-white text-star hover:bg-flax text-lg font-bold transition-colors cursor-pointer"
          >
            <Camera className="w-5 h-5" strokeWidth={2.25} />
            Start a new session
          </button>
        </section>
      </main>

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 30, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-6 left-1/2 z-[60] w-max max-w-[90vw] bg-wood text-white px-6 py-3 rounded-full text-base font-semibold shadow-xl flex items-center gap-2.5"
          >
            <Check className="w-5 h-5 text-cashmere" strokeWidth={2.5} /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Recap;
