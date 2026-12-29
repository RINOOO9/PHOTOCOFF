import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import DriftWall from '../components/DriftWall';

const BG_SOURCES = [1, 2, 3, 4, 5, 6].map((n) => ({
  image: `/bghomepage_${n}.webp`,
  title: `Photo ${n}`
}));

const shuffleItems = (items, count) => {
  const result = [];
  for (let i = 0; i < count; i++) result.push(items[i % items.length]);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const Landing = () => {
  const navigate = useNavigate();
  const handleStart = () => navigate('/select-method');
  const shuffledItems = useMemo(() => shuffleItems(BG_SOURCES, 20), []);

  return (
    <div className="min-h-screen h-screen flex flex-col items-center justify-center p-6 text-center relative overflow-hidden bg-[#FBD3DB]">
      {/* Drift Wall animation background */}
      <div className="absolute inset-0 z-0" style={{ width: '100%', height: '100%' }}>
        <DriftWall
          items={shuffledItems}
          columns={10}
          turn={0}
          tileWidth={150}
          tileHeight={220}
          speed={30}
          fade={0}
          dim={0.5}
          overlayColor="rgba(244, 160, 180, 0.6)"
          parallax={0}
        />
      </div>

      {/* Center glow behind branding */}
      <div className="absolute inset-0 z-[1] pointer-events-none flex items-center justify-center">
        <div
          className="w-[500px] h-[400px] md:w-[700px] md:h-[500px] rounded-full"
          style={{
            background: 'radial-gradient(ellipse, rgba(255,232,237,0.96) 0%, rgba(253,220,227,0.7) 45%, transparent 70%)',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col items-center space-y-4 max-w-xl mx-auto"
      >
        <h1
          className="text-[clamp(2.25rem,13vw,3.75rem)] md:text-[80px] font-black text-star tracking-tight leading-none uppercase font-serif"
          style={{
            textShadow: '0 0 24px rgba(255,240,243,0.95), 0 0 70px rgba(255,240,243,0.8)',
          }}
        >
          PhotoCoff
        </h1>
        <p
          className="text-[10px] md:text-[12px] uppercase tracking-[0.22em] sm:tracking-[0.5em] text-wood font-sans font-semibold"
          style={{ textShadow: '0 0 12px rgba(255,240,243,0.95)' }}
        >
          Make a Beautiful Moments with us!
        </p>

        <div className="pt-8">
          <motion.button
            onClick={handleStart}
            whileHover={{ scale: 1.05, backgroundColor: "#FFF0F3" }}
            whileTap={{ scale: 0.98 }}
            className="group relative inline-flex items-center justify-center gap-2 px-10 py-3.5 bg-white text-wood rounded-full font-sans text-[11px] md:text-sm font-bold tracking-widest transition-all shadow-xl shadow-star/25"
          >
            GET STARTED
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </motion.button>
        </div>
      </motion.div>

      {/* Bottom Logo/Icon */}
      <div className="absolute bottom-10 flex flex-col items-center gap-4 opacity-40 z-10">
        <div className="w-8 h-8 border border-star/60 rounded-full flex items-center justify-center p-1.5">
          <div className="w-full h-full border border-star/60 rounded-full relative">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-1 h-1 bg-star/60 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Landing;
