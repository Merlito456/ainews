// Base64 decoding
export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Convert raw PCM data (Int16) to AudioBuffer (Float32)
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      // Convert Int16 to Float32 (-1.0 to 1.0)
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// --- Generative Sound Engine ---
export class NewsAudioEngine {
  private ctx: AudioContext;
  private masterGain: GainNode;
  private activeNodes: AudioNode[] = [];
  private isPlaying: boolean = false;
  private nextTickTime: number = 0;
  private timerId: number | null = null;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0; // Start silent
    this.masterGain.connect(ctx.destination);
  }

  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    
    // Fade in volume
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 2); // Target volume 12%

    // Layer 1: Deep Bass Drone (Tension) - 60Hz
    this.createDrone(60, 'sawtooth', 150); 
    // Layer 2: Mid Drone (Atmosphere) - 110Hz
    this.createDrone(110, 'triangle', 400);

    // Start Rhythmic Ticker (Teletype / Data sound)
    this.nextTickTime = this.ctx.currentTime;
    this.scheduleTicks();
  }

  stop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    
    // Fade out
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1.5);
    
    if (this.timerId) window.clearTimeout(this.timerId);
    
    // Cleanup nodes after fade out
    setTimeout(() => {
        this.activeNodes.forEach(n => {
            try { (n as any).stop?.(); } catch(e){}
            try { n.disconnect(); } catch(e){}
        });
        this.activeNodes = [];
    }, 1600);
  }

  private createDrone(freq: number, type: OscillatorType, filterFreq: number) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      
      // LFO to modulate filter for "breathing" effect
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.05 + Math.random() * 0.05; // Very slow
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 100;
      
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      
      osc.connect(filter);
      filter.connect(this.masterGain);
      osc.start();

      this.activeNodes.push(osc, filter, lfo, lfoGain);
  }

  private scheduleTicks() {
      if (!this.isPlaying) return;
      
      const lookahead = 0.1;
      const interval = 0.125; // 1/16th notes approx tempo

      while (this.nextTickTime < this.ctx.currentTime + lookahead) {
          // Play a "teletype" blip occasionally (random data chatter)
          if (Math.random() > 0.7) {
              this.playBlip(this.nextTickTime);
          }
          this.nextTickTime += interval;
      }
      this.timerId = window.setTimeout(() => this.scheduleTicks(), 25);
  }

  private playBlip(time: number) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      // Computer-like frequencies
      osc.frequency.value = 800 + Math.random() * 600; 
      
      const gain = this.ctx.createGain();
      gain.gain.value = 0.04;
      gain.gain.setValueAtTime(0.04, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      
      osc.connect(gain);
      gain.connect(this.masterGain);
      
      osc.start(time);
      osc.stop(time + 0.05);
      
      // Cleanup transient nodes later (simplified)
      setTimeout(() => {
          osc.disconnect();
          gain.disconnect();
      }, 1000);
  }
}