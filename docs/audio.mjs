// The first touch or keystroke unlocks audio. All sound is synthesized locally.
let audio, bus;
export function unlock(on) {
  if (!on) {
    if (bus) bus.gain.value = 0;
    return;
  }
  if (!window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    bus = audio.createGain();
    bus.connect(audio.destination);
  }
  bus.gain.value = .27;
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

export function thudPitch(amount) {
  return Math.max(42,126*Math.pow(100/amount,.115));
}
export function play(effect, index=0) {
  if (!audio || !bus.gain.value) return;
  const notes = [262,330,392,523,659,784,880,1047];
  function tone(hz, end, length, delay=0, peak=.65) {
    const t = audio.currentTime + delay;
    const wave = audio.createOscillator(), volume = audio.createGain();
    wave.frequency.setValueAtTime(hz,t);
    wave.frequency.exponentialRampToValueAtTime(end,t+.07);
    volume.gain.setValueAtTime(.001,t);
    volume.gain.linearRampToValueAtTime(peak,t+.008);
    volume.gain.exponentialRampToValueAtTime(.001,t+length);
    wave.connect(volume).connect(bus);
    wave.start(t);
    wave.stop(t+length);
  }
  const note = notes[index % notes.length];
  if (effect === 'thud') {
    // A low falling boom plus a brief woody attack for small speakers.
    const bass=thudPitch(index);
    tone(bass*1.85,bass,.34,0,.72);
    tone(bass*3.6,bass*2.6,.14,0,.29);
    tone(720,260,.045,0,.13);
  }
  else if (effect === 'win') [523,659,784,1047].forEach((n,i) => tone(n,n,.29,i*.065));
  else if (effect === 'stop') { tone(300,175,.23); tone(220,125,.28,.13); }
  else if (effect === '-') tone(490,180,.16);
  else if (effect === '/') tone(900,400,.1);
  else if (effect === 'key') tone(note*1.6,note,.10);
  else tone(note*.55,note,.2);
}
