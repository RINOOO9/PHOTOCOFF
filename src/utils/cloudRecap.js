// Penyimpanan online untuk Recap (Supabase Storage, bucket "recaps").
// Kunci ini memang publik: hanya bisa menambah file baru dan membuka file yang
// alamat lengkapnya diketahui. File dihapus otomatis setelah 7 hari.
const SUPABASE_URL = 'https://wubvqaxruhrffnnhgnip.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_DNj_-Ds0jRbJLdaV2W4dbg_BhDmkNn9';

export const KEEP_DAYS = 7;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Gangguan jaringan sesaat dicoba lagi, supaya QR yang sudah tampil tetap berlaku
const upload = async (path, blob) => {
  for (let attempt = 0; ; attempt++) {
    let res = null;
    try {
      res = await fetch(`${SUPABASE_URL}/storage/v1/object/recaps/${path}`, {
        method: 'POST',
        headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': blob.type, 'Cache-Control': 'max-age=3600' },
        body: blob,
        // Koneksi yang macet dihentikan: 8 detik + waktu kirim di jaringan 0,3 Mbps
        signal: AbortSignal.timeout(8000 + blob.size / 40),
      });
    } catch { /* jaringan putus atau macet */ }
    if (res?.ok) return;
    // Percobaan sebelumnya ternyata sampai, hanya jawabannya yang hilang
    if (res && attempt > 0 && /duplicate|already exists/i.test(await res.text())) return;
    const canRetry = !res || res.status === 429 || res.status >= 500;
    if (!canRetry || attempt === 3) throw new Error(`Upload ${path} gagal (${res?.status ?? 'jaringan'})`);
    await wait(1000 * 2 ** attempt);
  }
};

const videoExt = (blob) => (blob.type.includes('mp4') ? 'mp4' : 'webm');

// Baca semua file ke memori di awal; alamat blob-nya bisa hilang saat sesi baru dimulai
const readFiles = async (photos, clips) => {
  const blobs = (urls) => Promise.all(urls.map(async (url) => (url ? (await fetch(url)).blob() : null)));
  const [photoBlobs, clipBlobs] = await Promise.all([blobs(photos), blobs(clips)]);
  return {
    photos: photoBlobs.map((blob, i) => ({ name: `photo-${i + 1}.jpg`, blob })),
    // Tipe tanpa codec di belakangnya, karena bucket mencocokkan tipe persis
    clips: clipBlobs.map((blob, i) => blob && {
      name: `clip-${i + 1}.${videoExt(blob)}`,
      blob: new Blob([blob], { type: blob.type.split(';')[0] }),
    }),
  };
};

// Satu sesi foto = satu array `photos`. Fotonya diunggah sekali walau halaman
// Result dibuka lagi; ganti tulisan atau frame hanya menambah recap-N.json.
const sessions = new WeakMap();

// Urutannya: recap-N.json (kecil) dulu supaya QR langsung bisa tampil, lalu foto,
// terakhir video. Halaman Recap di HP menunggu file yang belum sampai.
// `path` = alamat halaman Recap, `uploaded` selesai saat semua file sudah sampai.
export const publishRecap = async ({ photos, clips, ...details }) => {
  let session = sessions.get(photos);
  if (!session) {
    session = { id: crypto.randomUUID(), takenAt: new Date().toISOString(), files: readFiles(photos, clips), recaps: new Map(), uploaded: null };
    sessions.set(photos, session);
  }
  const { id, takenAt, recaps } = session;
  const forget = (err) => {
    // Percobaan berikutnya mulai dari awal dengan id baru
    if (sessions.get(photos) === session) sessions.delete(photos);
    throw err;
  };
  try {
    const files = await session.files;
    const key = JSON.stringify(details);
    if (!recaps.has(key)) {
      const version = recaps.size + 1;
      const names = { photos: files.photos.map(f => f.name), clips: files.clips.map(f => f?.name ?? null) };
      const recap = new Blob([JSON.stringify({ ...details, takenAt, ...names })], { type: 'application/json' });
      recaps.set(key, upload(`${id}/recap-${version}.json`, recap).then(() => `/recap/${id}/${version}`));
    }
    const path = await recaps.get(key);
    session.uploaded ??= (async () => {
      const send = (list) => Promise.all(list.filter(Boolean).map(({ name, blob }) => upload(`${id}/${name}`, blob)));
      await send(files.photos);
      await send(files.clips);
    })().catch(forget);
    return { path, uploaded: session.uploaded };
  } catch (err) {
    return forget(err);
  }
};

const POLL_MS = 1500;
const MAX_WAIT_MS = 3 * 60 * 1000;
const STALE_MS = 30 * 60 * 1000; // sesudah ini pengunggahannya pasti sudah berhenti

// Ambil semua file sebagai blob, supaya di HP bisa langsung disimpan dan digambar
// ke canvas. Hasilnya null kalau tautannya salah atau sudah lewat masa simpan.
// `onWaiting` dipanggil kalau fotonya masih diunggah dari photobooth.
// `clips` menyusul lewat Promise; isinya null untuk video yang tidak sampai.
export const loadRecap = async (id, version, signal, onWaiting) => {
  const get = (name) => fetch(`${SUPABASE_URL}/storage/v1/object/public/recaps/${id}/${name}`, { signal });
  const res = await get(`recap-${version}.json`);
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Recap gagal dibuka (${res.status})`);
  const recap = await res.json();

  const deadline = Date.now() + (Date.now() - new Date(recap.takenAt) > STALE_MS ? 0 : MAX_WAIT_MS);
  const getUrl = async (name) => {
    if (!name) return null;
    for (let attempt = 0; ; attempt++) {
      // Alamat dibuat berbeda supaya jawaban "belum ada" tidak diambil dari cache
      const file = await get(attempt ? `${name}?try=${attempt}` : name);
      if (file.ok) return URL.createObjectURL(await file.blob());
      if (![400, 404].includes(file.status) || Date.now() > deadline) throw new Error(`${name} gagal dibuka (${file.status})`);
      onWaiting?.();
      await wait(POLL_MS);
      signal.throwIfAborted();
    }
  };
  const clips = Promise.all(recap.clips.map((name) => getUrl(name).catch(() => null)));
  return { ...recap, photos: await Promise.all(recap.photos.map(getUrl)), clips, hasClips: recap.clips.some(Boolean) };
};

// Alamat yang dibagikan. Saat dijalankan dengan `npm run dev:phone`, "localhost"
// diganti alamat Wi-Fi laptop supaya HP di jaringan yang sama bisa membukanya.
export const getShareOrigin = () => {
  const { origin, hostname, port } = window.location;
  const lanHost = import.meta.env.VITE_LAN_HOST;
  return lanHost && hostname === 'localhost' ? `http://${lanHost}:${port}` : origin;
};
