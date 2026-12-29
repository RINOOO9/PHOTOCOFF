import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { SharedPhotographyProvider, usePhotography } from '../context/PhotographyContext';
import { KEEP_DAYS, loadRecap } from '../utils/cloudRecap';
import Recap from './Recap';

const Message = ({ title, text, action, onAction }) => (
  <div className="bg-fabric min-h-screen flex items-center justify-center px-5">
    <div className="max-w-md text-center space-y-5" role="status">
      <h1 className="font-display text-4xl sm:text-5xl leading-[1.05] text-star">{title}</h1>
      <p className="text-lg text-wood/80">{text}</p>
      {action && (
        <button type="button" onClick={onAction} className="stitched h-14 px-8 rounded-full bg-star hover:bg-[#7d0a20] text-white text-lg font-bold transition-colors cursor-pointer">
          {action}
        </button>
      )}
    </div>
  </div>
);

// Recap yang dibuka lewat QR: isinya dari penyimpanan online, bukan dari sesi di browser ini
const SharedRecap = () => {
  const { id, version } = useParams();
  const navigate = useNavigate();
  const { resetAll } = usePhotography();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let urls = [];
    loadRecap(id, version, controller.signal)
      .then((recap) => {
        urls = recap ? [...recap.photos, ...recap.clips].filter(Boolean) : [];
        if (controller.signal.aborted) urls.forEach(URL.revokeObjectURL);
        else setResult(recap ? { status: 'ready', recap } : { status: 'missing' });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error('Recap error:', err);
        setResult({ status: 'error' });
      });
    return () => {
      controller.abort();
      urls.forEach(URL.revokeObjectURL);
    };
  }, [id, version, attempt]);

  const session = useMemo(() => {
    if (!result.recap) return null;
    const { photos, clips, photoCount, frame, mapping, note, showDate, takenAt } = result.recap;
    return {
      photos, photoCount, frame, framePhotosMapping: mapping, liveClips: clips,
      printNote: note, showDate, takenAt: new Date(takenAt), isShared: true,
      deletedPhotos: [], retakenPhotos: [], resetAll,
    };
  }, [result.recap, resetAll]);

  if (result.status === 'missing') {
    return <Message title="These prints are gone" text={`Prints are kept for ${KEEP_DAYS} days. This link has expired or is not complete.`} action="Start a session" onAction={() => navigate('/')} />;
  }
  if (result.status === 'error') {
    return <Message title="That did not load" text="Check your internet connection, then try again." action="Try again" onAction={() => { setResult({ status: 'loading' }); setAttempt(attempt + 1); }} />;
  }
  if (!session) {
    return <Message title="Getting your prints" text={<Loader2 className="w-8 h-8 mx-auto animate-spin text-star" aria-label="Loading" />} />;
  }
  return <SharedPhotographyProvider session={session}><Recap /></SharedPhotographyProvider>;
};

export default SharedRecap;
