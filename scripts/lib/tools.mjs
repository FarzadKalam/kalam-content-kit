import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {ffmpegCachePath} from './ffmpeg-release.mjs';
const require=createRequire(import.meta.url);
export function binary(name) {
  if(name==='ffmpeg') {
    const installed=require('ffmpeg-static');
    return process.env.FFMPEG_BIN||!fs.existsSync(ffmpegCachePath)?installed:ffmpegCachePath;
  }
  if(name==='ffprobe')return require('@ffprobe-installer/ffprobe').path;
  throw new Error('Unknown local media tool: '+name);
}

export function checkMediaBinary(name) {
  try {
    const value=binary(name);
    const result=spawnSync(value,['-version'],{stdio:'ignore',timeout:30000,windowsHide:true});
    return {passed:result.status===0,value};
  } catch {
    return {passed:false};
  }
}
