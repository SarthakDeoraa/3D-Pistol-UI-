import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

/**
 * Checks whether ./assets/pistol.glb (or ./public/assets/pistol.glb) exists on disk
 * and exposes its URL via `virtual:pistol-asset`, while serving ./assets/* in dev/build.
 * This ensures zero 404 network console errors when the optional GLB is not present,
 * and seamless automatic loading the instant a user drops in ./assets/pistol.glb.
 */
function pistolAssetPlugin() {
  const virtualId = 'virtual:pistol-asset';
  const resolvedVirtualId = '\0' + virtualId;
  let rootDir = process.cwd();

  const findGlb = () => {
    const rootCandidate = path.resolve(rootDir, 'assets/pistol.glb');
    if (fs.existsSync(rootCandidate)) {
      return { exists: true, filePath: rootCandidate, url: './assets/pistol.glb' };
    }
    const publicCandidate = path.resolve(rootDir, 'public/assets/pistol.glb');
    if (fs.existsSync(publicCandidate)) {
      return { exists: true, filePath: publicCandidate, url: './assets/pistol.glb' };
    }
    return { exists: false, filePath: null, url: null };
  };

  return {
    name: 'kalt-pistol-asset-detector',
    configResolved(config) {
      rootDir = config.root;
    },
    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
    },
    load(id) {
      if (id === resolvedVirtualId) {
        const info = findGlb();
        return `export const PISTOL_GLB_URL = ${JSON.stringify(info.url)};`;
      }
    },
    configureServer(server) {
      server.middlewares.use('/assets', (req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
        const fullPath = path.resolve(rootDir, 'assets', safeRel);
        if (fullPath.startsWith(path.resolve(rootDir, 'assets')) && fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          const ext = path.extname(fullPath).toLowerCase();
          if (ext === '.glb') res.setHeader('Content-Type', 'model/gltf-binary');
          fs.createReadStream(fullPath).pipe(res);
          return;
        }
        next();
      });
    },
    closeBundle() {
      const rootCandidate = path.resolve(rootDir, 'assets/pistol.glb');
      if (fs.existsSync(rootCandidate)) {
        const outDir = path.resolve(rootDir, 'dist/assets');
        fs.mkdirSync(outDir, { recursive: true });
        fs.copyFileSync(rootCandidate, path.resolve(outDir, 'pistol.glb'));
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [pistolAssetPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2020',
  },
});
