import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

const STAR = 'M0 -22 L6.2 -7 L22 -6.2 L9.8 3.8 L13.8 19.4 L0 10.6 L-13.8 19.4 L-9.8 3.8 L-22 -6.2 L-6.2 -7Z';

// Kamera instan; fotonya keluar dari bawah saat kartu disorot
export const CameraArt = () => (
  <svg viewBox="0 0 320 300" className="h-full w-auto overflow-visible" aria-hidden="true">
    <defs>
      <linearGradient id="cam-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FBF4E6" />
        <stop offset="1" stopColor="#E9DABD" />
      </linearGradient>
      <radialGradient id="cam-lens" cx="0.35" cy="0.3" r="0.9">
        <stop offset="0" stopColor="#6C7BB8" />
        <stop offset="0.45" stopColor="#2B3560" />
        <stop offset="1" stopColor="#10142A" />
      </radialGradient>
    </defs>

    <g className="transition-transform duration-500 ease-out group-hover:translate-y-7">
      <rect x="96" y="120" width="140" height="164" rx="5" fill="#2a0610" opacity="0.28" />
      <rect x="90" y="112" width="140" height="164" rx="5" fill="#fff" />
      <rect x="102" y="124" width="116" height="118" fill="#2B3560" />
      <circle cx="142" cy="196" r="17" fill="#F3A0AA" />
      <path d="M112 242c0-20 13-30 30-30s30 10 30 30z" fill="#F3A0AA" />
      <circle cx="182" cy="202" r="16" fill="#E9DABD" />
      <path d="M154 242c0-18 12-27 28-27s28 9 28 27z" fill="#E9DABD" />
    </g>

    <rect x="222" y="26" width="42" height="24" rx="8" fill="#2B3560" />
    <rect x="36" y="46" width="260" height="170" rx="30" fill="#2a0610" opacity="0.3" />
    <rect x="28" y="38" width="260" height="170" rx="30" fill="url(#cam-body)" />
    <path d="M28 150h260v28a30 30 0 0 1-30 30H58a30 30 0 0 1-30-30z" fill="#D9C5A0" />
    <rect x="28" y="140" width="260" height="5" fill="#9C1230" />
    <rect x="28" y="145" width="260" height="5" fill="#F3A0AA" />
    <rect x="28" y="150" width="260" height="5" fill="#2B3560" />
    <rect x="78" y="190" width="164" height="8" rx="4" fill="#4b3b22" />

    <rect x="50" y="58" width="50" height="32" rx="8" fill="#2B3560" />
    <rect x="55" y="63" width="40" height="22" rx="4" fill="#fff" />
    <path d="M55 63h40l-24 22H55z" fill="#DCE3F5" />
    <rect x="222" y="58" width="44" height="32" rx="8" fill="#2B3560" />
    <rect x="229" y="65" width="30" height="18" rx="3" fill="#10142A" />

    <circle cx="164" cy="120" r="60" fill="#2a0610" opacity="0.2" />
    <circle cx="160" cy="114" r="60" fill="#fff" />
    <circle cx="160" cy="114" r="48" fill="#9C1230" />
    <circle cx="160" cy="114" r="37" fill="url(#cam-lens)" />
    <circle cx="160" cy="114" r="15" fill="#0B0E1E" />
    <ellipse cx="146" cy="98" rx="10" ry="6.5" fill="#fff" opacity="0.85" transform="rotate(-35 146 98)" />
    <path d={STAR} transform="translate(252 118) rotate(12)" fill="#9C1230" />
  </svg>
);

// Tiga cetakan yang mengembang saat kartu disorot
export const PrintsArt = () => (
  <div className="relative h-full aspect-square" aria-hidden="true">
    {[
      { n: 4, className: '-rotate-12 -translate-x-[44%] group-hover:-rotate-[18deg] group-hover:-translate-x-[62%]' },
      { n: 2, className: 'rotate-12 translate-x-[44%] group-hover:rotate-[18deg] group-hover:translate-x-[62%]' },
      { n: 5, className: '-rotate-2 group-hover:-translate-y-2' },
    ].map(({ n, className }) => (
      <img
        key={n}
        src={`/bghomepage_${n}.webp`}
        alt=""
        className={`absolute top-[6%] left-[24%] w-[52%] border-[4px] sm:border-[6px] border-white rounded-[4px] shadow-[4px_8px_0_rgba(16,20,42,0.28)] transition-transform duration-500 ease-out ${className}`}
      />
    ))}
  </div>
);

// Pilihan jumlah foto memakai frame aslinya
export const FrameArt = ({ src, tilt }) => (
  <div
    className={`relative h-full aspect-[2/3] border-[4px] sm:border-[6px] border-white rounded-[4px] bg-flax shadow-[4px_8px_0_rgba(16,20,42,0.28)] transition-transform duration-500 ease-out group-hover:rotate-0 group-hover:-translate-y-2 ${tilt}`}
    aria-hidden="true"
  >
    <img src={src} alt="" className="w-full h-full" />
  </div>
);

const TONES = {
  star: 'bg-star',
  denim: 'bg-denim',
};

// Kartu seperti stiker kain: tepi putih tebal, gambar keluar dari bingkai, pita motif di tengah
const ChoiceCard = ({ tone, title, description, onClick, children }) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileHover={{ y: -6 }}
    whileTap={{ scale: 0.98 }}
    transition={{ type: 'spring', stiffness: 300, damping: 22 }}
    className="group relative flex flex-col w-full text-left rounded-[22px] sm:rounded-[32px] border-[6px] sm:border-[10px] border-white bg-white shadow-[0_2px_0_rgba(48,21,14,0.12),0_18px_36px_rgba(48,21,14,0.22)] cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-denim"
  >
    <span className={`relative flex justify-center h-[clamp(112px,37vw,150px)] sm:h-[200px] short:h-[104px] rounded-t-[16px] sm:rounded-t-[22px] ${TONES[tone]}`}>
      <span className="stitched !absolute inset-0 rounded-[inherit] text-white" />
      <span className="absolute left-0 right-0 -top-7 sm:-top-12 short:-top-7 bottom-3 sm:bottom-5 short:bottom-3 flex justify-center">{children}</span>
    </span>
    <span className="relative z-10 block h-6 sm:h-9 short:h-5 bg-plaid" />
    <span className="flex flex-1 flex-col gap-1.5 sm:gap-2 p-3 sm:p-5 short:p-3">
      <span className="flex items-center justify-between gap-2 font-display text-xl sm:text-3xl short:text-xl leading-none text-wood">
        {title}
        <ArrowRight className="hidden sm:block w-7 h-7 flex-shrink-0 text-star transition-transform group-hover:translate-x-1" strokeWidth={2.5} />
      </span>
      <span className="text-sm sm:text-base short:text-sm leading-snug text-wood/75">{description}</span>
    </span>
  </motion.button>
);

export default ChoiceCard;
