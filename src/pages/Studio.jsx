import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CameraOff, ArrowRight, Trash2, Aperture, RotateCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePhotography } from '../context/PhotographyContext';
import { drawCover, getPhotoShape } from '../utils/frameUtils';
import { applyFilter } from '../utils/filters';
import { FilterLayers, FilterPicker } from '../components/PhotoFilter';

const CAMERA_ERRORS = {
  NotAllowedError: 'Camera access is blocked. Allow it in your browser settings, then try again.',
  NotFoundError: 'No camera was found. Connect one, then try again.',
  NotReadableError: 'The camera is being used by another app. Close it, then try again.',
};

const Studio = () => {
  const navigate = useNavigate();
  const { method, photoCount, setPhotos: setContextPhotos, addDeletedPhoto, addRetakenPhoto, setLiveClips } = usePhotography();
  const shape = getPhotoShape(photoCount);
  const [photos, setPhotos] = useState([]); // [{ id, src }]
  const [flash, setFlash] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [filter, setFilter] = useState('none');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestRef = useRef(0);
  const nextPhotoIdRef = useRef(1);
  const recordingRef = useRef(null); // rekaman aktif: { id, recorder, done, discarded, ... }
  const clipsRef = useRef({}); // photo id -> clip URL

  const startCamera = async () => {
    const requestId = ++cameraRequestRef.current;
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: shape.ratio > 1.5 ? 720 : 960 }, frameRate: { ideal: 30, max: 60 } }
      });
      // Halaman sudah ditinggalkan / ada permintaan yang lebih baru
      if (requestId !== cameraRequestRef.current) {
        mediaStream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = mediaStream;
      mediaStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (streamRef.current !== mediaStream) return;
        setCameraReady(false);
        setCameraError('The camera was disconnected. Reconnect it, then try again.');
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      if (requestId !== cameraRequestRef.current) return;
      console.error("Error accessing camera:", err);
      setCameraError(CAMERA_ERRORS[err.name] || 'The camera could not be started. Check your browser and device settings.');
    }
  };

  const retryCamera = () => {
    setCameraError('');
    setCameraReady(false);
    startCamera();
  };

  // Rasio clip sama dengan foto; sisi genap supaya aman untuk encoder
  const REC_H = 480, REC_W = Math.round(REC_H * shape.ratio / 2) * 2;

  // Rekam dari canvas kecil @30fps (bukan stream kamera mentah) supaya
  // video live yang dihasilkan ringan decode & halus saat diputar.
  // Clip disimpan berdasarkan id foto, jadi tidak bisa tertukar dengan foto lain.
  const startRecording = (photoId) => {
    const video = videoRef.current;
    if (!streamRef.current || !video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = REC_W;
    canvas.height = REC_H;
    const ctx = canvas.getContext('2d');

    try {
      const stream = canvas.captureStream(30);
      const mimeType = ['video/webm;codecs=vp8', 'video/webm']
        .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 5000000,
      });
      const chunks = [];
      const recording = { id: photoId, recorder, discarded: false };
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      recording.done = new Promise((resolve) => {
        recorder.onstop = () => {
          if (!recording.discarded && chunks.length > 0) {
            clipsRef.current[photoId] = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
          }
          resolve();
        };
      });

      // Gambar sekali per frame kamera (~30x/detik), bukan per refresh layar
      const scheduleDraw = () => (video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(draw)
        : requestAnimationFrame(draw));
      const draw = () => {
        // Berhenti menggambar begitu perekam tidak aktif lagi
        if (recorder.state === 'inactive') return;
        ctx.save();
        ctx.translate(REC_W, 0);
        ctx.scale(-1, 1); // cerminkan agar sama dengan tampilan take-photo
        drawCover(ctx, video, video.videoWidth, video.videoHeight, 0, 0, REC_W, REC_H);
        ctx.restore();
        applyFilter(ctx, filter, REC_W, REC_H);
        scheduleDraw();
      };

      recorder.start();
      scheduleDraw();
      // Batas maksimal clip: 10 detik sejak mulai (termasuk momen SESUDAH foto terambil)
      recording.timeout = setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 10000);
      recordingRef.current = recording;
    } catch { /* MediaRecorder not supported, skip */ }
  };

  // Selesaikan rekaman aktif dan tunggu sampai clip-nya tersimpan
  const stopActiveRecording = async () => {
    const recording = recordingRef.current;
    if (!recording) return;
    clearTimeout(recording.timeout);
    if (recording.recorder.state !== 'inactive') recording.recorder.stop();
    await recording.done;
    if (recordingRef.current === recording) recordingRef.current = null;
  };

  // Buang rekaman aktif tanpa menyimpan clip-nya
  const discardActiveRecording = () => {
    const recording = recordingRef.current;
    if (!recording) return;
    recording.discarded = true;
    clearTimeout(recording.timeout);
    if (recording.recorder.state !== 'inactive') recording.recorder.stop();
    recordingRef.current = null;
  };

  useEffect(() => {
    if (!method) {
      navigate('/select-method');
      return;
    }

    if (method === 'camera') {
      startCamera();
    }
    return () => {
      cameraRequestRef.current += 1;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      discardActiveRecording();
    };
    // Jumlah foto tidak berubah selama di Studio, jadi kamera cukup dinyalakan sekali
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, navigate]);

  // Buang clip milik satu foto, baik yang masih direkam maupun yang sudah jadi
  const removeClip = (photoId) => {
    if (recordingRef.current?.id === photoId) discardActiveRecording();
    if (clipsRef.current[photoId]) {
      URL.revokeObjectURL(clipsRef.current[photoId]);
      delete clipsRef.current[photoId];
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement('canvas');
    // Potong persis seperti yang terlihat di layar kamera
    const { videoWidth, videoHeight } = video;
    canvas.width = Math.round(Math.min(videoWidth, videoHeight * shape.ratio));
    canvas.height = Math.round(canvas.width / shape.ratio);
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    drawCover(ctx, video, videoWidth, videoHeight, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    applyFilter(ctx, filter, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  };

  const triggerCapture = (photoId) => {
    const src = capturePhoto();
    if (!src) {
      removeClip(photoId);
      return;
    }
    setPhotos(prev => [...prev, { id: photoId, src }]);
  };

  const startCountdown = async () => {
    if (!cameraReady || photos.length >= photoCount || countdown !== null) return;

    let count = 1;
    setCountdown(count);

    // Tutup clip foto sebelumnya dulu, supaya tiap foto punya clip sendiri (1:1)
    await stopActiveRecording();

    // Mulai rekaman: mencakup momen SEBELUM foto diambil
    const photoId = nextPhotoIdRef.current++;
    startRecording(photoId);

    timerRef.current = setInterval(() => {
      count += 1;
      if (count <= 3) {
        setCountdown(count);
      } else {
        clearInterval(timerRef.current);
        setCountdown(null);
        // Foto diambil di tengah rekaman
        triggerCapture(photoId);
      }
    }, 1000);
  };

  const deletePhoto = (photo) => {
    addDeletedPhoto(photo.src);
    removeClip(photo.id);
    setPhotos(prev => prev.filter(p => p.id !== photo.id));
  };

  const retakeLast = () => {
    const lastPhoto = photos[photos.length - 1];
    if (!lastPhoto) return;
    addRetakenPhoto(lastPhoto.src);
    removeClip(lastPhoto.id);
    setPhotos(prev => prev.filter(p => p.id !== lastPhoto.id));
  };

  const isComplete = photos.length === photoCount;
  const shutterDisabled = !cameraReady || isComplete || countdown !== null;

  const handleNext = async () => {
    if (!isComplete) return;
    // Pastikan clip foto terakhir sudah selesai & tersimpan sebelum pindah halaman
    await stopActiveRecording();
    // Index clip selalu sama dengan index foto; null jika foto itu tidak punya clip
    const clips = photos.map(p => clipsRef.current[p.id] ?? null);
    setContextPhotos(photos.map(p => p.src));
    setLiveClips(clips.some(Boolean) ? clips : []);
    navigate('/select-frame');
  };

  return (
    <div className="h-screen overflow-hidden w-screen bg-silk flex flex-col items-center py-2 sm:py-4 md:py-8 font-sans relative">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none z-0"
        style={{ backgroundImage: "url('/bg_soft.webp')" }}
      />

      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-white z-50 pointer-events-none"
          />
        )}
      </AnimatePresence>

      <main className="relative z-10 flex flex-col md:flex-row items-center md:items-center justify-between w-full max-w-[1100px] px-3 sm:px-4 md:px-8 flex-1 min-h-0 gap-3 sm:gap-4 md:gap-6">
        <div className="flex flex-col flex-1 min-w-0 w-full md:max-w-[660px] min-h-0 justify-center">
          <div
            style={{ aspectRatio: shape.ratio, '--ratio': shape.ratio }}
            className="viewfinder relative isolate bg-[#111] rounded-[14px] sm:rounded-[20px] overflow-hidden shadow-2xl ring-1 ring-wood/10 mx-auto"
          >
            {shape.oval ? (
              /* Area di luar oval tidak ikut tercetak di frame */
              <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 0H100V100H0Z M0 50a50 50 0 1 0 100 0a50 50 0 1 0 -100 0" fill="rgba(17,17,17,0.55)" fillRule="evenodd" />
                <ellipse cx="50" cy="50" rx="49.7" ry="49.5" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
            ) : (
              <div className="absolute inset-4 sm:inset-8 border border-white/10 pointer-events-none rounded-md z-10" />
            )}
            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
              <div className="w-8 h-8 sm:w-10 sm:h-10 relative">
                <div className="absolute top-1/2 left-0 w-full h-[1px] bg-white/30" />
                <div className="absolute left-1/2 top-0 w-[1px] h-full bg-white/30" />
              </div>
            </div>

            {method === 'camera' && (
              <video ref={videoRef} autoPlay playsInline onLoadedData={() => setCameraReady(true)} className="w-full h-full object-cover scale-x-[-1]" />
            )}
            {cameraReady && <FilterLayers filter={filter} />}

            {cameraError && (
              <div role="alert" className="absolute inset-0 z-20 bg-[#111] flex flex-col items-center justify-center gap-3 sm:gap-4 p-6 text-center">
                <CameraOff className="w-7 h-7 sm:w-9 sm:h-9 text-white/70" strokeWidth={1.5} />
                <p className="text-xs sm:text-sm text-white/80 font-sans leading-relaxed max-w-xs">{cameraError}</p>
                <button
                  onClick={retryCamera}
                  className="px-5 py-2 sm:py-2.5 bg-white text-wood rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.15em] font-sans cursor-pointer hover:bg-cashmere transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center mt-3 sm:mt-6 relative w-full">
            <div className="h-11 flex items-center justify-center mb-2">
              <AnimatePresence mode="wait">
                {countdown === null ? (
                  !isComplete && <FilterPicker value={filter} onChange={setFilter} />
                ) : (
                  <motion.div
                    key={countdown}
                    initial={{ scale: 0.8, opacity: 0, y: 10 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 1.1, opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="bg-[#530F0E] text-[#FDFBF9] px-4 sm:px-5 py-1 sm:py-1.5 rounded-full text-sm font-bold uppercase font-sans flex items-center gap-2 sm:gap-2.5 shadow-lg border border-[#FDFBF9]/10"
                  >
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-red-500 animate-ping" />
                    POSE IN {countdown}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center relative w-full h-[60px] sm:h-[80px]">
              <button
                onClick={retakeLast}
                disabled={photos.length === 0 || countdown !== null}
                className={`absolute left-0 inline-flex items-center gap-2 h-11 sm:h-12 px-4 sm:px-6 rounded-full border-2 border-star text-sm sm:text-base font-bold transition-colors ${
                  isComplete ? 'bg-star text-white hover:bg-[#7d0a20]' : 'bg-white text-star hover:bg-star hover:text-white'
                } disabled:border-wood/20 disabled:bg-white/60 disabled:text-wood/35 disabled:cursor-not-allowed cursor-pointer`}
              >
                <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.5} />
                Retake
              </button>

              <motion.button
                whileHover={{ scale: shutterDisabled ? 1 : 1.05 }}
                whileTap={{ scale: shutterDisabled ? 1 : 0.9 }}
                onClick={startCountdown}
                disabled={shutterDisabled}
                className="mx-auto w-[56px] h-[56px] sm:w-[80px] sm:h-[80px] rounded-full flex items-center justify-center bg-[#30150E] shadow-[0_15px_30px_rgba(48,21,14,0.2)] z-10 disabled:opacity-50 cursor-pointer"
              >
                <Aperture className={`w-7 h-7 sm:w-10 sm:h-10 text-white stroke-[1.5] ${countdown !== null ? 'animate-spin' : ''}`} />
              </motion.button>
            </div>
          </div>
        </div>

        <div className="w-full md:w-[33%] md:max-w-[340px] bg-white rounded-[16px] sm:rounded-[24px] p-3 sm:p-6 flex flex-col shadow-[0_20px_50px_rgba(48,21,14,0.03)] border border-wood/5 md:h-full min-h-0 max-h-[30vh] md:max-h-none">
          <div className="flex items-center justify-between pb-2 sm:pb-4 border-b border-wood/10 mb-2 sm:mb-4 flex-shrink-0">
            <h2 className="text-[10px] sm:text-[11px] font-bold text-wood uppercase tracking-[0.2em] font-sans">CAPTURED</h2>
            <span className="text-[11px] sm:text-[13px] italic font-serif text-wood/70">{photos.length} of {photoCount}</span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto flex gap-2 pb-1 md:pb-0 md:flex-col md:items-center md:justify-between">
            {[...Array(photoCount)].map((_, i) => (
              <div
                key={i}
                style={{ aspectRatio: shape.ratio, '--ratio': shape.ratio, '--count': photoCount }}
                className={`captured-thumb flex-shrink-0 rounded-[10px] md:rounded-[14px] relative overflow-hidden flex items-center justify-center ${photos[i] ? 'ring-1 ring-wood/15' : 'bg-[#FFF9F6] border-2 border-dashed border-wood/20'}`}
              >
                {photos[i] ? (
                  <>
                    <img src={photos[i].src} className="w-full h-full object-cover absolute inset-0" alt={`Captured ${i + 1}`} />
                    <button
                      onClick={() => deletePhoto(photos[i])}
                      aria-label={`Delete photo ${i + 1}`}
                      className="absolute top-1 right-1 md:top-1.5 md:right-1.5 w-8 h-8 flex items-center justify-center bg-black/55 hover:bg-star rounded-full text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={2} />
                    </button>
                  </>
                ) : (
                  <span className="flex items-center gap-1.5 text-wood/45 text-sm font-semibold">
                    <Camera className="w-4 h-4" strokeWidth={1.75} />
                    {i + 1}
                  </span>
                )}
              </div>
            ))}
          </div>

          <motion.button
            disabled={!isComplete}
            onClick={handleNext}
            className={`mt-3 sm:mt-6 w-full h-12 rounded-full flex items-center justify-center gap-2 font-sans text-sm font-bold uppercase transition-colors flex-shrink-0 cursor-pointer ${isComplete ? 'stitched bg-star text-white hover:bg-[#7d0a20]' : 'bg-wood/5 text-wood/30 cursor-not-allowed'}`}
          >
            NEXT STEP
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1" />
          </motion.button>
        </div>
      </main>
    </div>
  );
};

export default Studio;
