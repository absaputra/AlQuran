/* =========================================================
   AUDIO ENGINE – Al-Quran Digital
   - Direct Audio() playback (no createMediaElementSource CORS issue)
   - Multiple CDN fallbacks per Qari
   - Web Audio API reverb for recording only
   ========================================================= */

class QuranAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.convolverNode = null;
    this.dryGain = null;
    this.wetGain = null;
    this.currentAudio = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;
    this.recordingStream = null;
    this.analyser = null;
    this.reverbPreset = 'cathedral';
    this.reverbMix = 0.6;
    this.autoTuneEnabled = true;
    this.autoTuneAmount = 0.75;
    this.maqam = 'bayati';
  }

  /* ── Web Audio init (for recording / analyser only) ── */
  async init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.connect(this.masterGain);
    await this._buildReverb(this.reverbPreset);
  }

  /* ── Impulse Response generator ── */
  _makeIR(duration, decay, preDelay, roomSize) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buf = this.ctx.createBuffer(2, len, sr);
    const pd = Math.floor(preDelay * sr);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        if (i < pd) { ch[i] = 0; continue; }
        const t = (i - pd) / sr;
        const env = Math.exp(-t / decay);
        ch[i] = (Math.random() * 2 - 1) * env * (roomSize > 0.7
          ? (1 + 0.3 * Math.sin(t * 80)) : 1);
      }
    }
    return buf;
  }

  async _buildReverb(preset) {
    if (!this.ctx) await this.init();
    const P = {
      cathedral:{ dur:6.0, decay:4.5, pre:0.04, room:0.9 },
      stadium:  { dur:5.0, decay:3.5, pre:0.08, room:0.85 },
      haul:     { dur:4.0, decay:3.0, pre:0.03, room:0.8 },
      studio:   { dur:0.3, decay:0.15,pre:0.002,room:0.2 },
      concert:  { dur:3.5, decay:2.5, pre:0.025,room:0.75 },
      room:     { dur:1.5, decay:0.8, pre:0.01, room:0.5 }
    };
    const p = P[preset] || P.cathedral;
    try {
      if (this.convolverNode) this.convolverNode.disconnect();
      if (this.dryGain) this.dryGain.disconnect();
      if (this.wetGain) this.wetGain.disconnect();
    } catch(e) {}

    this.convolverNode = this.ctx.createConvolver();
    this.convolverNode.buffer = this._makeIR(p.dur, p.decay, p.pre, p.room);
    this.dryGain = this.ctx.createGain();
    this.wetGain = this.ctx.createGain();
    this._setMix(this.reverbMix);
    this.dryGain.connect(this.analyser);
    this.convolverNode.connect(this.wetGain);
    this.wetGain.connect(this.analyser);
    this.reverbPreset = preset;
  }

  _setMix(mix) {
    this.reverbMix = Math.max(0, Math.min(1, mix));
    if (this.dryGain) this.dryGain.gain.value = 1 - this.reverbMix * 0.7;
    if (this.wetGain) this.wetGain.gain.value = this.reverbMix;
  }

  setReverbPreset(p) { 
    this.reverbPreset = p;
    // Debounce or at least ensure ctx exists
    if(this.ctx) {
      this._buildReverb(p).catch(err => console.error("Reverb build failed:", err));
    }
  }
  setReverbMix(v) { this._setMix(v); }

  /* ── Maqam pitch engine ── */
  // Semitone offsets per maqam relative to Bayati root
  // Values based on characteristic intervals of each Arabic maqam
  _maqamSemitones(maqam) {
    const table = {
      bayati:   0,     // root — natural, no shift
      hijaz:    -2,    // lower half-tone feels very Arabic/mystic
      nahawand: +2,    // minor-like, warm and emotional  
      rast:     +4,    // major-leaning, bright and confident
      sika:     -3,    // diminished feel, deep and meditative
      jiharka:  +5     // higher register, dramatic and expressive
    };
    return table[maqam] ?? 0;
  }

  _maqamRate(maqam) {
    const semi = this._maqamSemitones(maqam) 
                 * (this.autoTuneEnabled ? Math.max(0.1, this.autoTuneAmount) : 0);
    return Math.pow(2, semi / 12);
  }

  updateMaqam() {
    if (!this.currentAudio) return;
    const rate = this._maqamRate(this.maqam);
    const clamped = Math.max(0.5, Math.min(2.0, rate));
    // preservesPitch=false → playbackRate shifts pitch AND speed;
    // compensate tempo by adjusting back toward 1.0 partially so it doesn't sound too slow/fast
    try {
      // Try preservesPitch = false for true pitch shift without tempo distortion
      this.currentAudio.preservesPitch = false;
      this.currentAudio.mozPreservesPitch = false;
      this.currentAudio.webkitPreservesPitch = false;
    } catch(e) {}
    this.currentAudio.playbackRate = clamped;
  }

  /* ── Quran.com API: fetch official audio URL ── */
  async _getAudioUrl(qari, surahNo) {
    // 1. Coba Quran.com API (api.quran.com) — tidak butuh API key
    if (qari.quranComId) {
      try {
        const apiUrl = `https://api.quran.com/api/v4/chapter_recitations/${qari.quranComId}/${surahNo}`;
        const resp = await fetch(apiUrl);
        if (resp.ok) {
          const data = await resp.json();
          const url = data?.audio_file?.audio_url;
          if (url) return [url]; // sukses, pakai URL dari Quran Foundation CDN
        }
      } catch(e) {
        console.warn('[QuranAudio] Quran.com API failed, using CDN fallback:', e.message);
      }
    }

    // 2. Fallback: CDN langsung dari quranicaudio.com (Quran Foundation)
    const urls = [];
    if (qari.cdnPath) {
      urls.push(`https://download.quranicaudio.com/${qari.cdnPath}/${surahNo}.mp3`);
    }

    // 3. Last resort: islamic.network CDN
    urls.push(`https://cdn.islamic.network/quran/audio-surah/128/${qari.id}/${surahNo}.mp3`);

    return urls;
  }

  /* ── PLAY: Quran.com API → quranicaudio.com CDN ── */
  async playUrl(qari, surahNo, onEnd) {
    this.stopAudio();
    let urls;
    try {
      urls = await this._getAudioUrl(qari, surahNo);
    } catch(e) {
      urls = [`https://cdn.islamic.network/quran/audio-surah/128/${qari.id}/${surahNo}.mp3`];
    }

    let lastErr = null;
    for (const url of urls) {
      try {
        const audio = await this._tryLoad(url);
        // Apply maqam pitch shift
        const rate = this._maqamRate(this.maqam);
        const clamped = Math.max(0.5, Math.min(2.0, rate));
        try {
          audio.preservesPitch = false;
          audio.mozPreservesPitch = false;
          audio.webkitPreservesPitch = false;
        } catch(e) {}
        audio.playbackRate = clamped;
        audio.volume = 1.0;
        audio.addEventListener('ended', () => { if (onEnd) onEnd(); }, { once: true });
        await audio.play();
        this.currentAudio = audio;
        return audio;
      } catch (e) {
        lastErr = e;
        console.warn('[QuranAudio] Failed URL:', url, e.message || e);
      }
    }
    throw lastErr || new Error('Semua sumber audio gagal');
  }

  /* Try loading a URL with timeout */
  _tryLoad(url) {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      
      // Try setting crossOrigin as some CDNs require it, 
      // but others fail if origin is null (local file://).
      // We'll try without it first as it's safer for file:// origins.
      audio.preload = 'auto';

      const cleanup = () => {
        audio.removeEventListener('canplaythrough', onOk);
        audio.removeEventListener('error', onErr);
        clearTimeout(timer);
      };
      const onOk = () => { cleanup(); resolve(audio); };
      const onErr = (e) => { 
        cleanup(); 
        // If failed without crossOrigin, maybe it needs it? 
        // Or just move to next URL.
        reject(new Error(`Load error: ${url}`)); 
      };

      // canplaythrough is better than canplay for stability
      audio.addEventListener('canplaythrough', onOk);
      audio.addEventListener('error', onErr);

      // Reduced timeout to 6s for samples to feel snappier
      const timer = setTimeout(() => {
        cleanup();
        audio.src = '';
        reject(new Error(`Timeout: ${url}`));
      }, 6000);

      audio.src = url;
      audio.load();
    });
  }

  stopAudio() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch(e) {}
      this.currentAudio = null;
    }
  }

  /* ── RECORDING (uses Web Audio API with reverb) ── */
  async startRecording(onData) {
    await this.init();
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 48000 }
    });
    this.recordingStream = stream;

    const micSrc = this.ctx.createMediaStreamSource(stream);
    micSrc.connect(this.dryGain);
    micSrc.connect(this.convolverNode);

    const dest = this.ctx.createMediaStreamDestination();
    this.analyser.connect(dest);

    this.recordedChunks = [];
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus' : 'audio/webm';
    this.mediaRecorder = new MediaRecorder(dest.stream, { mimeType });
    this.mediaRecorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.recordedChunks, { type: mimeType });
      if (onData) onData(blob);
    };
    this.mediaRecorder.start(100); // collect every 100ms
    this.isRecording = true;
    return stream;
  }

  stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;
    }
    if (this.recordingStream) {
      this.recordingStream.getTracks().forEach(t => t.stop());
      this.recordingStream = null;
    }
  }

  getAnalyserData() {
    if (!this.analyser) return new Uint8Array(128);
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    return data;
  }

  downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
}

window.audioEngine = new QuranAudioEngine();
