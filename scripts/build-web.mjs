import { cp, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import sharp from 'sharp';
const root=process.cwd(),out=root+'/www';
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const name of ['index.html','script.js','styles.css','sw.js','manifest.json','supabase-config.js','lazy-activate.js','icons'])await cp(root+'/'+name,out+'/'+name,{recursive:true});
await sharp(root+'/icons/doos-512.svg').resize(512,512).png().toFile(out+'/icons/doos-player.png');

// Existing bundles
await build({entryPoints:[root+'/supabase-entry.js'],bundle:true,format:'iife',outfile:out+'/supabase-client.bundle.js',target:['es2020']});
await build({entryPoints:[root+'/native-bridge-entry.js'],bundle:true,format:'iife',globalName:'DoosNativeBundle',outfile:out+'/native-bridge.bundle.js',target:['es2020']});

// New modular storage (available as window.DoosStorage)
await build({
  entryPoints:[root+'/src/core/storage.js'],
  bundle:true,
  format:'iife',
  globalName:'DoosStorage',
  outfile:out+'/storage.bundle.js',
  target:['es2020']
});

// Explorer integration helpers (available as window.DoosExplorer)
await build({
  entryPoints:[root+'/src/core/explorer-integration.js'],
  bundle:true,
  format:'iife',
  globalName:'DoosExplorer',
  outfile:out+'/explorer-integration.bundle.js',
  target:['es2020']
});

// Lazy loading helper (available as window.DoosLazy)
await build({
  entryPoints:[root+'/src/core/lazy-apps.js'],
  bundle:true,
  format:'iife',
  globalName:'DoosLazy',
  outfile:out+'/lazy-apps.bundle.js',
  target:['es2020']
});

console.log('Doos web assets + modular bundles ready.');
