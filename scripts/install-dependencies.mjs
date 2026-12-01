import {spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGunzip} from 'node:zlib';
import {ROOT,localEnv} from './lib/paths.mjs';
import {ffmpegAsset,ffmpegAssetHashes,ffmpegCachePath,ffmpegRelease,ffmpegTarget} from './lib/ffmpeg-release.mjs';

async function prepareFFmpeg() {
  if(process.env.FFMPEG_BIN)return path.resolve(process.env.FFMPEG_BIN);
  if(fs.existsSync(ffmpegCachePath))return ffmpegCachePath;
  const expected=ffmpegAssetHashes[ffmpegTarget];
  if(!expected)throw new Error(`FFmpeg is required for ${ffmpegTarget}. Set FFMPEG_BIN to its executable path.`);

  fs.mkdirSync(path.dirname(ffmpegCachePath),{recursive:true});
  const url=`https://github.com/eugeneware/ffmpeg-static/releases/download/${ffmpegRelease}/${ffmpegAsset}`;
  for(let attempt=1;attempt<=3;attempt++) {
    const staged=`${ffmpegCachePath}.${randomUUID()}.part`;
    try {
      console.log(`Downloading FFmpeg ${ffmpegRelease} for ${ffmpegTarget} (attempt ${attempt}/3)`);
      // Use a fresh release redirect so an expired CDN signature can be retried.
      const request=`${url}?kalam-install=${randomUUID()}`;
      const response=await fetch(request,{signal:AbortSignal.timeout(240000)});
      if(!response.ok||!response.body)throw new Error(`FFmpeg download returned HTTP ${response.status}.`);
      const hash=createHash('sha256');
      const checksum=new Transform({
        transform(chunk,_encoding,callback) {
          hash.update(chunk);
          callback(null,chunk);
        }
      });
      await pipeline(Readable.fromWeb(response.body),checksum,createGunzip(),fs.createWriteStream(staged,{flags:'wx',mode:0o755}));
      if(hash.digest('hex')!==expected)throw new Error('FFmpeg download failed the SHA-256 check.');
      fs.renameSync(staged,ffmpegCachePath);
      return ffmpegCachePath;
    } catch(error) {
      if(attempt===3)throw error;
      console.warn(error.message);
    } finally {
      fs.rmSync(staged,{force:true});
    }
  }
}

try {
  const ffmpeg=await prepareFFmpeg();
  if(!fs.statSync(ffmpeg,{throwIfNoEntry:false})?.isFile())throw new Error('FFMPEG_BIN must point to an existing executable file.');
  const env={...localEnv(),FFMPEG_BIN:ffmpeg};
  const [command,...args]=process.platform==='win32'
    ? ['cmd.exe','/d','/s','/c','npm ci --no-audit --no-fund']
    : ['npm','ci','--no-audit','--no-fund'];
  const result=spawnSync(command,args,{cwd:ROOT,env,stdio:'inherit'});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;
} catch (error) {
  console.error(error.message);
  process.exitCode=1;
}
