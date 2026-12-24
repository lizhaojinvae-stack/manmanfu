// Coin 06 is stereo PCM at 44100 Hz. Other clips use mono PCM at 22050 Hz. Piano and coin credits in the settings.
const soundSamples = ASSET_SOUNDS;
const clips = new Map();
const voices = new Set();
let nextSound = 0;
function sampleBuffer(kind, variant) {
  const key = kind + variant;
  if (!clips.has(key)) {
    const bytes = Uint8Array.from(atob(soundSamples[kind][variant]), (c) => c.charCodeAt(0));
    const pcm = new DataView(bytes.buffer);
    const channels = kind === 'coin' ? 2 : 1;
    const buffer = soundContext.createBuffer(
      channels,
      bytes.length / (2 * channels),
      kind === 'coin' ? 44100 : 22050
    );
    for (let channel = 0; channel < channels; channel++) {
      const output = buffer.getChannelData(channel);
      for (let i = 0; i < output.length; i++)
        output[i] = pcm.getInt16((i * channels + channel) * 2, true) / 32768;
    }
    clips.set(key, buffer);
  }
  return clips.get(key);
}
function depositSounds(drops) {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!soundEnabled || !AudioEngine || !drops.length) return;
  try {
    soundContext ||= new AudioEngine();
    if (soundContext.state === 'suspended') soundContext.resume().catch(() => {});
    const start = soundContext.currentTime;
    for (const { index, delay } of drops) {
      const kind = keys[index] < 100 ? 'coin' : 'paper';
      const source = soundContext.createBufferSource();
      const volume = soundContext.createGain();
      source.buffer = sampleBuffer(kind, kind === 'coin' ? 0 : nextSound++ % soundSamples[kind].length);
      volume.gain.value =
        kind === 'coin'
          ? drops.length === 1
            ? 0.88
            : drops.length <= 5
              ? 0.43
              : 0.32
          : drops.length > 1
            ? 0.54
            : 0.78;
      source.connect(volume).connect(soundContext.destination);
      source.onended = () => voices.delete(source);
      voices.add(source);
      source.start(start + delay / 1000 + 0.045);
    }
  } catch {
    /* Money is already recorded even when device audio is unavailable. */
  }
}
function toggleSound() {
  soundEnabled = !soundEnabled;
  if (!soundEnabled) stopSounds();
  try {
    localStorage.setItem(storeKey + '.sound', soundEnabled ? 'on' : 'off');
  } catch {}
}
function stopSounds() {
  for (const voice of voices) voice.stop();
  voices.clear();
}
