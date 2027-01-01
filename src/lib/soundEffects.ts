/**
 * Comprehensive Audio Notification & Sound Effects Engine for Garson SaaS
 * Powered by Web Audio API & Web Speech API (Arabic TTS)
 * 
 * Supports distinct, realistic audio profiles for:
 * 1. Super Admin & Manager: High-profile business chime + optional voice alerts
 * 2. Kitchen Staff (KDS): Loud kitchen bell chime for incoming orders
 * 3. Waiters: Crisp Table Ding-Dong bell for calls & "Order Ready" alerts
 * 4. Cashiers (POS): Realistic Cash Register Ka-Ching & barcode scan beeps
 * 5. Customers: Smooth add-to-cart pop & order confirmation chimes
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled: boolean = true;
  private voiceEnabled: boolean = false; // Off by default as requested
  private notificationTone: 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding' = 'sms_classic';
  private isUnlocked: boolean = false;
  private micSensitivity: number = 1.2; // default sensitivity multiplier (0.2 - 3.0)
  private micStream: MediaStream | null = null;
  private micSourceNode: MediaStreamAudioSourceNode | null = null;
  private micGainNode: GainNode | null = null;
  private micAnalyserNode: AnalyserNode | null = null;
  private micAnimFrameId: number | null = null;
  private isMicAnalyzing: boolean = false;
  private continuousAlertTimer: any = null;
  private isAlertActive: boolean = false;

  // 🎚️ Department-specific volume levels (0% to 100%)
  private cashierVolume: number = 100;
  private kitchenVolume: number = 100;
  private waiterVolume: number = 100;

  constructor() {
    // Load persisted settings if available
    if (typeof window !== 'undefined') {
      try {
        const savedTone = localStorage.getItem('garson_notification_tone');
        if (savedTone && ['sms_classic', 'soft_bell', 'cashier', 'ascending_ding'].includes(savedTone)) {
          this.notificationTone = savedTone as any;
        }
        const savedVoice = localStorage.getItem('garson_voice_enabled');
        if (savedVoice !== null) {
          this.voiceEnabled = savedVoice === 'true';
        }
        const savedSensitivity = localStorage.getItem('garson_mic_sensitivity');
        if (savedSensitivity) {
          const parsed = parseFloat(savedSensitivity);
          if (!isNaN(parsed) && parsed >= 0.2 && parsed <= 3.0) {
            this.micSensitivity = parsed;
          }
        }
        const savedCashier = localStorage.getItem('garson_volume_cashier');
        if (savedCashier !== null) {
          const parsed = parseFloat(savedCashier);
          if (!isNaN(parsed)) this.cashierVolume = Math.max(0, Math.min(100, parsed));
        }
        const savedKitchen = localStorage.getItem('garson_volume_kitchen');
        if (savedKitchen !== null) {
          const parsed = parseFloat(savedKitchen);
          if (!isNaN(parsed)) this.kitchenVolume = Math.max(0, Math.min(100, parsed));
        }
        const savedWaiter = localStorage.getItem('garson_volume_waiter');
        if (savedWaiter !== null) {
          const parsed = parseFloat(savedWaiter);
          if (!isNaN(parsed)) this.waiterVolume = Math.max(0, Math.min(100, parsed));
        }
      } catch {}

      const unlockAudio = () => {
        if (!this.isUnlocked) {
          const ctx = this.getAudioContext();
          if (ctx && ctx.state === 'suspended') {
            ctx.resume().then(() => {
              this.isUnlocked = true;
            }).catch(() => {});
          } else if (ctx && ctx.state === 'running') {
            this.isUnlocked = true;
          }
        }
      };

      ['click', 'touchstart', 'pointerdown', 'keydown'].forEach(evt => {
        window.addEventListener(evt, unlockAudio, { passive: true });
      });
    }
  }

  public getAudioContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('garson_voice_enabled', enabled ? 'true' : 'false');
      } catch {}
    }
  }

  public isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  public getNotificationTone(): 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding' {
    return this.notificationTone;
  }

  public setNotificationTone(tone: 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding') {
    this.notificationTone = tone;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('garson_notification_tone', tone);
      } catch {}
    }
  }

  /**
   * 🔔 Play customized notification ring tone (SMS, Soft Bell, Cashier, Ascending Ding)
   */
  public playTone(toneType?: 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding') {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const chosen = toneType || this.notificationTone || 'sms_classic';
    const now = ctx.currentTime;

    try {
      if (chosen === 'sms_classic') {
        // Classic SMS gentle two-tone chime (F#5 739.99Hz -> C#6 1108.73Hz)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(739.99, now);
        gain1.gain.setValueAtTime(0.25, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.18);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1108.73, now + 0.1);
        gain2.gain.setValueAtTime(0.3, now + 0.1);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.1);
        osc2.stop(now + 0.45);
      } else if (chosen === 'soft_bell') {
        // Warm gentle bell chime (A5 880Hz + E6 1318.51Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.65);

        const oscSub = ctx.createOscillator();
        const gainSub = ctx.createGain();
        oscSub.type = 'sine';
        oscSub.frequency.setValueAtTime(1318.51, now + 0.04);
        gainSub.gain.setValueAtTime(0.2, now + 0.04);
        gainSub.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        oscSub.connect(gainSub);
        gainSub.connect(ctx.destination);
        oscSub.start(now + 0.04);
        oscSub.stop(now + 0.55);
      } else if (chosen === 'cashier') {
        // Crisp cashier register ring
        this.playCashRegisterSound();
      } else if (chosen === 'ascending_ding') {
        // Ascending pleasant 3-tone chime (523Hz -> 659Hz -> 784Hz)
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = now + (i * 0.09);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.24, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.35);
        });
      }
    } catch {}
  }

  /**
   * 🎚️ Microphone Sensitivity Controls (0.2x to 3.0x)
   */
  public getMicSensitivity(): number {
    return this.micSensitivity;
  }

  public setMicSensitivity(sensitivity: number) {
    const clamped = Math.max(0.2, Math.min(3.0, sensitivity));
    this.micSensitivity = clamped;
    if (this.micGainNode && this.ctx) {
      try {
        this.micGainNode.gain.setValueAtTime(this.micSensitivity, this.ctx.currentTime);
      } catch {}
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('garson_mic_sensitivity', clamped.toString());
      } catch {}
    }
  }

  /**
   * 🎚️ Department-specific Volume Controls (Cashier, Kitchen, Waiter: 0% to 100%)
   */
  public getCashierVolume(): number {
    return this.cashierVolume;
  }

  public setCashierVolume(volume: number) {
    this.cashierVolume = Math.max(0, Math.min(100, Math.round(volume)));
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('garson_volume_cashier', this.cashierVolume.toString());
      } catch {}
    }
  }

  public getKitchenVolume(): number {
    return this.kitchenVolume;
  }

  public setKitchenVolume(volume: number) {
    this.kitchenVolume = Math.max(0, Math.min(100, Math.round(volume)));
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('garson_volume_kitchen', this.kitchenVolume.toString());
      } catch {}
    }
  }

  public getWaiterVolume(): number {
    return this.waiterVolume;
  }

  public setWaiterVolume(volume: number) {
    this.waiterVolume = Math.max(0, Math.min(100, Math.round(volume)));
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('garson_volume_waiter', this.waiterVolume.toString());
      } catch {}
    }
  }

  public getDepartmentVolume(dept: 'cashier' | 'kitchen' | 'waiter'): number {
    if (dept === 'cashier') return this.getCashierVolume();
    if (dept === 'kitchen') return this.getKitchenVolume();
    if (dept === 'waiter') return this.getWaiterVolume();
    return 100;
  }

  public setDepartmentVolume(dept: 'cashier' | 'kitchen' | 'waiter', volume: number) {
    if (dept === 'cashier') this.setCashierVolume(volume);
    else if (dept === 'kitchen') this.setKitchenVolume(volume);
    else if (dept === 'waiter') this.setWaiterVolume(volume);
  }

  /**
   * 🎙️ Start Real-time Microphone Audio Level & Frequency Visualizer
   * Returns a stop handle and live sensitivity setter
   */
  public async startMicrophoneAnalyzer(
    onDataUpdate: (level: number, frequencyData: Uint8Array) => void
  ): Promise<{ stop: () => void; setSensitivity: (val: number) => void }> {
    this.stopMicrophoneAnalyzer();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('المتصفح لا يدعم التقاط الصوت من المايكروفون');
    }

    const ctx = this.getAudioContext();
    if (!ctx) {
      throw new Error('تعذر تهيئة محرك الصوت في المتصفح');
    }

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false
        },
        video: false
      });

      this.micStream = stream;
      this.micSourceNode = ctx.createMediaStreamSource(stream);
      this.micGainNode = ctx.createGain();
      this.micGainNode.gain.setValueAtTime(this.micSensitivity, ctx.currentTime);

      this.micAnalyserNode = ctx.createAnalyser();
      this.micAnalyserNode.fftSize = 256;
      this.micAnalyserNode.smoothingTimeConstant = 0.75;

      this.micSourceNode.connect(this.micGainNode);
      this.micGainNode.connect(this.micAnalyserNode);
      // NOTE: Do NOT connect to ctx.destination to avoid hearing echo/feedback of own voice

      this.isMicAnalyzing = true;
      const bufferLength = this.micAnalyserNode.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      const timeDataArray = new Uint8Array(bufferLength);

      const updateLoop = () => {
        if (!this.isMicAnalyzing || !this.micAnalyserNode) return;

        this.micAnalyserNode.getByteFrequencyData(dataArray);
        this.micAnalyserNode.getByteTimeDomainData(timeDataArray);

        // Calculate Root-Mean-Square (RMS) for precise volume detection
        let sum = 0;
        for (let i = 0; i < timeDataArray.length; i++) {
          const val = (timeDataArray[i] - 128) / 128;
          sum += val * val;
        }
        const rms = Math.sqrt(sum / timeDataArray.length);
        
        // Scale with sensitivity and normalize to 0 - 100%
        const normalizedLevel = Math.min(100, Math.round(rms * 100 * this.micSensitivity * 2.5));

        onDataUpdate(normalizedLevel, dataArray);

        this.micAnimFrameId = requestAnimationFrame(updateLoop);
      };

      this.micAnimFrameId = requestAnimationFrame(updateLoop);

      return {
        stop: () => this.stopMicrophoneAnalyzer(),
        setSensitivity: (val: number) => this.setMicSensitivity(val)
      };
    } catch (err) {
      this.stopMicrophoneAnalyzer();
      throw err;
    }
  }

  /**
   * 🛑 Stop Microphone Audio Level Analyzer and release microphone stream
   */
  public stopMicrophoneAnalyzer() {
    this.isMicAnalyzing = false;
    if (this.micAnimFrameId !== null) {
      cancelAnimationFrame(this.micAnimFrameId);
      this.micAnimFrameId = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach(track => {
        try {
          track.stop();
        } catch {}
      });
      this.micStream = null;
    }
    if (this.micSourceNode) {
      try {
        this.micSourceNode.disconnect();
      } catch {}
      this.micSourceNode = null;
    }
    if (this.micGainNode) {
      try {
        this.micGainNode.disconnect();
      } catch {}
      this.micGainNode = null;
    }
    if (this.micAnalyserNode) {
      try {
        this.micAnalyserNode.disconnect();
      } catch {}
      this.micAnalyserNode = null;
    }
  }

  /**
   * 🤖 Robot Chirp Effect
   */
  public playClick() {
    this.playRobotChirp(720, 0.04);
  }

  public playSuccess() {
    this.playRobotChirp(880, 0.12);
  }

  public playRobotChirp(freq = 640, duration = 0.08) {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.4, now + duration);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {}
  }

  /**
   * 1. 👨‍🍳 KITCHEN (KDS) & POS NEW ORDER SOUND
   * Plays the user-selected pleasant chime tone (SMS chime by default, non-intrusive)
   */
  public playNewOrderSound() {
    if (!this.soundEnabled || this.kitchenVolume <= 0) return;
    this.playTone();
  }

  /**
   * 🚨 CONTINUOUS INCOMING ORDER ALERT LOOP - DISABLED
   * Background page updates and polling must remain completely silent
   */
  public startContinuousOrderAlert(_intervalMs = 4000) {
    this.stopContinuousOrderAlert();
  }

  public stopContinuousOrderAlert() {
    this.isAlertActive = false;
    if (this.continuousAlertTimer) {
      clearInterval(this.continuousAlertTimer);
      this.continuousAlertTimer = null;
    }
  }

  public isContinuousAlertActive(): boolean {
    return this.isAlertActive;
  }

  /**
   * 2. 🛎️ WAITER CALL BELL (DING-DONG)
   * Traditional table bell ring for Waiters
   */
  public playWaiterCallSound() {
    if (!this.soundEnabled || this.waiterVolume <= 0) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const scale = this.waiterVolume / 100;
    const now = ctx.currentTime;

    // Ding (High Bell)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(987.77, now); // B5
    gain1.gain.setValueAtTime(0.45 * scale, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.7);

    // Dong (Lower Bell resonant)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(783.99, now + 0.25); // G5
    gain2.gain.setValueAtTime(0.5 * scale, now + 0.25);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.25);
    osc2.stop(now + 1.2);

    // Shimmer harmonic
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(1567.98, now + 0.25);
    gain3.gain.setValueAtTime(0.12 * scale, now + 0.25);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(now + 0.25);
    osc3.stop(now + 0.8);
  }

  /**
   * 3. 🍱 KITCHEN ORDER READY SOUND (للنادل والمطعم)
   * High-pitch cheerful 3-note chime
   */
  public playOrderReadySound() {
    if (!this.soundEnabled || this.waiterVolume <= 0) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const scale = this.waiterVolume / 100;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const startTime = ctx.currentTime + (idx * 0.1);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.25 * scale, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }

  /**
   * 4. 💵 CASHIER (POS) / PAYMENT SOUND (KA-CHING)
   * Cash register drawer open & coin chime
   */
  public playCashRegisterSound() {
    if (!this.soundEnabled || this.cashierVolume <= 0) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const scale = this.cashierVolume / 100;
    const now = ctx.currentTime;

    // Metallic latch click
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(320, now);
    osc1.frequency.exponentialRampToValueAtTime(180, now + 0.08);
    gain1.gain.setValueAtTime(0.3 * scale, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.08);

    // High coin ring 1
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1318.51, now + 0.07); // E6
    gain2.gain.setValueAtTime(0.4 * scale, now + 0.07);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.07);
    osc2.stop(now + 0.7);

    // High coin ring 2
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(1760, now + 0.14); // A6
    gain3.gain.setValueAtTime(0.45 * scale, now + 0.14);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(now + 0.14);
    osc3.stop(now + 0.85);
  }

  /**
   * 5. 👑 SUPER ADMIN / MANAGER ACTION SOUND
   * Sophisticated modern digital chime for SaaS actions
   */
  public playAdminAlertSound() {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const freqs = [440, 554.37, 659.25, 880]; // A major chord
    freqs.forEach((f, idx) => {
      const startTime = ctx.currentTime + (idx * 0.07);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, startTime);
      gain.gain.setValueAtTime(0.28, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.5);
    });
  }

  /**
   * 🔔 CRYSTAL NOTIFICATION CHIME (Apple iOS Style)
   * Plays a distinct, elegant two-tone chime for incoming live system notifications
   */
  public playNotificationChime() {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      // Tone 1: 783.99 Hz (G5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(783.99, now);
      gain1.gain.setValueAtTime(0.22, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.28);

      // Tone 2: 1046.50 Hz (C6)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1046.50, now + 0.12);
      gain2.gain.setValueAtTime(0.26, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.55);
    } catch {}
  }

  /**
   * 6. ✨ SUCCESS / CONFIRMATION SOUND
   */
  public playSuccessSound() {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.18);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /**
   * 7. 🛒 ADD TO CART POP
   */
  public playAddToCartSound() {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.08);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /**
   * 8. ⚠️ WARNING / RESTRICTION SOUND
   */
  public playWarningSound() {
    if (!this.soundEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  /**
   * 9. 🗣️ ARABIC VOICE SYNTHESIS (TTS)
   * Speeches realistic vocal alerts in Arabic
   */
  public speakArabic(text: string) {
    if (!this.soundEnabled || !this.voiceEnabled) return;
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel(); // cancel any ongoing speech
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ar-EG-u-nu-latn';
        utterance.rate = 1.05;
        utterance.pitch = 1.0;
        utterance.volume = 0.9;
        
        // Find best Arabic voice if available
        const voices = window.speechSynthesis.getVoices();
        const arabicVoice = voices.find(v => v.lang.includes('ar') || v.name.includes('Arabic'));
        if (arabicVoice) {
          utterance.voice = arabicVoice;
        }

        window.speechSynthesis.speak(utterance);
      }
    } catch {
      // SpeechSynthesis gracefully fails on unsupported environments
    }
  }

  /**
   * Master Unified Dispatcher
   * Automatically picks the right sound and optional voice announcement based on message type
   */
  public notify(
    message: string, 
    type?: 'order' | 'waiter' | 'ready' | 'cash' | 'admin' | 'warning' | 'success',
    voiceText?: string
  ) {
    // 1. Play Tone
    switch (type) {
      case 'order':
        this.playNewOrderSound();
        break;
      case 'waiter':
        this.playWaiterCallSound();
        break;
      case 'ready':
        this.playOrderReadySound();
        break;
      case 'cash':
        this.playCashRegisterSound();
        break;
      case 'admin':
        this.playAdminAlertSound();
        break;
      case 'warning':
        this.playWarningSound();
        break;
      case 'success':
      default:
        this.playSuccessSound();
        break;
    }

    // 2. Play Voice Alert if provided
    if (voiceText) {
      setTimeout(() => {
        this.speakArabic(voiceText);
      }, 250);
    }
  }
}

export const soundEngine = new SoundEngine();

export const setDepartmentVolume = (dept: 'cashier' | 'kitchen' | 'waiter', val: number) => soundEngine.setDepartmentVolume(dept, val);
export const getDepartmentVolume = (dept: 'cashier' | 'kitchen' | 'waiter') => soundEngine.getDepartmentVolume(dept);
export const setKitchenVolume = (val: number) => soundEngine.setKitchenVolume(val);
export const getKitchenVolume = () => soundEngine.getKitchenVolume();
export const setCashierVolume = (val: number) => soundEngine.setCashierVolume(val);
export const getCashierVolume = () => soundEngine.getCashierVolume();
export const setWaiterVolume = (val: number) => soundEngine.setWaiterVolume(val);
export const getWaiterVolume = () => soundEngine.getWaiterVolume();
export const setNotificationTone = (tone: 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding') => soundEngine.setNotificationTone(tone);
export const getNotificationTone = () => soundEngine.getNotificationTone();
export const playNotificationTone = (tone?: 'sms_classic' | 'soft_bell' | 'cashier' | 'ascending_ding') => soundEngine.playTone(tone);
