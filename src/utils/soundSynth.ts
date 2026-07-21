// High-Fidelity Web Audio Synthesizer for SmartBell School Enterprise Chimes
let audioCtx: AudioContext | null = null;
let activeSirenNode: { osc: OscillatorNode; gain: GainNode } | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function playDengDong(volume: number = 0.8): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    // Gain node for global volume
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume * 0.5, now);
    masterGain.connect(ctx.destination);

    // Note 1: E4 (329.63 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(329.63, now);
    
    gain1.gain.setValueAtTime(1.0, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 1.0);
    
    osc1.connect(gain1);
    gain1.connect(masterGain);
    
    osc1.start(now);
    osc1.stop(now + 1.2);

    // Note 2: C4 (261.63 Hz) starting after 0.7 seconds
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(261.63, now + 0.7);
    
    gain2.gain.setValueAtTime(0.0, now);
    gain2.gain.setValueAtTime(1.0, now + 0.7);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 2.0);
    
    osc2.connect(gain2);
    gain2.connect(masterGain);
    
    osc2.start(now + 0.7);
    osc2.stop(now + 2.2);

    setTimeout(() => {
      resolve();
    }, 2200);
  });
}

export function playThreeTone(volume: number = 0.8): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume * 0.5, now);
    masterGain.connect(ctx.destination);

    const notes = [
      { freq: 392.00, start: 0.0, end: 0.6 }, // G4
      { freq: 493.88, start: 0.4, end: 1.0 }, // B4
      { freq: 587.33, start: 0.8, end: 1.8 }  // D5
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle'; // Warmer harmonic spectrum
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      
      gain.gain.setValueAtTime(0.0, now);
      gain.gain.setValueAtTime(0.8, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.005, now + n.end);
      
      osc.connect(gain);
      gain.connect(masterGain);
      
      osc.start(now + n.start);
      osc.stop(now + n.end + 0.2);
    });

    setTimeout(() => {
      resolve();
    }, 2000);
  });
}

export function playWestminster(volume: number = 0.8): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume * 0.4, now);
    masterGain.connect(ctx.destination);

    // Westminster tune frequencies (quarter notes, with sweet bell decay)
    // E4 (329.63), G#4 (415.30), F#4 (369.99), B3 (246.94)
    // E4 (329.63), F#4 (369.99), G#4 (415.30), E4 (329.63)
    const melody = [
      { freq: 329.63, time: 0.0 },
      { freq: 415.30, time: 0.6 },
      { freq: 369.99, time: 1.2 },
      { freq: 246.94, time: 1.8 },
      
      { freq: 329.63, time: 2.6 },
      { freq: 369.99, time: 3.2 },
      { freq: 415.30, time: 3.8 },
      { freq: 329.63, time: 4.4 }
    ];

    melody.forEach((note) => {
      // Primary Chime
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.time);
      
      // Sweet metal bell sub-overtone for realistic depth
      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(note.freq * 2.002, now + note.time); // slightly detuned octave
      
      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.0, now);
      overtoneGain.gain.setValueAtTime(0.15, now + note.time);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + note.time + 0.4);

      gain.gain.setValueAtTime(0.0, now);
      gain.gain.setValueAtTime(0.8, now + note.time);
      gain.gain.exponentialRampToValueAtTime(0.005, now + note.time + 1.2);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      
      gain.connect(masterGain);
      overtoneGain.connect(masterGain);

      osc.start(now + note.time);
      osc.stop(now + note.time + 1.4);
      
      overtone.start(now + note.time);
      overtone.stop(now + note.time + 1.4);
    });

    setTimeout(() => {
      resolve();
    }, 5800);
  });
}

export function playClassicBell(volume: number = 0.8): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume * 0.4, now);
    masterGain.connect(ctx.destination);

    // Simulate mechanical bell hammer striking 15 times rapidly (tremolo)
    const duration = 2.0;
    const strikeRate = 12; // strikes per second
    const totalStrikes = duration * strikeRate;

    for (let i = 0; i < totalStrikes; i++) {
      const strikeTime = now + (i / strikeRate);
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      // Metallic frequency mix
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, strikeTime);
      
      // Quick dampening resonance
      gain.gain.setValueAtTime(0.0, now);
      gain.gain.setValueAtTime(0.6, strikeTime);
      gain.gain.exponentialRampToValueAtTime(0.01, strikeTime + 0.15);
      
      // Filter out raw buzz to make it sound clanging and metallic
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, strikeTime);
      filter.Q.setValueAtTime(4, strikeTime);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      
      osc.start(strikeTime);
      osc.stop(strikeTime + 0.2);
    }

    // Resonant hum remaining after the strikes stop
    const humOsc = ctx.createOscillator();
    const humGain = ctx.createGain();
    humOsc.type = 'sine';
    humOsc.frequency.setValueAtTime(880, now);
    
    humGain.gain.setValueAtTime(0.0, now);
    humGain.gain.setValueAtTime(0.2, now);
    humGain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.8);
    
    humOsc.connect(humGain);
    humGain.connect(masterGain);
    
    humOsc.start(now);
    humOsc.stop(now + duration + 1.0);

    setTimeout(() => {
      resolve();
    }, 3000);
  });
}

export function playDigitalGong(volume: number = 0.8): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume * 0.6, now);
    masterGain.connect(ctx.destination);

    const baseFreq = 98.0; // Low G2
    const partials = [1.0, 1.414, 1.89, 2.34, 3.12, 4.0]; // Non-harmonic gong partials

    partials.forEach((mult, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = index === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq * mult, now);
      
      // Higher frequencies decay faster in physical metal gongs
      const decay = 2.5 / (index + 1);
      
      gain.gain.setValueAtTime(0.8 / (index + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.002, now + decay);
      
      osc.connect(gain);
      gain.connect(masterGain);
      
      osc.start(now);
      osc.stop(now + decay + 0.2);
    });

    setTimeout(() => {
      resolve();
    }, 2800);
  });
}

export function startEmergencySiren(volume: number = 0.8) {
  stopEmergencySiren(); // Prevent overlaps
  
  const ctx = getAudioContext();
  const now = ctx.currentTime;
  
  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(volume * 0.5, now);
  gainNode.connect(ctx.destination);
  
  const oscNode = ctx.createOscillator();
  oscNode.type = 'sawtooth';
  oscNode.frequency.setValueAtTime(400, now);
  
  // Create repetitive frequency sweeping
  // Sweeps 400Hz -> 1000Hz -> 400Hz every 1 second
  let oscFreq = oscNode.frequency;
  oscNode.connect(gainNode);
  oscNode.start(now);

  const lfo = ctx.createOscillator();
  lfo.frequency.value = 1.2; // 1.2 Hz siren oscillation
  
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 350; // Sweeping range (+/- 350Hz)
  
  lfo.connect(lfoGain);
  lfoGain.connect(oscFreq);
  
  lfo.start(now);

  activeSirenNode = { osc: oscNode, gain: gainNode };
}

export function stopEmergencySiren() {
  if (activeSirenNode) {
    try {
      activeSirenNode.osc.stop();
    } catch (e) {}
    activeSirenNode = null;
  }
}

export function playTriggerSound(type: string, volume: number = 0.8): Promise<void> {
  switch (type) {
    case 'deng_dong':
      return playDengDong(volume);
    case 'three_tone':
      return playThreeTone(volume);
    case 'westminster':
      return playWestminster(volume);
    case 'classic':
      return playClassicBell(volume);
    case 'gong':
      return playDigitalGong(volume);
    default:
      return playDengDong(volume);
  }
}

// Simulated Background Music Synthesizer Loop (Generates ultra soft warm ambient chords)
let ambientTimer: number | null = null;
let ambientGainNode: GainNode | null = null;
let currentChordIndex = 0;

const Chords = [
  [130.81, 164.81, 196.00], // C3, E3, G3 (C Major)
  [110.00, 138.61, 164.81], // A2, C#3, E3 (A Major)
  [174.61, 220.00, 261.63], // F3, A3, C4 (F Major)
  [146.83, 196.00, 246.94]  // G3, B3, D4 (G Major)
];

export function startAmbientBackgroundMusic(volume: number = 0.2): void {
  stopAmbientBackgroundMusic();
  
  const ctx = getAudioContext();
  const now = ctx.currentTime;
  
  ambientGainNode = ctx.createGain();
  ambientGainNode.gain.setValueAtTime(volume * 0.15, now); // Very quiet ambient backing
  ambientGainNode.connect(ctx.destination);
  
  let beatCount = 0;
  
  // Play an arpeggiated beat every 350ms
  ambientTimer = window.setInterval(() => {
    const context = getAudioContext();
    const t = context.currentTime;
    
    const chord = Chords[currentChordIndex];
    const noteFreq = chord[beatCount % chord.length];
    
    const osc = context.createOscillator();
    const noteGain = context.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(noteFreq, t);
    
    // Smooth release to prevent clicks
    noteGain.gain.setValueAtTime(0.0, t);
    noteGain.gain.linearRampToValueAtTime(0.2, t + 0.05);
    noteGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    
    osc.connect(noteGain);
    if (ambientGainNode) {
      noteGain.connect(ambientGainNode);
    }
    
    osc.start(t);
    osc.stop(t + 0.95);
    
    beatCount++;
    if (beatCount % 8 === 0) {
      currentChordIndex = (currentChordIndex + 1) % Chords.length;
    }
  }, 350);
}

export function stopAmbientBackgroundMusic(): void {
  if (ambientTimer) {
    clearInterval(ambientTimer);
    ambientTimer = null;
  }
  if (ambientGainNode) {
    try {
      ambientGainNode.disconnect();
    } catch (e) {}
    ambientGainNode = null;
  }
}

export function setAmbientVolume(volume: number): void {
  if (ambientGainNode) {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    // Smooth transition over 400ms to mimic analog fade-out/fade-in
    ambientGainNode.gain.linearRampToValueAtTime(volume * 0.15, now + 0.4);
  }
}

