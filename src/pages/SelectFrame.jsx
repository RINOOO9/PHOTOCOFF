import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { usePhotography } from '../context/PhotographyContext';
import { getFrameThumbPath, getPhotoShape } from '../utils/frameUtils';
import { X, Check } from 'lucide-react';

const DESIGNS = [
  { id: 'denim', name: 'Denim', desc: 'Jeans with golden stitches' },
  { id: 'gingham', name: 'Picnic Plaid', desc: 'Red and cream gingham' },
  { id: 'stars', name: 'Star Patch', desc: 'Fabric stars on linen' },
];

const FRAMES = [
  ...DESIGNS.map(d => ({ ...d, id: `frame3_${d.id}`, slots: 3 })),
  { id: 'frame3_1', name: 'Classic Strip', desc: 'Wonderland night sky', slots: 3 },
  ...DESIGNS.map(d => ({ ...d, id: `frame4_${d.id}`, slots: 4 })),
  ...DESIGNS.map(d => ({ id: `frame4_${d.id}_oval`, name: `${d.name} Oval`, desc: `${d.desc}, oval photos`, slots: 4 })),
  { id: 'frame4_1', name: 'Grid Classic', desc: 'Wonderland, oval photos', slots: 4 },
];

const SelectFrame = () => {
  const navigate = useNavigate();
  const { photos, photoCount, frame, setFrame, setFramePhotosMapping } = usePhotography();

  // Filter frames by supported photo slot count
  const filteredFrames = FRAMES.filter(f => f.slots === photoCount);
  
  // Default selected frame dynamically chosen from filtered list
  const defaultFrameId = filteredFrames.length > 0 ? filteredFrames[0].id : 'frame3_denim';
  const [selectedFrame, setSelectedFrame] = useState(
    frame && filteredFrames.some(f => f.id === frame) ? frame : defaultFrameId
  );
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeFrameId, setActiveFrameId] = useState(null);
  
  // Mapping array: index maps to photo index.
  const [photoMapping, setPhotoMapping] = useState([]);

  const handleSelect = (frameId) => {
    setSelectedFrame(frameId);
    setFrame(frameId);
    const defaultMapping = [...Array(photoCount)].map((_, i) => i);
    setFramePhotosMapping(defaultMapping);
    navigate('/result');
  };

  const handleFrameClick = (frameId) => {
    setActiveFrameId(frameId);
    setPhotoMapping([...Array(photoCount)].map((_, i) => (photos[i] !== undefined ? i : null)));
    setIsModalOpen(true);
  };

  const handleConfirm = () => {
    setFrame(activeFrameId);
    setFramePhotosMapping(photoMapping);
    setIsModalOpen(false);
    navigate('/result');
  };

  return (
    <div className="min-h-dvh bg-silk flex flex-col font-sans relative">
      {/* Decorative background image */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat pointer-events-none z-0"
        style={{ backgroundImage: "url('/bg_soft.webp')" }}
      />

      <main className="relative z-10 flex-1 px-3 pt-6 pb-8 sm:p-4 md:p-6 max-w-[1100px] mx-auto w-full flex flex-col gap-4 sm:gap-6">
        <div className="text-center space-y-1.5 sm:space-y-2 flex-shrink-0">
          <h1 className="text-[34px] leading-[1.05] sm:text-4xl md:text-5xl font-display text-star">Select Your Frame</h1>
          <p className="text-wood/75 font-sans text-base max-w-xl mx-auto leading-snug text-balance">
            Tap a picture to arrange your photos, or press Select to use it as is.
          </p>
        </div>

        <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-4">
          {filteredFrames.map((frameData) => (
            <motion.div
              key={frameData.id}
              whileHover={{ y: -2 }}
              onClick={() => handleSelect(frameData.id)}
              className="bg-white rounded-[14px] sm:rounded-[20px] p-3 sm:p-4 shadow-[0_15px_40px_rgba(48,21,14,0.04)] overflow-hidden transition-all group cursor-pointer border border-transparent hover:border-wood/10 flex flex-col min-h-0 animate-fadeIn"
            >
              {/* Frame Preview - Click to open modal */}
              <div 
                className="aspect-[2/3] w-full rounded-lg sm:rounded-xl overflow-hidden relative bg-[#F8F5F2] mb-3 sm:mb-4 group-hover:ring-2 ring-wood/20 transition-all"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFrameClick(frameData.id);
                }}
              >
                <img 
                  src={getFrameThumbPath(frameData.id)} 
                  alt={frameData.name}
                  className="absolute inset-0 w-full h-full object-contain p-2"
                />
                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                  <span className="bg-white/90 text-wood px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-sm font-bold shadow-sm">
                    Arrange photos
                  </span>
                </div>
              </div>

              <h3 className="text-lg sm:text-xl font-display text-wood leading-tight">{frameData.name}</h3>
              <p className="text-sm text-wood/70 leading-snug mb-3">{frameData.desc}</p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelect(frameData.id);
                }}
                className={`mt-auto w-full h-11 rounded-full text-sm font-bold uppercase transition-colors cursor-pointer ${selectedFrame === frameData.id ? 'bg-star text-white hover:bg-[#7d0a20]' : 'bg-flax text-wood hover:bg-denim hover:text-white'}`}
              >
                {selectedFrame === frameData.id ? 'SELECTED' : 'SELECT'}
              </button>
            </motion.div>
          ))}
        </div>
      </main>

      {/* Photo Arrangement Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-wood/80 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-[#FDFBF9] w-full max-w-2xl rounded-[18px] sm:rounded-[24px] shadow-2xl p-4 sm:p-6 md:p-8 short:p-4 flex flex-col max-h-[94dvh]"
            >
              <button 
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
                className="absolute top-2 right-2 sm:top-4 sm:right-4 short:top-2 short:right-2 w-11 h-11 rounded-full flex items-center justify-center text-wood/60 hover:text-wood transition-colors cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="text-center px-9 mb-4 sm:mb-8 short:mb-3">
                <h2 className="text-[22px] leading-tight sm:text-3xl short:text-[22px] font-serif text-wood font-medium">Arrange Your Photos</h2>
                <p className="text-sm text-wood/70 mt-1 sm:mt-2 short:hidden font-sans">Select the photo order for your final composition.</p>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 px-1 sm:px-2">
                <div className={`grid gap-2.5 sm:gap-4 short:gap-2.5 short:grid-cols-2 ${photoCount === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                  {photoMapping.map((photoIndex, slotIndex) => (
                    <div key={slotIndex} className="bg-white rounded-lg sm:rounded-xl p-2 sm:p-3 short:p-2 shadow-sm border border-wood/5 grid grid-cols-[96px_1fr] items-center gap-x-3 gap-y-1 sm:flex sm:flex-col sm:items-stretch sm:gap-3 short:grid short:items-center short:gap-x-3 short:gap-y-1">
                      <div className="text-sm font-semibold text-wood/70 leading-none">Slot {slotIndex + 1}</div>
                      <div style={{ aspectRatio: getPhotoShape(photoCount).ratio }} className="w-full relative bg-wood/5 rounded-md sm:rounded-lg overflow-hidden border border-wood/10 max-sm:row-span-2 max-sm:row-start-1 short:row-span-2 short:row-start-1">
                        {photoIndex !== null && photos[photoIndex] ? (
                          <img src={photos[photoIndex]} className="w-full h-full object-cover" alt="" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-wood/50 text-sm">Empty</div>
                        )}
                      </div>
                      <div className="flex gap-1.5 sm:gap-2">
                        {photos.map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            aria-label={`Use photo ${i + 1} in slot ${slotIndex + 1}`}
                            aria-pressed={photoIndex === i}
                            onClick={() => {
                              const newMapping = [...photoMapping];
                              newMapping[slotIndex] = i;
                              setPhotoMapping(newMapping);
                            }}
                            className={`flex-1 h-10 rounded-lg text-base font-bold transition-colors cursor-pointer ${photoIndex === i ? 'bg-wood text-white' : 'bg-wood/5 text-wood/70 hover:bg-wood/10'}`}
                          >
                            {i + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 sm:mt-8 short:mt-3 flex justify-end flex-shrink-0">
                <button
                  onClick={handleConfirm}
                  className="bg-[#530F0E] text-white max-sm:w-full h-12 px-8 rounded-full text-sm font-bold uppercase shadow-lg hover:bg-[#3f0b0a] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  Confirm Frame
                  <Check className="w-4 h-4" strokeWidth={2.5} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SelectFrame;
