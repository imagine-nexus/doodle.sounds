#!/usr/bin/env node
/**
 * Doodle Sound Encoder CLI
 * Packages multi-channel audio stems into an Opus HLS stream alongside a .dsm.json manifest.
 * Usage: node packages/encoder-cli/encode.mjs <input_audio.wav> <output_dir>
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [, , inputFile, outputDir = './dist-stream'] = process.argv;

if (!inputFile) {
  console.log('Usage: node packages/encoder-cli/encode.mjs <input_multichannel.wav> [output_dir]');
  process.exit(1);
}

fs.mkdirSync(outputDir, { recursive: true });
const outPlaylist = path.join(outputDir, 'doodle-audio.m3u8');

console.log(`[Doodle Encoder] Loudness normalizing to -18 LKFS & encoding Opus HLS...`);
const cmd = [
  'ffmpeg -y',
  `-i "${inputFile}"`,
  '-af "loudnorm=I=-18:TP=-1.0:LRA=11"',
  '-c:a libopus -b:a 256k',
  '-f hls -hls_time 4 -hls_playlist_type vod',
  `"${outPlaylist}"`
].join(' ');

try {
  execSync(cmd, { stdio: 'inherit' });
  console.log(`[Doodle Encoder] Done! Playlist saved to ${outPlaylist}`);
} catch (err) {
  console.error('[Doodle Encoder] FFmpeg failed. Ensure ffmpeg is installed in PATH.');
  process.exit(1);
}
