/* ===================================================
   Al-Quran Digital – Main App Controller
   Manages navigation, state, API calls, UI rendering
   =================================================== */

const API = 'https://api.alquran.cloud/v1';
const state = {
  page: 'home',           // home | surah | studio | qori
  surah: null,            // current surah object
  ayahs: [],              // {ar, id, no}
  qariIdx: 0,
  maqam: 'bayati',
  reverb: 'cathedral',
  reverbMix: 0.6,
  autoTune: true,
  autoTuneAmt: 0.75,
  displayMode: 'standard', // standard | lush | contrast
  isPlaying: false,
  progress: 0,
  searchQ: '',
  recordedBlob: null,
  waveAnimId: null,
  activeTab: 'home'       // home|juz|studio|qori|settings
};

/* ── helpers ─────────────────────────────────────── */
function $(id){ return document.getElementById(id); }
function show(id){ const el=$(id); if(el) el.classList.remove('hidden'); }
function hide(id){ const el=$(id); if(el) el.classList.add('hidden'); }
function showOnly(pageId){
  ['page-home','page-surah','page-studio','page-qori'].forEach(p=>{
    const el=$(p); if(el) el.classList.add('hidden');
  });
  show(pageId);
  window.scrollTo(0,0);
}

/* ── Navigation ─────────────────────────────────── */
function navTo(tab){
  state.activeTab = tab;
  document.querySelectorAll('.nav-item').forEach(el=>{
    el.classList.toggle('nav-active', el.dataset.tab === tab);
  });
  switch(tab){
    case 'home':    showOnly('page-home'); break;
    case 'studio':  showOnly('page-studio'); break;
    case 'qori':    showOnly('page-qori'); break;
  }
}

/* ── Home / Surah List ──────────────────────────── */
function renderHome(){
  const q = state.searchQ.toLowerCase();
  const filtered = SURAHS.filter(s =>
    s.name.toLowerCase().includes(q) ||
    s.meaning.toLowerCase().includes(q) ||
    String(s.no).includes(q)
  );
  const grid = $('surah-grid');
  if(!grid) return;
  grid.innerHTML = filtered.map(s => `
    <button onclick="openSurah(${s.no})"
      class="surah-card group bg-white p-4 rounded-2xl flex items-center justify-between
             hover:bg-emerald-50 transition-all border border-gray-100 hover:border-emerald-200
             hover:shadow-md active:scale-95 w-full text-left">
      <div class="flex items-center gap-3">
        <div class="relative w-10 h-10 flex items-center justify-center shrink-0">
          <span class="material-symbols-outlined text-4xl text-yellow-400 opacity-30 absolute"
            style="font-variation-settings:'FILL' 1">star</span>
          <span class="font-bold text-emerald-900 text-sm z-10">${s.no}</span>
        </div>
        <div>
          <h3 class="font-bold text-base text-emerald-950 leading-tight">${s.name}</h3>
          <div class="flex items-center gap-2 mt-0.5">
            <span class="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded
              ${s.type==='Makkiyah'?'bg-amber-100 text-amber-700':'bg-emerald-100 text-emerald-700'}">
              ${s.type}</span>
            <span class="text-xs text-gray-400">${s.ayat} Ayat</span>
          </div>
        </div>
      </div>
      <div class="text-right shrink-0 ml-2">
        <p class="arabic-name text-emerald-900 font-bold text-xl leading-tight">${s.ar}</p>
        <p class="text-[10px] text-gray-400 mt-0.5">${s.meaning}</p>
      </div>
    </button>`).join('');
}

function renderJuzView(){
  // Juz 1-30 data
  const juzData=[
    {juz:1,start:"Al-Fatihah:1",end:"Al-Baqarah:141"},
    {juz:2,start:"Al-Baqarah:142",end:"Al-Baqarah:252"},
    {juz:3,start:"Al-Baqarah:253",end:"Ali Imran:92"},
    {juz:4,start:"Ali Imran:93",end:"An-Nisa:23"},
    {juz:5,start:"An-Nisa:24",end:"An-Nisa:147"},
    {juz:6,start:"An-Nisa:148",end:"Al-Maidah:81"},
    {juz:7,start:"Al-Maidah:82",end:"Al-Anam:110"},
    {juz:8,start:"Al-Anam:111",end:"Al-Araf:87"},
    {juz:9,start:"Al-Araf:88",end:"Al-Anfal:40"},
    {juz:10,start:"Al-Anfal:41",end:"At-Tawbah:92"},
    {juz:11,start:"At-Tawbah:93",end:"Hud:5"},
    {juz:12,start:"Hud:6",end:"Yusuf:52"},
    {juz:13,start:"Yusuf:53",end:"Ibrahim:52"},
    {juz:14,start:"Al-Hijr:1",end:"An-Nahl:128"},
    {juz:15,start:"Al-Isra:1",end:"Al-Kahfi:74"},
    {juz:16,start:"Al-Kahfi:75",end:"Ta Ha:135"},
    {juz:17,start:"Al-Anbiya:1",end:"Al-Hajj:78"},
    {juz:18,start:"Al-Muminun:1",end:"Al-Furqan:20"},
    {juz:19,start:"Al-Furqan:21",end:"An-Naml:55"},
    {juz:20,start:"An-Naml:56",end:"Al-Ankabut:45"},
    {juz:21,start:"Al-Ankabut:46",end:"Al-Ahzab:30"},
    {juz:22,start:"Al-Ahzab:31",end:"Ya-Sin:27"},
    {juz:23,start:"Ya-Sin:28",end:"Az-Zumar:31"},
    {juz:24,start:"Az-Zumar:32",end:"Fussilat:46"},
    {juz:25,start:"Fussilat:47",end:"Al-Jasiyah:37"},
    {juz:26,start:"Al-Ahqaf:1",end:"Az-Zariyat:30"},
    {juz:27,start:"Az-Zariyat:31",end:"Al-Hadid:29"},
    {juz:28,start:"Al-Mujadilah:1",end:"At-Tahrim:12"},
    {juz:29,start:"Al-Mulk:1",end:"Al-Mursalat:50"},
    {juz:30,start:"An-Naba:1",end:"An-Nas:6"}
  ];
  const grid=$('surah-grid');
  if(!grid) return;
  $('section-title').textContent='Daftar Juz';
  grid.innerHTML = juzData.map(j=>`
    <button onclick="openSurahByJuz(${j.juz})"
      class="surah-card group bg-white p-5 rounded-2xl text-left hover:bg-emerald-50
             transition-all border border-gray-100 hover:border-emerald-200 hover:shadow-md active:scale-95">
      <div class="flex justify-between items-start mb-3">
        <div class="w-11 h-11 rounded-xl flex items-center justify-center
          ${j.juz===30?'bg-emerald-800 text-white':'bg-emerald-50 text-emerald-800 group-hover:bg-emerald-200'}
          font-bold font-headline text-base transition-colors">
          ${j.juz}
        </div>
        <span class="material-symbols-outlined text-gray-200 group-hover:text-amber-300 transition-colors"
          style="font-variation-settings:'FILL' 1">bookmark</span>
      </div>
      <h3 class="font-bold text-lg text-emerald-950 mb-0.5">Juz ${j.juz}${j.juz===30?' (Juz \'Amma)':''}</h3>
      <p class="text-xs text-gray-400">${j.start} — ${j.end}</p>
      <div class="mt-3 flex items-center text-emerald-700 font-bold text-xs uppercase gap-1 group-hover:gap-2 transition-all">
        <span>Mulai Membaca</span>
        <span class="material-symbols-outlined text-sm">chevron_right</span>
      </div>
    </button>`).join('');
}

function openSurahByJuz(juz){
  // map juz to first surah (approximate)
  const juzSurah=[1,2,2,3,4,4,5,6,7,8,9,11,12,15,17,18,21,23,25,27,29,33,36,39,41,46,51,58,67,78];
  openSurah(juzSurah[juz-1] || 1);
}

/* ── Surah Reader ───────────────────────────────── */
async function openSurah(no){
  const s = SURAHS[no-1];
  state.surah = s;
  state.ayahs = [];
  state.displayMode = 'standard';
  audioEngine.stopAudio();
  state.isPlaying = false;
  showOnly('page-surah');
  navHighlight('');

  $('surah-title').textContent = s.name;
  $('surah-arabic-title').textContent = s.ar;
  $('surah-meta').textContent = `Surah ${s.no} • ${s.ayat} Ayat • ${s.type}`;
  $('surah-meaning').textContent = `"${s.meaning}"`;
  $('ayah-list').innerHTML = `<div class="text-center py-16 text-emerald-700">
    <span class="material-symbols-outlined text-5xl animate-spin" style="animation-duration:1.5s">progress_activity</span>
    <p class="mt-3 font-semibold">Memuat surah...</p></div>`;
  applyDisplayMode('standard');

  try {
    const [arRes, idRes] = await Promise.all([
      fetch(`${API}/surah/${no}`).then(r=>r.json()),
      fetch(`${API}/surah/${no}/id.indonesian`).then(r=>r.json())
    ]);
    const arAyahs = arRes.data.ayahs;
    const idAyahs = idRes.data.ayahs;
    state.ayahs = arAyahs.map((a,i)=>({
      no: a.numberInSurah,
      ar: a.text,
      id: idAyahs[i]?.text || ''
    }));
    renderAyahs();
  } catch(e){
    $('ayah-list').innerHTML = `<div class="text-center py-10 text-red-500">
      <p>Gagal memuat data. Periksa koneksi internet.</p>
      <button onclick="openSurah(${no})" class="mt-3 btn-primary px-4 py-2 rounded-xl text-sm">Coba Lagi</button>
    </div>`;
  }
}

function renderAyahs(){
  const s = state.surah;
  const hasBismillah = s.no !== 1 && s.no !== 9;
  $('bismillah-section').style.display = hasBismillah ? '' : 'none';
  const modeClass = state.displayMode === 'lush' ? 'mode-lush' : state.displayMode === 'contrast' ? 'mode-contrast' : '';
  $('ayah-list').innerHTML = state.ayahs.map(a=> `
    <div class="ayah-row flex flex-col gap-3 py-6 px-4 rounded-2xl hover:bg-emerald-50/50 transition-colors border-b border-gray-100">
      <div class="flex items-start gap-3">
        <div class="relative flex items-center justify-center w-9 h-9 shrink-0 mt-1">
          <span class="material-symbols-outlined text-4xl text-amber-300/50 absolute"
            style="font-variation-settings:'FILL' 1">star</span>
          <span class="font-bold text-emerald-800 text-sm z-10">${a.no}</span>
        </div>
        <div class="flex-1">
          <p class="arabic-text text-3xl leading-loose text-right font-bold mb-3">${a.ar}</p>
          <p class="text-sm leading-relaxed text-gray-600">${a.id}</p>
          <div class="flex gap-3 mt-2">
            <button class="icon-btn" title="Bookmark"><span class="material-symbols-outlined">bookmark</span></button>
            <button class="icon-btn" title="Bagikan"><span class="material-symbols-outlined">share</span></button>
          </div>
        </div>
      </div>
    </div>`).join('');
}

function applyDisplayMode(mode){
  state.displayMode = mode;
  const pg = $('page-surah');
  pg.classList.remove('mode-lush','mode-contrast');
  if(mode==='lush') pg.classList.add('mode-lush');
  else if(mode==='contrast') pg.classList.add('mode-contrast');
  document.querySelectorAll('.mode-btn').forEach(b=>{
    b.classList.toggle('active-mode-btn', b.dataset.mode===mode);
  });
}

async function togglePlay(){
  const s = state.surah;
  const qari = QARIS[state.qariIdx];
  if(state.isPlaying){ audioEngine.stopAudio(); setPlayState(false); return; }

  audioEngine.maqam = state.maqam;
  audioEngine.autoTuneEnabled = state.autoTune;
  audioEngine.autoTuneAmount = state.autoTuneAmt;
  $('now-playing-name').textContent = qari.name;
  $('now-playing-surah').textContent = '⏳ Memuat '+s.name+'...';
  show('player-bar');
  setPlayState(true);

  try {
    await audioEngine.playUrl(qari, s.no, ()=>{ setPlayState(false); });
    $('now-playing-surah').textContent = s.name;
  } catch(e){
    setPlayState(false);
    const qariList = QARIS.map((q,i)=>`${i+1}. ${q.name}`).join('\n');
    alert(`Gagal memutar audio untuk ${s.name}.\n\nPastikan:\n• Koneksi internet aktif\n• Coba ganti Qori di tab Qori\n\nPilihan Qori:\n${qariList}`);
  }
}

function setPlayState(playing){
  state.isPlaying = playing;
  const btn = $('play-btn');
  if(btn) btn.innerHTML = `<span class="material-symbols-outlined text-3xl"
    style="font-variation-settings:'FILL' 1">${playing?'pause':'play_arrow'}</span>`;
  if(!playing) { hide('player-bar'); }
}

function downloadSurah(){
  const s = state.surah;
  const qari = QARIS[state.qariIdx];
  // Gunakan Quran Foundation CDN (quranicaudio.com)
  const url = qari.cdnPath
    ? `https://download.quranicaudio.com/${qari.cdnPath}/${s.no}.mp3`
    : `https://cdn.islamic.network/quran/audio-surah/128/${qari.id}/${s.no}.mp3`;
  const a = document.createElement('a');
  a.href = url;
  a.download = `${s.no}-${s.name}-${qari.name}.mp3`;
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>a.remove(), 500);
}

/* ── Qori Page ──────────────────────────────────── */
function renderQoriPage(){
  $('qori-grid').innerHTML = QARIS.map((q,i)=>`
    <div class="qori-card rounded-3xl p-6 flex flex-col items-center text-center
      ${i===state.qariIdx?'ring-4 ring-amber-400 bg-white shadow-xl':'bg-gray-50'}
      transition-all hover:scale-[1.02] cursor-pointer" onclick="selectQari(${i})">
      ${i===state.qariIdx?'<span class="material-symbols-outlined text-amber-400 self-end mb-1" style="font-variation-settings:\'FILL\' 1">check_circle</span>':'<div class="h-7"></div>'}
      <div class="w-28 h-28 rounded-full bg-emerald-200 flex items-center justify-center mb-4
        ${i===state.qariIdx?'ring-4 ring-emerald-600':''}">
        <span class="material-symbols-outlined text-5xl text-emerald-700">person</span>
      </div>
      <h3 class="font-bold text-lg text-emerald-900 mb-1">${q.name}</h3>
      <span class="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full mb-3
        ${i===state.qariIdx?'bg-amber-100 text-amber-700':'bg-gray-200 text-gray-500'}">${q.label}</span>
      <p class="text-sm text-gray-500 leading-relaxed mb-5">${q.desc}</p>
      <button onclick="previewQari(${i},event)"
        class="w-full btn-primary py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2">
        <span class="material-symbols-outlined text-lg">play_circle</span> Dengarkan Sampel
      </button>
    </div>`).join('');
}

function selectQari(i){
  state.qariIdx = i;
  audioEngine.stopAudio();
  setPlayState(false);
  renderQoriPage();
}

async function previewQari(i, e){
  e.stopPropagation();
  selectQari(i);
  const qari = QARIS[i];
  const btn = e.currentTarget || e.target;
  const origText = btn.innerHTML;
  btn.innerHTML = '<span class="material-symbols-outlined text-lg">hourglass_empty</span> Memuat...';
  try {
    await audioEngine.playUrl(qari, 1, ()=>{});
    btn.innerHTML = '<span class="material-symbols-outlined text-lg">pause</span> Sedang Putar';
    setTimeout(()=>{ btn.innerHTML = origText; }, 3000);
  } catch(err) {
    btn.innerHTML = origText;
    alert('Gagal memuat sampel. Periksa koneksi internet.');
  }
}

/* ── Studio Page ─────────────────────────────────── */
function renderStudio(){
  // maqam select
  const mSel = $('maqam-select');
  if(mSel){ mSel.innerHTML = MAQAMAT.map(m=>
    `<option value="${m.id}" ${m.id===state.maqam?'selected':''}>${m.name} – ${m.desc}</option>`).join('');
  }
  // reverb buttons
  REVERB_PRESETS.forEach(p=>{
    const btn = $('reverb-'+p.id);
    if(btn) btn.classList.toggle('reverb-active', p.id===state.reverb);
  });
  // sliders
  const rm=$('reverb-mix'); if(rm) rm.value=Math.round(state.reverbMix*100);
  const at=$('autotune-range'); if(at) at.value=Math.round(state.autoTuneAmt*100);
  const atToggle=$('autotune-toggle'); if(atToggle) atToggle.checked=state.autoTune;
}

function selectMaqam(val){
  state.maqam = val;
  audioEngine.maqam = val;
  audioEngine.updateMaqam();
  // Tampilkan feedback visual: nama maqam aktif
  const maqamData = MAQAMAT.find(m => m.id === val);
  const badge = $('maqam-active-badge');
  if(badge && maqamData){
    badge.textContent = maqamData.name + ' — ' + maqamData.desc;
    badge.classList.remove('hidden');
  }
}

function selectReverb(preset){
  state.reverb = preset;
  audioEngine.setReverbPreset(preset);
  
  // Re-render only reverb buttons for instant feedback
  REVERB_PRESETS.forEach(p => {
    const btn = document.getElementById('reverb-' + p.id);
    if (btn) {
      btn.classList.toggle('reverb-active', p.id === preset);
      // Update the radio-like indicator
      const indicator = btn.querySelector('.w-4.h-4');
      if (indicator) {
        indicator.classList.toggle('bg-emerald-800', p.id === preset);
        indicator.classList.toggle('border-emerald-800', p.id === preset);
        indicator.classList.toggle('border-gray-300', p.id !== preset);
      }
    }
  });
}

function setReverbMix(val){
  state.reverbMix = val/100;
  audioEngine.setReverbMix(state.reverbMix);
}

function setAutoTune(checked){ 
  state.autoTune = checked; 
  audioEngine.autoTuneEnabled = checked;
  audioEngine.updateMaqam();
  // Visual feedback
  const label = $('autotune-status');
  if(label) label.textContent = checked ? 'Aktif' : 'Nonaktif';
}

function setAutoTuneAmt(val){ 
  state.autoTuneAmt = val/100; 
  audioEngine.autoTuneAmount = state.autoTuneAmt; 
  audioEngine.updateMaqam();
  // Visual feedback: show intensity percentage
  const pct = $('autotune-pct');
  if(pct) pct.textContent = Math.round(val) + '%';
}

let recInterval = null;
async function toggleRecord(){
  if(audioEngine.isRecording){
    audioEngine.stopRecording();
    clearInterval(recInterval);
    $('rec-time').textContent='00:00';
    $('rec-dot').classList.remove('bg-red-500','animate-pulse');
    $('rec-dot').classList.add('bg-emerald-800');
    $('rec-btn').innerHTML=`<span class="material-symbols-outlined text-4xl">mic</span>`;
    $('rec-btn').classList.remove('bg-red-500');
    $('rec-btn').classList.add('btn-primary');
    return;
  }
  try {
    await audioEngine.startRecording(blob=>{
      state.recordedBlob = blob;
      const url = URL.createObjectURL(blob);
      const ap = $('rec-audio');
      if(ap){ ap.src = url; }
      show('rec-download');
    });
    $('rec-btn').innerHTML=`<span class="material-symbols-outlined text-4xl">stop</span>`;
    $('rec-btn').classList.add('bg-red-500');
    $('rec-btn').classList.remove('btn-primary');
    $('rec-dot').classList.remove('bg-emerald-800');
    $('rec-dot').classList.add('bg-red-500','animate-pulse');
    hide('rec-download');
    let secs=0;
    recInterval = setInterval(()=>{
      secs++;
      const m=String(Math.floor(secs/60)).padStart(2,'0');
      const s=String(secs%60).padStart(2,'0');
      $('rec-time').textContent=`${m}:${s}`;
    },1000);
  } catch(e){ 
    console.error('Recording error:', e);
    alert('Izin mikrofon diperlukan untuk merekam. Pastikan izin mikrofon sudah diberikan di pengaturan aplikasi.'); 
  }
}

function downloadRecording(){
  if(state.recordedBlob){
    audioEngine.downloadBlob(state.recordedBlob, `tilawah-${state.maqam}-${state.reverb}.webm`);
  }
}

function deleteRecording(){
  state.recordedBlob = null;
  const ap = $('rec-audio');
  if(ap){ ap.src = ''; ap.load(); }
  hide('rec-download');
}

/* ── Waveform Visualizer ────────────────────────── */
function startWaveAnim(canvasId){
  const canvas = $(canvasId);
  if(!canvas) return;
  const ctx2d = canvas.getContext('2d');
  function draw(){
    state.waveAnimId = requestAnimationFrame(draw);
    const data = audioEngine.getAnalyserData();
    const W=canvas.width, H=canvas.height;
    ctx2d.clearRect(0,0,W,H);
    const barW = W / data.length * 2;
    data.forEach((v,i)=>{
      const h = (v/255) * H;
      const alpha = 0.3 + (v/255)*0.7;
      ctx2d.fillStyle = `rgba(6,78,59,${alpha})`;
      ctx2d.fillRect(i*barW, H-h, barW-1, h);
    });
  }
  draw();
}

/* ── Search ─────────────────────────────────────── */
function onSearch(q){
  state.searchQ = q;
  $('section-title').textContent = q ? `Hasil "${q}"` : 'Daftar Surat';
  renderHome();
}

function navHighlight(tab){
  document.querySelectorAll('.nav-item').forEach(el=>{
    el.classList.toggle('nav-active', el.dataset.tab===tab);
  });
}

/* ── Back button ─────────────────────────────────── */
function goBack(){
  audioEngine.stopAudio();
  setPlayState(false);
  showOnly('page-home');
  navHighlight('home');
}

/* ── Init ───────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', ()=>{
  renderHome();
  renderQoriPage();
  renderStudio();
  startWaveAnim('wave-canvas');
  // search
  const si=$('search-input');
  if(si) si.addEventListener('input', e=>onSearch(e.target.value));
});
