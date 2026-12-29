import { useLayoutEffect, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';

const STAR = 'M0 -22 L6.2 -7 L22 -6.2 L9.8 3.8 L13.8 19.4 L0 10.6 L-13.8 19.4 L-9.8 3.8 L-22 -6.2 L-6.2 -7Z';
const REPRINT_MS = 30000;

// Kertas turun tersendat, lalu berayun sebentar sebelum diam
const PRINT = {
  y: ['-101%', '-72%', '-71%', '-40%', '-39%', '0%', '0%', '0%', '0%'],
  rotateX: [-26, -24, -22, -20, -18, -14, 7, -3, 0],
  transition: { duration: 3.4, times: [0, 0.2, 0.27, 0.45, 0.52, 0.76, 0.86, 0.94, 1], ease: 'easeInOut' },
};
const HIDDEN = { y: '-101%', rotateX: -26, opacity: 1 };
const DROP = { y: '14%', opacity: 0, transition: { duration: 0.4, ease: 'easeIn' } };

const isTyping = () => document.activeElement?.tagName === 'INPUT';

// Mesin cetak foto 3D; tiap sisi badannya elemen terpisah.
// Mencetak saat dibuka, setiap `printKey` berganti, lalu berulang tiap 30 detik.
const PhotoPrinter = ({ printKey, children }) => {
  const reduceMotion = useReducedMotion();
  const paper = useAnimationControls();
  const [printing, setPrinting] = useState(!reduceMotion);

  // Layout effect: kertas sudah tersembunyi sebelum isi tab yang baru sempat terlihat
  useLayoutEffect(() => {
    if (reduceMotion) return;
    let cancelled = false;

    const print = async () => {
      paper.set(HIDDEN);
      setPrinting(true);
      await paper.start(PRINT);
      if (!cancelled) setPrinting(false);
    };
    const reprint = async () => {
      // Jangan sembunyikan cetakan yang sedang ditulisi
      if (isTyping()) return;
      await paper.start(DROP);
      if (!cancelled) print();
    };

    print();
    const timer = setInterval(reprint, REPRINT_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
      paper.stop();
    };
  }, [printKey, paper, reduceMotion]);

  return (
    <div className="pt-9 sm:pt-10 [perspective:1100px]">
      <div className="relative flex flex-col items-center [transform-style:preserve-3d]">
        <div className="printer self-stretch -mx-5 sm:-mx-8">
          <motion.div
            className="absolute inset-0 [transform-style:preserve-3d]"
            animate={printing ? { x: [0, -1, 1, 0] } : { x: 0 }}
            transition={printing ? { duration: 0.16, repeat: Infinity } : { duration: 0.1 }}
          >
            <div className="printer-top bg-plaid" />
            <div className="printer-side printer-side-left" />
            <div className="printer-side printer-side-right" />

            <div className="printer-front">
              <div className="stitched !absolute inset-0 rounded-[inherit] text-flax" />
              <div className="absolute inset-x-3.5 sm:inset-x-6 top-3 sm:top-4 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 sm:gap-2 font-display text-lg sm:text-2xl leading-none text-white [text-shadow:0_1px_0_#e8c8cf,0_2px_0_#5f0717,0_4px_5px_rgba(0,0,0,0.35)]">
                  <svg viewBox="-24 -24 48 48" className="w-6 h-6 sm:w-8 sm:h-8 drop-shadow-[0_3px_2px_rgba(0,0,0,0.35)]" aria-hidden="true">
                    <path d={STAR} fill="#E9DABD" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
                  </svg>
                  PhotoCoff
                </span>
                <span className="printer-screen">
                  <span className={`w-2 h-2 rounded-full ${printing ? 'bg-[#ffb84d] animate-pulse' : 'bg-[#7dffa0]'}`} />
                  {printing ? 'Printing' : 'Ready'}
                </span>
              </div>
              <div className="printer-slot" />
            </div>
            <div className="printer-lip" />
          </motion.div>
        </div>

        {/* Hanya bagian atas yang dipotong, supaya bayangan cetakan tetap terlihat */}
        <div className="-mt-[22px]" style={{ clipPath: 'inset(0 -90px -130px -90px)', transform: 'translateZ(6px)' }}>
          <motion.div
            className="printer-paper"
            style={{ transformPerspective: 900, transformOrigin: '50% 0%' }}
            initial={reduceMotion ? false : HIDDEN}
            animate={paper}
          >
            {children}
            {/* Bayangan mesin di pangkal kertas, lalu kilap kertas foto */}
            <div className="absolute inset-x-0 top-0 h-14 pointer-events-none bg-gradient-to-b from-[rgba(42,6,16,0.45)] to-transparent" />
            <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(105deg,transparent_30%,rgba(255,255,255,0.2)_50%,transparent_70%)]" />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default PhotoPrinter;
