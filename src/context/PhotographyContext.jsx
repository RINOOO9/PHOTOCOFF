/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useState, useContext } from 'react';

const PhotographyContext = createContext();

export const PhotographyProvider = ({ children }) => {
  const [method, setMethod] = useState(null);
  const [photoCount, setPhotoCount] = useState(3);
  const [photos, setPhotos] = useState([]);
  const [frame, setFrame] = useState(null);
  const [framePhotosMapping, setFramePhotosMapping] = useState({});
  const [deletedPhotos, setDeletedPhotos] = useState([]);
  const [retakenPhotos, setRetakenPhotos] = useState([]);
  const [liveClips, setLiveClips] = useState([]);
  const [printNote, setPrintNote] = useState('');
  const [showDate, setShowDate] = useState(true);

  const addDeletedPhoto = (photoData) => {
    setDeletedPhotos(prev => [...prev, photoData]);
  };

  const addRetakenPhoto = (photoData) => {
    setRetakenPhotos(prev => [...prev, photoData]);
  };

  const resetAll = useCallback(() => {
    setMethod(null);
    setPhotoCount(3);
    setPhotos([]);
    setFrame(null);
    setFramePhotosMapping({});
    setDeletedPhotos([]);
    setRetakenPhotos([]);
    setLiveClips([]);
    setPrintNote('');
    setShowDate(true);
  }, []);

  return (
    <PhotographyContext.Provider value={{
      method, setMethod,
      photoCount, setPhotoCount,
      photos, setPhotos,
      frame, setFrame,
      framePhotosMapping, setFramePhotosMapping,
      deletedPhotos, addDeletedPhoto,
      retakenPhotos, addRetakenPhoto,
      liveClips, setLiveClips,
      printNote, setPrintNote,
      showDate, setShowDate,
      resetAll
    }}>
      {children}
    </PhotographyContext.Provider>
  );
};

// Isi sesi dari luar (Recap lewat QR) untuk komponen yang memakai usePhotography
export const SharedPhotographyProvider = ({ session, children }) => (
  <PhotographyContext.Provider value={session}>{children}</PhotographyContext.Provider>
);

export const usePhotography = () => {
  const context = useContext(PhotographyContext);
  if (!context) {
    throw new Error('usePhotography must be used within PhotographyProvider');
  }
  return context;
};
