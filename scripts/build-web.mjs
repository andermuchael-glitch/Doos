import { cp, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import sharp from 'sharp';
const root=process.cwd(),out=root+'/www';
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const name of ['index.html','script.js','styles.css','sw.js','manifest.json','supabase-config.js','icons'])await cp(root+'/'+name,out+'/'+name,{recursive:true});
await sharp(root+'/icons/doos-512.svg').resize(512,512).png().toFile(out+'/icons/doos-player.png');
await build({entryPoints:[root+'/native-bridge-entry.js'],bundle:true,format:'iife',globalName:'DoosNativeBundle',outfile:out+'/native-bridge.bundle.js',target:['es2020']});
console.log('Doos web assets and native bridge ready.');
