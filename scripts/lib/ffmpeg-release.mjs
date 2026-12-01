import path from 'node:path';
import {ROOT} from './paths.mjs';

// Binary release used by ffmpeg-static 5.3.0.
export const ffmpegRelease = 'b6.1.1';
export const ffmpegTarget = `${process.platform}-${process.arch}`;
export const ffmpegAsset = `ffmpeg-${ffmpegTarget}.gz`;
export const ffmpegCachePath = path.join(ROOT,'.cache','ffmpeg',ffmpegRelease,ffmpegTarget,
  process.platform==='win32'?'ffmpeg.exe':'ffmpeg');

export const ffmpegAssetHashes = {
  'darwin-arm64':'8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa',
  'darwin-x64':'929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106',
  'linux-arm':'64b115a12f0ab77c277e3c418aae8b40ef881e75e746a0e2d066a206b9bc5172',
  'linux-arm64':'754a678672298bc68156adff58aa7385a592c2b30b1d0ae8750c45c915c4bac0',
  'linux-ia32':'169b27c078a8ecedb814cac67afccf15a9868d63e9d74ef86088adefaa500d00',
  'linux-x64':'bfe8a8fc511530457b528c48d77b5737527b504a3797a9bc4866aeca69c2dffa',
  'win32-x64':'8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77'
};
