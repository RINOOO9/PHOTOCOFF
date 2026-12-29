import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, ArrowLeft, Trash2, Plus, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePhotography } from '../context/PhotographyContext';
import { fileToPhoto, getFrameThumbPath, getPhotoShape, preloadFrameThumbs } from '../utils/frameUtils';
import { filterPhoto } from '../utils/filters';
import { FilterPicker, FilteredImage } from '../components/PhotoFilter';
import ChoiceCard, { CameraArt, PrintsArt, FrameArt } from '../components/ChoiceCard';

const stepMotion = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
};

const StepHeading = ({ title, children }) => (
  <div className="space-y-2 text-center short:pt-14">
    <h1 className="font-display text-[34px] sm:text-5xl short:text-3xl leading-[1.05] text-star">{title}</h1>
    <p className="text-wood/80 text-base sm:text-lg short:text-base max-w-[34ch] sm:max-w-none mx-auto text-balance">{children}</p>
  </div>
);

const BackButton = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="group inline-flex items-center gap-2 h-12 px-5 max-[379px]:px-4 rounded-full bg-white border-2 border-wood/15 text-wood text-base font-semibold hover:border-wood/50 transition-colors cursor-pointer"
  >
    <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" strokeWidth={2.5} />
    Back
  </button>
);

const CHOICES = 'grid grid-cols-2 gap-3 sm:gap-10 w-full max-w-[720px] pt-7 sm:pt-12 short:pt-9 short:gap-4 short:col-start-2 short:row-span-2';

// HP dimiringkan: judul dan tombol Back di kiri, pilihan di kanan
const STEP = 'relative w-full max-w-5xl flex flex-col items-center gap-5 sm:gap-6 short:grid short:grid-cols-[minmax(0,230px)_minmax(0,1fr)] short:gap-x-6 short:gap-y-4 short:justify-items-center';

const SelectMethod = () => {
  const navigate = useNavigate();
  const { setMethod, setPhotos, setPhotoCount } = usePhotography();
  const [step, setStep] = useState(1);
  const [selectedMethod, setSelectedMethod] = useState(null); // 'camera' or 'upload'
  const fileInputRef = useRef(null);
  const [uploadPhotoCount, setUploadPhotoCount] = useState(null);
  const [uploadFilter, setUploadFilter] = useState('none');
  const [uploadedFiles, setUploadedFiles] = useState([]);

  const handleTakePhoto = () => {
    setMethod('camera');
    setSelectedMethod('camera');
    setStep(2);
  };

  const handleImportGallery = () => {
    setSelectedMethod('upload');
    setStep(2);
  };

  const handleSelectCount = (count) => {
    setPhotoCount(count);
    preloadFrameThumbs(count); // siap sebelum halaman pilih frame dibuka
    if (selectedMethod === 'camera') {
      navigate('/studio');
    } else {
      // Upload flow: transition to Upload Manager (step 3)
      setUploadPhotoCount(count);
      setStep(3);
    }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const maxAllowed = uploadPhotoCount || 3;
    const currentCount = uploadedFiles.length;
    const remaining = maxAllowed - currentCount;
    if (remaining <= 0) return;

    // Reset input value so same files can be re-uploaded if deleted
    e.target.value = '';

    const newPhotos = await Promise.all(files.slice(0, remaining).map(file => fileToPhoto(file)));
    setUploadedFiles(prev => [...prev, ...newPhotos].slice(0, maxAllowed));
  };

  const handleDeleteUploaded = (indexToDelete) => {
    setUploadedFiles(prev => prev.filter((_, idx) => idx !== indexToDelete));
  };

  const handleUploadNext = async () => {
    if (uploadedFiles.length === uploadPhotoCount) {
      setPhotos(await Promise.all(uploadedFiles.map(src => filterPhoto(src, uploadFilter))));
      setMethod('upload');
      navigate('/select-frame');
    }
  };

  const handleUploadBack = () => {
    setUploadedFiles([]);
    setUploadFilter('none');
    setStep(2);
  };

  return (
    <div className="bg-fabric min-h-dvh flex flex-col items-center justify-center px-4 pt-[max(43vw,24dvh)] pb-6 sm:py-10 short:pt-4 short:pb-4 relative overflow-hidden">
      <AnimatePresence mode="wait">
        {step === 1 ? (
          <motion.div key="step1" {...stepMotion} className={STEP}>
            <StepHeading title="Pick a way to start">Take new photos here, or use ones you already have.</StepHeading>
            <div className={CHOICES}>
              <ChoiceCard tone="star" title="Take photos" description="Use the camera. You get 3 seconds to pose for each shot." onClick={handleTakePhoto}>
                <CameraArt />
              </ChoiceCard>
              <ChoiceCard tone="denim" title="Import photos" description="Pick photos from the gallery on this device." onClick={handleImportGallery}>
                <PrintsArt />
              </ChoiceCard>
            </div>
          </motion.div>
        ) : step === 2 ? (
          <motion.div key="step2" {...stepMotion} className={STEP}>
            <StepHeading title="How many photos?">Each photo is printed twice, so you can share a strip.</StepHeading>
            <div className={CHOICES}>
              <ChoiceCard tone="star" title="3 photos" description="Three big photos on each strip." onClick={() => handleSelectCount(3)}>
                <FrameArt src={getFrameThumbPath('frame3_denim')} tilt="-rotate-3" />
              </ChoiceCard>
              <ChoiceCard tone="denim" title="4 photos" description="Four wide photos on each strip." onClick={() => handleSelectCount(4)}>
                <FrameArt src={getFrameThumbPath('frame4_gingham')} tilt="rotate-3" />
              </ChoiceCard>
            </div>
            <BackButton onClick={() => { setStep(1); setSelectedMethod(null); }} />
          </motion.div>
        ) : (
          <motion.div key="step3" {...stepMotion} className="relative w-full max-w-4xl flex flex-col items-center gap-6 sm:gap-8">
            <StepHeading title="Add your photos">
              {uploadedFiles.length} of {uploadPhotoCount} added. They are cropped to fit the frame.
            </StepHeading>

            <div className={`grid gap-3 sm:gap-4 w-full short:max-w-[400px] ${uploadPhotoCount === 4 ? 'grid-cols-2 max-w-[640px]' : 'grid-cols-3 max-w-[720px]'}`}>
              {[...Array(uploadPhotoCount)].map((_, i) => (
                <div
                  key={i}
                  style={{ aspectRatio: getPhotoShape(uploadPhotoCount).ratio }}
                  className="relative isolate w-full rounded-[16px] sm:rounded-[22px] border-[5px] sm:border-[8px] border-white bg-white shadow-[0_10px_24px_rgba(48,21,14,0.16)] overflow-hidden"
                >
                  {uploadedFiles[i] ? (
                    <>
                      <img src={uploadedFiles[i]} className="w-full h-full object-cover rounded-[10px]" alt={`Uploaded ${i + 1}`} />
                      <FilteredImage src={uploadedFiles[i]} filter={uploadFilter} ratio={getPhotoShape(uploadPhotoCount).ratio} />
                      <button
                        type="button"
                        onClick={() => handleDeleteUploaded(i)}
                        aria-label={`Remove photo ${i + 1}`}
                        className="absolute top-1.5 right-1.5 w-10 h-10 flex items-center justify-center bg-black/55 hover:bg-star rounded-full text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={2} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label={`Add photo ${i + 1}`}
                      className="w-full h-full flex flex-col items-center justify-center gap-1 rounded-[10px] bg-flax/60 hover:bg-flax text-wood text-base font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-6 h-6" strokeWidth={2} />
                      {i + 1}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {uploadedFiles.length > 0 && <FilterPicker value={uploadFilter} onChange={setUploadFilter} />}

            <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
              <BackButton onClick={handleUploadBack} />
              {uploadedFiles.length < uploadPhotoCount ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 h-12 px-7 max-[379px]:px-4 stitched rounded-full bg-denim hover:bg-[#1d2547] text-white text-base font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" strokeWidth={2.5} />
                  Choose photos
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleUploadNext}
                  className="inline-flex items-center gap-2 h-12 px-7 max-[379px]:px-4 stitched rounded-full bg-star hover:bg-[#7d0a20] text-white text-base font-semibold transition-colors cursor-pointer"
                >
                  Pick a frame
                  <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />
    </div>
  );
};

export default SelectMethod;
