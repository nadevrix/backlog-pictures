// Video export with WebCodecs, through mediabunny: MP4 (H.264 or HEVC, with AAC or Opus), or WebM where the browser
// cannot encode those.
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec } from 'mediabunny';
import { renderSound } from './sound.js';

// Renders every frame in order and encodes it in the browser. Nothing leaves the device.
export async function exportVideo(engine, { fps = 30, bitrate = 12e6, onProgress, signal } = {}) {
  const wasPlaying = engine.playing; engine.pause();
  const size = { width: engine.width, height: engine.height };
  let codec = await getFirstEncodableVideoCodec(['avc', 'hevc'], { ...size, bitrate }), format = new Mp4OutputFormat(), type = 'video/mp4', ext = 'mp4';
  if (!codec) { codec = await getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { ...size, bitrate }); format = new WebMOutputFormat(); type = 'video/webm'; ext = 'webm'; }
  if (!codec) throw new Error('This browser cannot encode video. Try a recent Chrome or Edge.');
  const output = new Output({ format, target: new BufferTarget() });
  const source = new CanvasSource(engine.canvas, { codec, bitrate });
  output.addVideoTrack(source, { frameRate: fps });
  const sound = await renderSound(engine.recipe);
  const audioCodec = sound && await getFirstEncodableAudioCodec(ext === 'mp4' ? ['aac', 'opus'] : ['opus'], { numberOfChannels: 2, sampleRate: sound.sampleRate, bitrate: 192e3 });
  const audio = audioCodec && new AudioBufferSource({ codec: audioCodec, bitrate: 192e3 });
  if (audio) output.addAudioTrack(audio);
  await output.start();
  if (audio) { await audio.add(sound); audio.close(); }
  const total = Math.round(engine.duration * fps);
  for (let i = 0; i < total; i++) {
    if (signal?.aborted) { await output.cancel(); throw new Error('Export cancelled.'); }
    engine.seek(i / fps); await source.add(i / fps, 1 / fps); onProgress?.((i + 1) / total);
    if (i % 5 === 0) await new Promise((r) => setTimeout(r)); // lets the page draw the progress bar
  }
  await output.finalize(); if (wasPlaying) engine.play();
  return { blob: new Blob([output.target.buffer], { type }), codec, audioCodec: audioCodec || null, ext, frames: total };
}
