// Penyimpanan online untuk Recap (Supabase Storage, bucket "recaps").
// Kunci ini memang publik: hanya bisa menambah file baru dan membuka file yang
// alamat lengkapnya diketahui. File dihapus otomatis setelah 7 hari.
const SUPABASE_URL = 'https://wubvqaxruhrffnnhgnip.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_DNj_-Ds0jRbJLdaV2W4dbg_BhDmkNn9';

export const KEEP_DAYS = 7;

const upload = async (path, blob) => {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/recaps/${path}`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': blob.type, 'Cache-Control': 'max-age=3600' },
    body: blob,
  });
  if (!res.ok) throw new Error(`Upload ${path} gagal (${res.status})`);
};

const toBlob = async (url) => (await fetch(url)).blob();

const videoExt = (blob) => (blob.type.includes('mp4') ? 'mp4' : 'webm');

const uploadMedia = async (id, photos, clips) => {
  const uploadPhoto = async (src, i) => {
    const name = `photo-${i + 1}.jpg`;
    await upload(`${id}/${name}`, await toBlob(src));
    return name;
  };
  const uploadClip = async (src, i) => {
    if (!src) return null;
    const blob = await toBlob(src);
    const name = `clip-${i + 1}.${videoExt(blob)}`;
    // Tanpa codec di belakangnya, karena bucket mencocokkan tipe persis
    await upload(`${id}/${name}`, new Blob([blob], { type: blob.type.split(';')[0] }));
    return name;
  };
  const [photoNames, clipNames] = await Promise.all([
    Promise.all(photos.map(uploadPhoto)),
    Promise.all(clips.map(uploadClip)),
  ]);
  return { photos: photoNames, clips: clipNames };
};

// Satu sesi foto = satu array `photos`. Fotonya diunggah sekali walau halaman
// Result dibuka lagi; ganti tulisan atau frame hanya menambah recap-N.json.
const sessions = new WeakMap();

// Mengembalikan alamat halaman Recap, mis. "/recap/<id>/1"
export const publishRecap = async ({ photos, clips, ...details }) => {
  let session = sessions.get(photos);
  if (!session) {
    const id = crypto.randomUUID();
    session = { id, takenAt: new Date().toISOString(), media: uploadMedia(id, photos, clips), recaps: new Map() };
    sessions.set(photos, session);
  }
  const { id, takenAt, media, recaps } = session;
  try {
    const key = JSON.stringify(details);
    if (!recaps.has(key)) {
      const version = recaps.size + 1;
      recaps.set(key, media.then(async (names) => {
        const recap = JSON.stringify({ ...details, takenAt, ...names });
        await upload(`${id}/recap-${version}.json`, new Blob([recap], { type: 'application/json' }));
        return `/recap/${id}/${version}`;
      }));
    }
    return await recaps.get(key);
  } catch (err) {
    // Percobaan berikutnya mulai dari awal dengan id baru
    if (sessions.get(photos) === session) sessions.delete(photos);
    throw err;
  }
};

// Ambil semua file sebagai blob, supaya di HP bisa langsung disimpan dan digambar
// ke canvas. Hasilnya null kalau tautannya salah atau sudah lewat masa simpan.
export const loadRecap = async (id, version, signal) => {
  const get = (name) => fetch(`${SUPABASE_URL}/storage/v1/object/public/recaps/${id}/${name}`, { signal });
  const res = await get(`recap-${version}.json`);
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Recap gagal dibuka (${res.status})`);
  const recap = await res.json();

  const getUrl = async (name) => {
    if (!name) return null;
    const file = await get(name);
    if (!file.ok) throw new Error(`${name} gagal dibuka (${file.status})`);
    return URL.createObjectURL(await file.blob());
  };
  const [photos, clips] = await Promise.all([
    Promise.all(recap.photos.map(getUrl)),
    Promise.all(recap.clips.map(getUrl)),
  ]);
  return { ...recap, photos, clips };
};

// Alamat yang dibagikan. Saat dijalankan dengan `npm run dev:phone`, "localhost"
// diganti alamat Wi-Fi laptop supaya HP di jaringan yang sama bisa membukanya.
export const getShareOrigin = () => {
  const { origin, hostname, port } = window.location;
  const lanHost = import.meta.env.VITE_LAN_HOST;
  return lanHost && hostname === 'localhost' ? `http://${lanHost}:${port}` : origin;
};
