import { useEffect, useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import QRCode from 'qrcode';

// QR dibuat di browser, jadi tautan fotonya tidak dikirim ke layanan lain
const RecapQr = ({ url, status, onOpen, onRetry }) => {
  const [qr, setQr] = useState({});

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    // SVG, bukan canvas: langsung jadi dan tetap tajam di ukuran apa pun
    QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#30150e', light: '#ffffff' } })
      .then((svg) => { if (!cancelled) setQr({ url, image: `data:image/svg+xml,${encodeURIComponent(svg)}` }); })
      .catch((err) => console.error('QR error:', err));
    return () => { cancelled = true; };
  }, [url]);

  const box = 'w-32 h-32 sm:w-36 sm:h-36';

  if (status === 'error') {
    return (
      <button type="button" onClick={onRetry} className={`${box} bg-white rounded-[20px] border border-wood/10 flex flex-col items-center justify-center gap-2 text-star text-base font-semibold cursor-pointer`}>
        <RotateCcw className="w-6 h-6" strokeWidth={2.25} />
        Try again
      </button>
    );
  }
  const ready = status === 'ready' && qr.url === url;
  return (
    <button type="button" onClick={onOpen} title="Open Recap" className={`${box} bg-white p-3 rounded-[20px] border border-wood/10 shadow-sm flex items-center justify-center cursor-pointer`}>
      {ready
        ? <img src={qr.image} className="w-full h-full" alt="QR code to your Recap" />
        : <Loader2 className="w-7 h-7 animate-spin text-star" aria-label="Making your QR code" />}
    </button>
  );
};

export default RecapQr;
