/* ============================================
   MA'HAD SAFWATUL QUR'AN — SCRIPT.JS
   ============================================ */

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>'"]/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;'
  })[char]);
}

function safeUrl(value, allowedHosts = []) {
  try {
    const url = new URL(String(value || ''), window.location.origin);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    if (allowedHosts.length && !allowedHosts.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) return '';
    return url.href;
  } catch (err) {
    return '';
  }
}

/* ---------- 1. Menu Hamburger (Mobile) ---------- */
const hamburgerBtn = document.getElementById('hamburgerBtn');
const navLinks = document.getElementById('navLinks');

if (hamburgerBtn && navLinks) {
  hamburgerBtn.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    hamburgerBtn.setAttribute('aria-expanded', isOpen);
  });

  // Tutup menu otomatis saat salah satu link diklik (khusus mobile)
  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      hamburgerBtn.setAttribute('aria-expanded', false);
    });
  });
}

/* ---------- 2. Tahun otomatis di footer ---------- */
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

/* ---------- 2b. Tombol Bagikan Website ---------- */
const btnBagikan = document.getElementById('btnBagikan');
if (btnBagikan) {
  btnBagikan.addEventListener('click', async () => {
    const shareData = {
      title: "Ma'had Shafwatul Qur'an — Klaten",
      text: "Pesantren tahfizh Qur'an khusus putri di Klaten, angkatan kedua Tahun Ajaran 2026/2027. Yuk kenali lebih lanjut:",
      url: window.location.href
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { /* dibatalkan user, biarkan */ }
    } else {
      // Fallback untuk browser yang tidak dukung Web Share API (kebanyakan desktop)
      const text = encodeURIComponent(shareData.text + ' ' + shareData.url);
      window.open(`https://wa.me/?text=${text}`, '_blank');
    }
  });
}

/* ---------- 3. Animasi angka statistik ---------- */
const statNums = document.querySelectorAll('.stat-item .num');
const statsSection = document.querySelector('.stats');
let statsAnimated = false;

function animateStats(){
  statNums.forEach(el => {
    const target = parseInt(el.dataset.target, 10);
    let current = 0;
    const step = Math.max(1, Math.ceil(target / 60));
    const timer = setInterval(() => {
      current += step;
      if (current >= target){
        current = target;
        clearInterval(timer);
      }
      el.textContent = current;
    }, 25);
  });
}

const statsObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting && !statsAnimated){
      statsAnimated = true;
      animateStats();
    }
  });
}, { threshold: 0.4 });

if (statsSection) statsObserver.observe(statsSection);


/* ============================================
   4. FORM PENDAFTARAN -> GOOGLE SHEET (backend)
   ============================================
   PENTING: Ganti nilai SCRIPT_URL di bawah ini dengan
   URL Web App Google Apps Script milik Anda sendiri.
   Panduan lengkap cara membuatnya ada di file README.md
*/
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycby3QisCoCLjXRYmEKIcqIqPrpVDmptVA73-Y0N-FW-dee7AftB31GnIHeAWQKysquSL/exec";

const formDaftar = document.getElementById('formDaftar');
const formStatus = document.getElementById('formStatus');
const btnSubmit = document.getElementById('btnSubmit');

if (formDaftar) {
  // Batas tanggal lahir yang masuk akal (cegah salah ketik tahun, mis. 2030 atau 1900)
  const dobInput = formDaftar.elements.tanggal_lahir;
  if (dobInput) {
    const t = new Date();
    dobInput.max = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    dobInput.min = '2000-01-01';
  }
  formDaftar.addEventListener('submit', function (e) {
    e.preventDefault();

    // Honeypot sederhana untuk bot dan jeda antarpengiriman dari perangkat yang sama.
    if (formDaftar.elements.website && formDaftar.elements.website.value) return;
    if (getRegistrationState() !== 'open') { applyFormAvailability(); return; }
    let lastSubmit = 0;
    try { lastSubmit = Number(localStorage.getItem('ppdb_last_submit') || 0); } catch (err) { /* abaikan */ }
    if (Date.now() - lastSubmit < 60000) {
      showStatus('error', 'Mohon tunggu satu menit sebelum mengirim formulir kembali.');
      return;
    }

    if (SCRIPT_URL.includes("PASTE_URL_GOOGLE_APPS_SCRIPT_DI_SINI")) {
      showStatus('error', 'Backend belum terhubung. Admin: silakan ikuti panduan di README.md untuk menghubungkan Google Sheet.');
      return;
    }

    const formData = new FormData(formDaftar);
    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Mengirim...';

    fetch(SCRIPT_URL, { method: 'POST', body: formData })
      .then(res => res.json())
      .then(data => {
        if (data.result === 'success') {
          showStatus('success', 'Alhamdulillah, pendaftaran terkirim! Admin kami akan menghubungi Anda via WhatsApp.');
          try { localStorage.setItem('ppdb_last_submit', String(Date.now())); } catch (err) { /* abaikan */ }
          KUOTA_ONLINE += 1;
          formDaftar.reset();
          renderKuota();
        } else if (data.result === 'duplicate') {
          showStatus('error', 'Nomor WhatsApp ini sudah terdaftar. Jika Anda belum merasa mendaftar, silakan hubungi admin via WhatsApp.');
        } else if (data.result === 'invalid') {
          showStatus('error', 'Data belum lengkap. Mohon periksa kembali nama, nama wali, dan nomor WhatsApp.');
        } else {
          throw new Error('gagal');
        }
      })
      .catch(() => {
        showStatus('error', 'Maaf, terjadi kendala saat mengirim data. Coba lagi atau hubungi admin via WhatsApp.');
      })
      .finally(() => {
        btnSubmit.textContent = 'Kirim Pendaftaran';
        applyFormAvailability();
      });
  });
}

/* ---------- 5. Galeri: Folder per Kategori + Carousel ---------- */

// Data cadangan (dipakai kalau tab Galeri di Sheet belum diisi / gagal dimuat)
const STATIC_GALLERY = {
  'Gedung': [
    { Nama: 'Gedung Kelas', Gambar: '', _cls: 'g1' },
    { Nama: 'Aula Utama', Gambar: '', _cls: 'g4' },
    { Nama: 'Perpustakaan', Gambar: '', _cls: 'g6' }
  ],
  'Kegiatan': [
    { Nama: 'Ruang Tahfizh', Gambar: '', _cls: 'g2' },
    { Nama: 'Lapangan', Gambar: '', _cls: 'g5' }
  ],
  'Asrama': [
    { Nama: 'Asrama Santriwati', Gambar: '', _cls: 'g3' }
  ]
};

const FOLDER_ORDER = ['Gedung', 'Kegiatan', 'Asrama', 'Pembangunan'];
const FOLDER_COVERS = {
  'Gedung': 'assets/galeri/gedung-mahad-siang.webp',
  'Kegiatan': 'assets/galeri/kitab-3.webp',
  'Asrama': 'assets/galeri/ruang-kelas.webp',
  'Pembangunan': 'assets/galeri/gedung-mahad-malam.webp'
};

let CURRENT_GALLERY_GROUPS = STATIC_GALLERY;

// Warna & motif tetap per kategori, supaya konsisten dan mudah dikenali
const FOLDER_STYLES = {
  'Gedung':      'g1',
  'Kegiatan':    'g2',
  'Asrama':      'g3',
  'Pembangunan': 'g4'
};
const FALLBACK_STYLES = ['g5', 'g6', 'g1', 'g2', 'g3', 'g4'];

function renderGalleryFolders(groups) {
  const wrap = document.getElementById('galleryFolders');
  if (!wrap) return;
  CURRENT_GALLERY_GROUPS = groups;

  const known = FOLDER_ORDER.filter(k => groups[k] && groups[k].length);
  const others = Object.keys(groups).filter(k => !FOLDER_ORDER.includes(k) && groups[k].length);
  const keys = [...known, ...others];

  wrap.innerHTML = keys.map((kat, i) => {
    const items = groups[kat];
    const cls = FOLDER_STYLES[kat] || FALLBACK_STYLES[i % FALLBACK_STYLES.length];
    return `
      <button type="button" class="gallery-folder ${cls}" data-category="${escapeHTML(kat)}" aria-label="Buka galeri ${escapeHTML(kat)}, ${items.length} foto">
        <span class="folder-overlay" aria-hidden="true"></span>
        <span class="folder-info">
          <strong>${escapeHTML(kat)}</strong>
          <span class="folder-meta"><span class="folder-count">${items.length} foto</span><span class="folder-action">Lihat galeri <span aria-hidden="true">→</span></span></span>
        </span>
      </button>`;
  }).join('');

  keys.forEach(kat => {
    const button = [...wrap.querySelectorAll('.gallery-folder')].find(el => el.dataset.category === kat);
    if (!button) return;
    const firstPhoto = groups[kat].find(item => item.Gambar && item.Gambar.trim());
    // Kategori utama memakai cover lokal terkurasi agar foto orang tidak muncul sebagai sampul.
    // Foto pertama dari Sheet hanya dipakai untuk kategori tambahan yang belum memiliki cover tetap.
    const cover = FOLDER_COVERS[kat] || (firstPhoto ? firstPhoto.Gambar.trim() : FOLDER_COVERS.Gedung);
    const safeCover = safeUrl(cover);
    if (safeCover) button.style.backgroundImage = `url("${safeCover.replace(/"/g, '%22')}")`;
  });
}

// Render tampilan awal (statis) begitu halaman dimuat, sebelum Sheet selesai diambil
renderGalleryFolders(STATIC_GALLERY);


/* ---------- 6. Carousel / Lightbox Foto ---------- */
const lightbox = document.createElement('div');
lightbox.className = 'lightbox';
lightbox.setAttribute('role', 'dialog');
lightbox.setAttribute('aria-modal', 'true');
lightbox.setAttribute('aria-label', 'Penampil foto galeri');
lightbox.innerHTML = `
  <button class="lightbox-close" aria-label="Tutup">✕</button>
  <button class="lightbox-nav lightbox-prev" aria-label="Sebelumnya">‹</button>
  <img class="lightbox-img" src="" alt="">
  <button class="lightbox-nav lightbox-next" aria-label="Berikutnya">›</button>
  <div class="lightbox-caption"></div>
`;
document.body.appendChild(lightbox);

const lightboxImg = lightbox.querySelector('.lightbox-img');
const lightboxCaption = lightbox.querySelector('.lightbox-caption');

let carouselItems = [];
let carouselIndex = 0;
let lastGalleryTrigger = null;

function showCarouselSlide() {
  const item = carouselItems[carouselIndex];
  if (!item) return;
  const url = safeUrl(item.Gambar || '');
  if (!url) return;
  lightboxImg.src = url;
  lightboxCaption.textContent = `${item.Nama || ''} — ${carouselIndex + 1}/${carouselItems.length}`;
}

function openCarousel(category, trigger) {
  const items = (CURRENT_GALLERY_GROUPS[category] || []).filter(i => safeUrl(i.Gambar));
  if (!items.length) return; // folder ini belum ada foto asli, jangan buka carousel kosong
  carouselItems = items;
  carouselIndex = 0;
  showCarouselSlide();
  lightbox.classList.add('open');
  lastGalleryTrigger = trigger || null;
  document.body.style.overflow = 'hidden';
  lightbox.querySelector('.lightbox-close').focus();
}
function closeLightbox() {
  lightbox.classList.remove('open');
  document.body.style.overflow = '';
  if (lastGalleryTrigger) lastGalleryTrigger.focus();
}
function nextSlide() {
  carouselIndex = (carouselIndex + 1) % carouselItems.length;
  showCarouselSlide();
}
function prevSlide() {
  carouselIndex = (carouselIndex - 1 + carouselItems.length) % carouselItems.length;
  showCarouselSlide();
}

lightbox.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
lightbox.querySelector('.lightbox-next').addEventListener('click', nextSlide);
lightbox.querySelector('.lightbox-prev').addEventListener('click', prevSlide);
lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener('keydown', (e) => {
  if (!lightbox.classList.contains('open')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowRight') nextSlide();
  if (e.key === 'ArrowLeft') prevSlide();
});

// Klik folder -> buka carousel kategori itu
document.addEventListener('click', (e) => {
  const folder = e.target.closest('.gallery-folder');
  if (!folder) return;
  openCarousel(folder.dataset.category, folder);
});


/* ============================================
   7. KONTEN DINAMIS DARI GOOGLE SHEET (OPSIONAL)
   ============================================
   Kalau Anda ingin Artikel & Galeri bisa diupdate cukup
   dengan edit Google Sheet (tanpa sentuh kode sama sekali),
   isi SHEET_ID di bawah ini. Panduan lengkap ada di README.md.

   Kalau dibiarkan kosong, website tetap jalan normal
   memakai konten statis yang sudah ada di index.html.
*/
const SHEET_ID = "1v2jMro90-PH40YLaDAklNztoQG2tGO8xueuzba2V2X4";

async function fetchSheet(sheetName, columnKeys) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Sheet tidak bisa dimuat');
  const text = await res.text();
  // Ambil JSON di dalam setResponse(...) tanpa bergantung pada jumlah karakter awalan
  const match = text.match(/setResponse\(([\s\S]*)\);?\s*$/);
  const json = JSON.parse(match ? match[1] : text.substring(47, text.length - 2));
  if (json.status === 'error' || !json.table) throw new Error('Sheet tidak valid');
  const rows = json.table.rows || [];

  // Kita tentukan sendiri nama kolom berdasarkan URUTAN (bukan berharap Google
  // mendeteksi baris judul dengan benar -- ini sering meleset & jadi sumber bug).
  const keys = columnKeys || json.table.cols.map(c => c.label);

  // Deteksi apakah baris pertama adalah baris judul (Nama/Kategori/dst) atau
  // sudah berupa data -- kalau cocok persis dengan nama kolom, baris itu dilewati.
  let startIndex = 0;
  if (rows.length && columnKeys) {
    const firstRowValues = (rows[0].c || []).map(c => (c && c.v != null ? String(c.v).trim() : ''));
    const looksLikeHeader = columnKeys.every((key, i) => firstRowValues[i] === key);
    if (looksLikeHeader) startIndex = 1;
  }

  return rows.slice(startIndex).map(r => {
    const obj = {};
    keys.forEach((k, i) => { obj[k] = (r.c && r.c[i] && r.c[i].v != null) ? r.c[i].v : ''; });
    return obj;
  });
}

async function loadArtikelFromSheet() {
  try {
    const grid = document.getElementById('articleGrid');
    if (!grid) return; // halaman ini tidak punya grid artikel
    const data = await fetchSheet('Artikel', ['Tanggal','Kategori','Judul','Ringkasan','Link']);
    if (!data.length) { restoreStaticIfEmpty('articleGrid'); return; }

    grid.innerHTML = data.map(item => `
      <article class="article-card">
        <span class="article-tag">${escapeHTML(item.Kategori || 'Kabar')}</span>
        <h4>${escapeHTML(item.Judul || '')}</h4>
        <p>${escapeHTML(item.Ringkasan || '')}</p>
        ${safeUrl(item.Link) ? `<a href="${escapeHTML(safeUrl(item.Link))}" target="_blank" rel="noopener" class="article-link">Baca selengkapnya →</a>` : ''}
      </article>
    `).join('');
  } catch (err) {
    restoreStaticIfEmpty('articleGrid');
  }
}

async function loadGaleriFromSheet() {
  try {
    const wrap = document.getElementById('galleryFolders');
    if (!wrap) return; // halaman ini tidak punya galeri
    const data = await fetchSheet('Galeri', ['Nama','Kategori','Gambar']);
    if (!data.length) return; // sheet kosong -> tetap pakai folder statis yang sudah dirender

    // Kelompokkan foto per kategori
    const groups = {};
    data.forEach(item => {
      const kat = (item.Kategori || 'Lainnya').toString().trim();
      if (!groups[kat]) groups[kat] = [];
      groups[kat].push(item);
    });

    renderGalleryFolders(groups);
  } catch (err) {
    // Gagal dimuat -> folder statis yang sudah dirender di awal tetap tampil
  }
}

function showSkeleton(gridId, type, count) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  if (!grid.dataset.staticFallback) {
    grid.dataset.staticFallback = 'true';
    grid._staticHTML = grid.innerHTML; // simpan konten statis asli sebagai cadangan
  }
  const cls = type === 'gallery' ? 'skeleton-gallery' : 'skeleton-card';
  grid.innerHTML = Array(count).fill(`<div class="skeleton ${cls}"></div>`).join('');
}

function restoreStaticIfEmpty(gridId) {
  const grid = document.getElementById(gridId);
  if (grid && grid._staticHTML) grid.innerHTML = grid._staticHTML;
}

async function loadInstagramFromSheet() {
  try {
    const grid = document.getElementById('igGrid');
    if (!grid) return;
    const data = await fetchSheet('Instagram', ['URL']);
    if (!data.length) return; // sheet kosong -> biarkan fallback statis (tombol ke profil IG)

    const instagramItems = data.slice(0, 6).map(item => safeUrl(item.URL, ['instagram.com'])).filter(Boolean);
    if (!instagramItems.length) return;
    grid.innerHTML = instagramItems.map(url => `
      <blockquote class="instagram-media" data-instgrm-permalink="${escapeHTML(url)}" data-instgrm-version="14" style="margin:0;"></blockquote>
    `).join('');

    if (window.instgrm) {
      window.instgrm.Embeds.process();
    } else {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.instagram.com/embed.js';
      script.onload = () => { if (window.instgrm) window.instgrm.Embeds.process(); };
      document.body.appendChild(script);
    }
  } catch (err) {
    // Tab "Instagram" belum ada / gagal dimuat -> fallback statis tetap tampil
  }
}

if (!SHEET_ID.includes("PASTE_ID_GOOGLE_SHEET_DI_SINI")) {
  loadInstagramFromSheet();
  showSkeleton('articleGrid', 'card', 3);
  loadArtikelFromSheet();
  loadGaleriFromSheet();
}


/* ============================================
   7. BANNER COUNTDOWN PENDAFTARAN
   ============================================
   Datanya diambil otomatis dari tab "Pengaturan" di Google Sheet.
   Nilai di bawah ini HANYA dipakai sebagai cadangan kalau sheet
   belum diisi / gagal dimuat — admin tidak perlu mengubah ini.
*/
// Jadwal 2 tahap pendaftaran (bisa dioverride dari tab Pengaturan di Sheet)
let TAHAP1_MULAI = "2026-09-01";
let TAHAP1_SELESAI = "2026-12-11";
let TAHAP2_MULAI = "2026-12-20";
let TAHAP2_SELESAI = "2027-05-20";

function renderCountdown() {
  const el = document.getElementById('countdownText');
  if (!el) return;

  const now = new Date();
  const t1Mulai = new Date(TAHAP1_MULAI + "T00:00:00");
  const t1Selesai = new Date(TAHAP1_SELESAI + "T23:59:59");
  const t2Mulai = new Date(TAHAP2_MULAI + "T00:00:00");
  const t2Selesai = new Date(TAHAP2_SELESAI + "T23:59:59");

  const diffDays = (target) => Math.ceil((target - now) / (1000 * 60 * 60 * 24));

  if (now < t1Mulai) {
    el.textContent = `Pendaftaran Tahap 1 dibuka mulai ${t1Mulai.toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })} — siapkan berkasnya dari sekarang!`;
  } else if (now >= t1Mulai && now <= t1Selesai) {
    el.textContent = `Pendaftaran Tahap 1 ditutup dalam ${diffDays(t1Selesai)} hari lagi — daftarkan putri Anda sekarang!`;
  } else if (now > t1Selesai && now < t2Mulai) {
    el.textContent = `Tahap 1 sudah ditutup. Pendaftaran Tahap 2 dibuka mulai ${t2Mulai.toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })}.`;
  } else if (now >= t2Mulai && now <= t2Selesai) {
    el.textContent = `Pendaftaran Tahap 2 ditutup dalam ${diffDays(t2Selesai)} hari lagi — daftarkan putri Anda sekarang!`;
  } else {
    el.textContent = `Pendaftaran gelombang ini sudah ditutup. Hubungi admin untuk info gelombang berikutnya.`;
  }
}
renderCountdown();


/* ============================================
   8. PROGRESS KUOTA PENDAFTARAN
   ============================================
   Sama seperti di atas — datanya dari tab "Pengaturan" di Sheet.
*/
let KUOTA_TERISI = 0;   // diisi admin di tab "Kuota": yang sudah terisi DI LUAR formulir (mis. lewat WhatsApp/langsung)
let KUOTA_TOTAL = 25;   // total kursi
let KUOTA_ONLINE = 0;   // dihitung OTOMATIS dari jumlah pendaftar di formulir website

function kuotaTerisi() { return KUOTA_TERISI + KUOTA_ONLINE; }
function isKuotaPenuh() { return KUOTA_TOTAL > 0 && kuotaTerisi() >= KUOTA_TOTAL; }

// 'open' = formulir bisa dipakai, 'full' = kuota penuh, 'closed' = di luar jadwal tahap pendaftaran
function getRegistrationState() {
  const now = new Date();
  const inT1 = now >= new Date(TAHAP1_MULAI + 'T00:00:00') && now <= new Date(TAHAP1_SELESAI + 'T23:59:59');
  const inT2 = now >= new Date(TAHAP2_MULAI + 'T00:00:00') && now <= new Date(TAHAP2_SELESAI + 'T23:59:59');
  if (!inT1 && !inT2) return 'closed';
  if (isKuotaPenuh()) return 'full';
  return 'open';
}

function applyFormAvailability() {
  if (!formDaftar || !btnSubmit) return;
  const state = getRegistrationState();
  btnSubmit.disabled = state !== 'open';
  const notice = {
    full: "Mohon maaf, kuota santriwati baru sudah penuh. Silakan hubungi admin via WhatsApp untuk daftar tunggu.",
    closed: "Pendaftaran sedang ditutup. Silakan lihat jadwal tahap pendaftaran atau hubungi admin via WhatsApp."
  }[state];
  if (formStatus && notice && !formStatus.classList.contains('success')) {
    formStatus.textContent = notice;
    formStatus.className = 'form-status show error';
    formStatus.dataset.availability = 'true';
  } else if (formStatus && formStatus.dataset.availability) {
    // Hapus pesan ketersediaan lama saat formulir kembali dibuka
    formStatus.textContent = '';
    formStatus.className = 'form-status';
    delete formStatus.dataset.availability;
  }
}

function renderKuota() {
  const bar = document.getElementById('kuotaBar');
  const label = document.getElementById('kuotaLabel');
  document.querySelectorAll('[data-kuota-total]').forEach(el => { el.textContent = KUOTA_TOTAL; });

  if (bar && label) {
    if (!(KUOTA_TOTAL > 0)) {
      label.textContent = '';
      bar.style.width = '0%';
    } else {
      const terisi = Math.min(kuotaTerisi(), KUOTA_TOTAL);
      bar.style.width = Math.min(100, Math.round((terisi / KUOTA_TOTAL) * 100)) + '%';
      label.textContent = isKuotaPenuh()
        ? `Kuota ${KUOTA_TOTAL} santriwati sudah penuh`
        : `${terisi} dari ${KUOTA_TOTAL} kuota santriwati baru sudah terisi`;
    }
  }
  applyFormAvailability();
}
renderKuota();

// Hitung pendaftar formulir secara otomatis dari backend (Apps Script, doGet)
async function loadKuotaOnline() {
  if (!document.getElementById('kuotaLabel') && !formDaftar) return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(SCRIPT_URL, { signal: ctrl.signal });
    clearTimeout(timer);
    const data = await res.json();
    const n = Number(data.terdaftar);
    if (Number.isFinite(n) && n >= 0) {
      KUOTA_ONLINE = n;
      renderKuota();
    }
  } catch (err) {
    // Gagal memuat -> tampilkan hanya angka dari tab "Kuota"
  }
}
loadKuotaOnline();


/* ============================================
   8b. PROGRESS DONASI
   ============================================
   Sama seperti kuota, datanya dari tab "Pengaturan" di Sheet
   (key: DONASI_TERKUMPUL & DONASI_TARGET, dalam satuan Rupiah).
*/
let DONASI_TERKUMPUL = 0;
let DONASI_TARGET = 0;

function renderDonasi() {
  const bar = document.getElementById('donasiBar');
  const label = document.getElementById('donasiLabel');
  if (!bar || !label) return;

  if (!DONASI_TARGET) {
    label.textContent = 'Mari raih pahala jariyah bersama kami dengan menjadi donatur.';
    bar.style.width = '4%';
    return;
  }
  const percent = Math.min(100, Math.round((DONASI_TERKUMPUL / DONASI_TARGET) * 100));
  const fmt = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
  bar.style.width = Math.max(percent, 3) + '%';
  label.textContent = `${fmt(DONASI_TERKUMPUL)} terkumpul dari target ${fmt(DONASI_TARGET)}`;
}
renderDonasi();


/* ============================================
   9. KALENDER KEGIATAN INTERAKTIF
   ============================================
   Datanya diambil otomatis dari tab "Kalender" di Google Sheet.
   Isi di bawah ini hanya contoh cadangan.
*/
let KEGIATAN_EVENTS = {
  "2026-08-17": ["Upacara &amp; lomba HUT RI"],
  "2026-08-24": ["Ujian tengah semester tahfidz"]
};

let calendarDate = new Date();

function getHijriInfo(date) {
  try {
    const fmt = new Intl.DateTimeFormat('id-ID-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
    const parts = fmt.formatToParts(date);
    const get = (t) => (parts.find(p => p.type === t) || {}).value || '';
    return { day: get('day'), month: get('month'), year: get('year') };
  } catch (err) {
    return null;
  }
}

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  const label = document.getElementById('calendarLabel');
  const eventPanel = document.getElementById('calendarEvents');
  if (!grid || !label) return;

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const monthNames = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  const hijriMid = getHijriInfo(new Date(year, month, 15));
  label.innerHTML = hijriMid
    ? `${monthNames[month]} ${year} <span class="cal-hijri-label">≈ ${hijriMid.month} ${hijriMid.year} H</span>`
    : `${monthNames[month]} ${year}`;

  const firstDay = new Date(year, month, 1).getDay(); // 0 = Ahad
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let html = '';
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-day cal-empty"></div>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hasEvent = KEGIATAN_EVENTS[dateStr] ? 'has-event' : '';
    const h = getHijriInfo(new Date(year, month, d));
    const hijriSub = h ? `<span class="hijri">${h.day}</span>` : '';
    html += `<div class="cal-day ${hasEvent}" data-date="${dateStr}">${d}${hijriSub}</div>`;
  }
  grid.innerHTML = html;

  grid.querySelectorAll('.cal-day.has-event').forEach(el => {
    el.addEventListener('click', () => {
      grid.querySelectorAll('.cal-day').forEach(d => d.classList.remove('selected'));
      el.classList.add('selected');
      const events = KEGIATAN_EVENTS[el.dataset.date] || [];
      eventPanel.innerHTML = events.map(e => `<div class="cal-event-item">${escapeHTML(e)}</div>`).join('');
    });
  });

  if (eventPanel) eventPanel.innerHTML = `<p class="note-small" style="margin:0">Klik tanggal bertanda titik untuk lihat agenda.</p>`;
}

const calPrev = document.getElementById('calPrev');
const calNext = document.getElementById('calNext');
if (calPrev && calNext) {
  calPrev.addEventListener('click', () => {
    calendarDate.setMonth(calendarDate.getMonth() - 1);
    renderCalendar();
  });
  calNext.addEventListener('click', () => {
    calendarDate.setMonth(calendarDate.getMonth() + 1);
    renderCalendar();
  });
  renderCalendar();
}

const scheduleToggle = document.getElementById('scheduleToggle');
const schedule = document.querySelector('.schedule');
if (scheduleToggle && schedule) {
  schedule.classList.add('schedule-collapsible');
  scheduleToggle.addEventListener('click', () => {
    const expanded = schedule.classList.toggle('expanded');
    scheduleToggle.setAttribute('aria-expanded', String(expanded));
    scheduleToggle.textContent = expanded ? 'Tutup Jadwal Lengkap' : 'Lihat Jadwal Lengkap';
  });
}

const observedSections = [...document.querySelectorAll('main section[id], body > section[id]')];
const sectionNavLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
if ('IntersectionObserver' in window && observedSections.length && sectionNavLinks.length) {
  const navObserver = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(entry => {
      sectionNavLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-35% 0px -55% 0px' });
  observedSections.forEach(section => navObserver.observe(section));
}


/* ============================================
   10. AMBIL PENGATURAN & KALENDER DARI GOOGLE SHEET
   ============================================
   Tab "Pengaturan" format: kolom Key | Value, contoh isi:
     PENDAFTARAN_DEADLINE | 2026-09-30
     KUOTA_TERISI          | 62
     KUOTA_TOTAL            | 100

   Tab "Kalender" format: kolom Tanggal | Judul
     (boleh beberapa baris dengan tanggal sama)

   Kalau kedua tab ini belum dibuat di Sheet, fitur akan diam saja
   dan memakai nilai cadangan di atas — website tetap aman berjalan.
*/
function parseGvizValue(raw) {
  if (raw && typeof raw === 'string' && raw.startsWith('Date(')) {
    // gviz mengirim tanggal dalam format Date(tahun,bulanIndex,tanggal)
    const parts = raw.replace('Date(', '').replace(')', '').split(',').map(Number);
    const d = new Date(parts[0], parts[1], parts[2]);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return raw;
}

async function loadPengaturanFromSheet() {
  try {
    const data = await fetchSheet('Pengaturan', ['Key','Value']);
    if (!data.length) return;

    data.forEach(row => {
      const key = (row.Key || '').toString().trim();
      const value = parseGvizValue(row.Value);
      if (key === 'PENDAFTARAN_DEADLINE' && value) {
        PENDAFTARAN_DEADLINE = String(value).slice(0, 10);
      }
      if (key === 'TAHAP1_MULAI' && value) {
        TAHAP1_MULAI = String(value).slice(0, 10);
      }
      if (key === 'TAHAP1_SELESAI' && value) {
        TAHAP1_SELESAI = String(value).slice(0, 10);
      }
      if (key === 'TAHAP2_MULAI' && value) {
        TAHAP2_MULAI = String(value).slice(0, 10);
      }
      if (key === 'TAHAP2_SELESAI' && value) {
        TAHAP2_SELESAI = String(value).slice(0, 10);
      }
      // Catatan: KUOTA_TERISI, KUOTA_TOTAL, DONASI_TERKUMPUL & DONASI_TARGET
      // SENGAJA tidak dibaca di sini lagi. Kolom Value di tab ini campur
      // tanggal & angka, dan Google Sheets cuma bisa menebak SATU jenis
      // data per kolom -- akibatnya nilai angka selalu terbaca kosong/0.
      // Nilai-nilai itu sekarang diambil dari tab terpisah "Kuota" oleh
      // loadKuotaFromSheet() di bawah, supaya kolomnya isinya angka semua.
    });

    renderCountdown();
    applyFormAvailability();
  } catch (err) {
    // Tab "Pengaturan" belum ada / gagal dimuat -> pakai nilai cadangan
  }
}

/* ============================================
   8c. AMBIL KUOTA & DONASI DARI TAB "KUOTA" (TERPISAH)
   ============================================
   Dipisah dari tab "Pengaturan" karena kolom Value di tab itu
   campur tanggal & angka -- Google Sheets hanya bisa membaca SATU
   jenis data per kolom, jadi baris angka (kuota/donasi) selalu
   terbaca kosong (jadi 0) kalau digabung dengan baris tanggal.

   Tab "Kuota" formatnya sama: kolom Key | Value, contoh isi:
     KUOTA_TERISI      | 2
     KUOTA_TOTAL       | 25
     DONASI_TERKUMPUL  | 1500000
     DONASI_TARGET     | 10000000

   Kalau tab ini belum dibuat / baris DONASI belum diisi, fitur
   terkait akan diam saja dan memakai nilai cadangan di atas --
   website tetap aman berjalan.
*/
async function loadKuotaFromSheet() {
  try {
    const data = await fetchSheet('Kuota', ['Key', 'Value']);
    if (!data.length) return;

    data.forEach(row => {
      const key = (row.Key || '').toString().trim();
      const value = row.Value;
      const num = Number(value);
      if (value === '' || value === null || !Number.isFinite(num) || num < 0) return;
      if (key === 'KUOTA_TERISI') KUOTA_TERISI = num;
      if (key === 'KUOTA_TOTAL' && num > 0) KUOTA_TOTAL = num;
      if (key === 'DONASI_TERKUMPUL') DONASI_TERKUMPUL = num;
      if (key === 'DONASI_TARGET') DONASI_TARGET = num;
    });

    renderKuota();
    renderDonasi();
  } catch (err) {
    // Tab "Kuota" belum ada / gagal dimuat -> pakai nilai cadangan
  }
}

async function loadKalenderFromSheet() {
  try {
    const data = await fetchSheet('Kalender', ['Tanggal','Judul']);
    if (!data.length) return;

    const events = {};
    data.forEach(row => {
      const tanggal = parseGvizValue(row.Tanggal);
      const judul = row.Judul;
      if (!tanggal || !judul) return;
      if (!events[tanggal]) events[tanggal] = [];
      events[tanggal].push(judul);
    });

    if (Object.keys(events).length) {
      KEGIATAN_EVENTS = events;
      renderCalendar();
    }
  } catch (err) {
    // Tab "Kalender" belum ada / gagal dimuat -> pakai nilai cadangan
  }
}

if (!SHEET_ID.includes("PASTE_ID_GOOGLE_SHEET_DI_SINI")) {
  loadPengaturanFromSheet();
  loadKalenderFromSheet();
  loadKuotaFromSheet();
}


/* ============================================
   11. SCROLL REVEAL (efek muncul halus saat discroll)
   ============================================
   Progressive enhancement: kalau browser tidak mendukung
   IntersectionObserver, section akan tetap tampil normal
   (tidak disembunyikan sama sekali) — jadi aman.
*/
if ('IntersectionObserver' in window) {
  const revealTargets = document.querySelectorAll('.section, .stats');
  revealTargets.forEach(el => el.classList.add('reveal'));

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealTargets.forEach(el => revealObserver.observe(el));
}

function showStatus(type, message) {
  formStatus.textContent = message;
  formStatus.className = 'form-status show ' + type;
  formStatus.scrollIntoView({ behavior: 'smooth', block: 'center' });
}


/* ============================================
   12. FORM DAFTAR MINAT (RINGKAS)
   ============================================ */
const formMinat = document.getElementById('formMinat');
const minatStatus = document.getElementById('minatStatus');
const btnMinat = document.getElementById('btnMinat');

if (formMinat) {
  formMinat.addEventListener('submit', function (e) {
    e.preventDefault();
    if (formMinat.elements.website && formMinat.elements.website.value) return;

    if (SCRIPT_URL.includes("PASTE_URL_GOOGLE_APPS_SCRIPT_DI_SINI")) {
      showMinatStatus('error', 'Backend belum terhubung.');
      return;
    }

    const formData = new FormData(formMinat);
    btnMinat.disabled = true;
    btnMinat.textContent = 'Mengirim...';

    fetch(SCRIPT_URL, { method: 'POST', body: formData })
      .then(res => res.json())
      .then(data => {
        if (data.result !== 'success') throw new Error('gagal');
        showMinatStatus('success', 'Terima kasih! Admin kami akan segera menghubungi Anda via WhatsApp.');
        formMinat.reset();
      })
      .catch(() => {
        showMinatStatus('error', 'Gagal mengirim, coba lagi ya.');
      })
      .finally(() => {
        btnMinat.disabled = false;
        btnMinat.textContent = 'Kirim';
      });
  });
}

function showMinatStatus(type, message) {
  if (!minatStatus) return;
  minatStatus.textContent = message;
  minatStatus.className = 'form-status show ' + type;
  minatStatus.style.maxWidth = '900px';
  minatStatus.style.margin = '16px auto 0';
}


/* ============================================
   13. TOMBOL KEMBALI KE ATAS
   ============================================ */
const backToTop = document.createElement('button');
backToTop.type = 'button';
backToTop.className = 'back-to-top';
backToTop.setAttribute('aria-label', 'Kembali ke atas');
backToTop.setAttribute('title', 'Kembali ke atas');
backToTop.innerHTML = `
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M6 14.5 12 8l6 6.5" />
  </svg>
  <span>Kembali ke atas</span>
`;
document.body.appendChild(backToTop);

let backToTopTicking = false;

function updateBackToTop() {
  backToTop.classList.toggle('is-visible', window.scrollY > 500);
  backToTopTicking = false;
}

window.addEventListener('scroll', () => {
  if (!backToTopTicking) {
    window.requestAnimationFrame(updateBackToTop);
    backToTopTicking = true;
  }
}, { passive: true });

backToTop.addEventListener('click', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});

updateBackToTop();


/* ============================================
   14. POPUP PENGUMUMAN PPDB 2027/2028
   ============================================ */
const ppdbAnnouncement = document.getElementById('ppdbAnnouncement');
const ppdbAnnouncementClose = document.getElementById('ppdbAnnouncementClose');
const ppdbAnnouncementTrigger = document.getElementById('ppdbAnnouncementTrigger');
const ppdbAnnouncementRegister = document.getElementById('ppdbAnnouncementRegister');
const ppdbAnnouncementDetail = document.getElementById('ppdbAnnouncementDetail');
const ppdbAnnouncementImage = document.getElementById('ppdbAnnouncementImage');

if (ppdbAnnouncement) {
  const announcementStorageKey = 'sq_ppdb_2027_announcement_seen_at';
  const announcementInterval = 24 * 60 * 60 * 1000;
  const compactPoster = 'assets/ppdb-2027-ringkas.webp';
  const completePoster = 'assets/ppdb-2027-lengkap.webp';
  let announcementTimer;

  function markAnnouncementSeen() {
    try {
      localStorage.setItem(announcementStorageKey, String(Date.now()));
    } catch (err) {
      // Popup tetap berfungsi apabila penyimpanan browser tidak tersedia.
    }
  }

  function wasAnnouncementSeenRecently() {
    try {
      const lastSeen = Number(localStorage.getItem(announcementStorageKey) || 0);
      return Date.now() - lastSeen < announcementInterval;
    } catch (err) {
      return false;
    }
  }

  function resetAnnouncementPoster() {
    if (!ppdbAnnouncementImage || !ppdbAnnouncementDetail) return;
    ppdbAnnouncementImage.src = compactPoster;
    ppdbAnnouncementImage.alt = "Penerimaan Santri Baru Ma'had Shafwatul Qur'an Tahun Ajaran 2027–2028";
    ppdbAnnouncementDetail.textContent = 'Lihat Informasi Lengkap';
    ppdbAnnouncementDetail.setAttribute('aria-pressed', 'false');
  }

  function openAnnouncement() {
    clearTimeout(announcementTimer);
    resetAnnouncementPoster();
    if (typeof ppdbAnnouncement.showModal === 'function') {
      ppdbAnnouncement.showModal();
      document.body.classList.add('ppdb-modal-open');
    }
  }

  function closeAnnouncement() {
    if (ppdbAnnouncement.open) ppdbAnnouncement.close();
  }

  ppdbAnnouncementClose?.addEventListener('click', closeAnnouncement);
  ppdbAnnouncementTrigger?.addEventListener('click', openAnnouncement);
  ppdbAnnouncementRegister?.addEventListener('click', closeAnnouncement);

  ppdbAnnouncementDetail?.addEventListener('click', () => {
    const showComplete = ppdbAnnouncementDetail.getAttribute('aria-pressed') !== 'true';
    ppdbAnnouncementImage.src = showComplete ? completePoster : compactPoster;
    ppdbAnnouncementImage.alt = showComplete
      ? "Informasi lengkap Penerimaan Santri Baru Ma'had Shafwatul Qur'an Tahun Ajaran 2027–2028"
      : "Penerimaan Santri Baru Ma'had Shafwatul Qur'an Tahun Ajaran 2027–2028";
    ppdbAnnouncementDetail.textContent = showComplete ? 'Kembali ke Poster Ringkas' : 'Lihat Informasi Lengkap';
    ppdbAnnouncementDetail.setAttribute('aria-pressed', String(showComplete));
    ppdbAnnouncementImage.scrollIntoView({ block: 'nearest' });
  });

  ppdbAnnouncement.addEventListener('click', event => {
    if (event.target === ppdbAnnouncement) closeAnnouncement();
  });

  ppdbAnnouncement.addEventListener('close', () => {
    document.body.classList.remove('ppdb-modal-open');
    markAnnouncementSeen();
    ppdbAnnouncementTrigger?.focus({ preventScroll: true });
  });

  if (!wasAnnouncementSeenRecently()) {
    announcementTimer = window.setTimeout(openAnnouncement, 2200);
  }
}


/* ============================================
   15. TOMBOL "SEBARKAN KEBAIKAN" — PROGRAM SAHABAT DESA
   ============================================
   Sama seperti tombol "Bagikan" di poster PPDB (lihat ppdb.js):
   pakai Web Share API kalau didukung HP/browser, fallback ke
   salin link, fallback terakhir buka WhatsApp dengan pesan siap kirim.
   Ditulis terpisah dari ppdb.js supaya tidak menyentuh kode PPDB
   yang sudah berjalan.
*/
document.querySelectorAll('[data-share-desa]').forEach(button => {
  button.addEventListener('click', async () => {
    const shareUrl = new URL('index.html#sahabatDesa', window.location.href).href;
    const shareData = {
      title: "Sahabat Desa — Ma'had Shafwatul Qur'an",
      text: "Yuk jadi Sahabat Desa — donasi untuk program pendidikan, kesehatan, dan pemberdayaan masyarakat desa sekitar Ma'had Shafwatul Qur'an.",
      url: shareUrl
    };
    const status = button.closest('.donasi-sahabat-desa')?.querySelector('[data-share-status-desa]');

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if (err.name !== 'AbortError' && status) status.textContent = 'Tautan belum berhasil dibagikan.';
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      if (status) status.textContent = 'Tautan Sahabat Desa berhasil disalin.';
    } catch (err) {
      const text = encodeURIComponent(`${shareData.text} ${shareUrl}`);
      window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener');
    }
  });
});
