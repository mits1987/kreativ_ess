#!/usr/bin/env node
/* ==========================================================================
   Kreativ ESS — Build Script (esbuild + PostCSS)
   Bundles CSS and JS for production and development
   ========================================================================== */

const { build } = require('esbuild');
const postcss = require('postcss');
const postcssImport = require('postcss-import');
const postcssNested = require('postcss-nested');
const postcssPresetEnv = require('postcss-preset-env');
const cssnano = require('cssnano');
const fs = require('fs');
const path = require('path');
const glob = require('glob');

const isWatch = process.argv.includes('--watch');
const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

const DIST_DIR = 'public/dist';
const CSS_ENTRY = 'public/css/kreativ_ess.bundle.css';
const JS_ENTRY = 'public/js/kreativ_ess.bundle.js';

function createPostCSSPlugins() {
  const plugins = [
    postcssImport({ root: 'public/css', path: ['public/css'] }),
    postcssNested(),
    postcssPresetEnv({
      stage: 3,
      features: {
        'nesting-rules': true,
        'custom-properties': true,
        'color-function': true,
        'oklab-function': true,
        'light-dark-function': true,
      },
      autoprefixer: { flexbox: 'no-2009', grid: 'autoplace' },
    }),
  ];

  if (isProd) {
    plugins.push(cssnano({
      reduceIdents: false,
      zindex: false,
      discardComments: { removeAll: true },
      svgo: { plugins: [{ name: 'removeViewBox', active: false }] },
    }));
  }

  return plugins;
}

async function cleanDist() {
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true });
  }
  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'css'), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'js'), { recursive: true });
}

async function buildCSS() {
  const cssContent = fs.readFileSync(CSS_ENTRY, 'utf8');
  const plugins = createPostCSSPlugins();
  const processor = postcss(plugins);
  const result = await processor.process(cssContent, { from: CSS_ENTRY, to: path.join(DIST_DIR, 'css/kreativ_ess.bundle.css') });

  const outputPath = path.join(DIST_DIR, 'css/kreativ_ess.bundle.css');
  fs.writeFileSync(outputPath, result.css);
  console.log(`✓ CSS: ${outputPath} (${(result.css.length / 1024).toFixed(1)} KB)`);

  if (result.map) {
    fs.writeFileSync(outputPath + '.map', result.map.toString());
  }

  return result.css;
}

async function buildJS() {
  const entryPoints = glob.sync(JS_ENTRY);

  if (entryPoints.length === 0) {
    console.log('⚠ No JS entry point found, skipping JS build');
    return;
  }

  await build({
    entryPoints,
    bundle: true,
    outfile: path.join(DIST_DIR, 'js/kreativ_ess.bundle.js'),
    platform: 'browser',
    target: ['es2020', 'chrome89', 'firefox78', 'safari15', 'edge89'],
    format: 'iife',
    globalName: 'KreativESS',
    sourcemap: !isProd,
    minify: isProd,
    treeShaking: true,
    legalComments: isProd ? 'none' : 'inline',
    define: {
      'process.env.NODE_ENV': JSON.stringify(isProd ? 'production' : 'development'),
    },
    loader: {
      '.js': 'js',
      '.mjs': 'js',
    },
    logLevel: 'info',
  });

  const outputPath = path.join(DIST_DIR, 'js/kreativ_ess.bundle.js');
  const size = fs.statSync(outputPath).size;
  console.log(`✓ JS: ${outputPath} (${(size / 1024).toFixed(1)} KB)`);
}

async function copyAssets() {
  const assetsDir = 'public/images';
  const destDir = path.join(DIST_DIR, 'images');

  if (fs.existsSync(assetsDir)) {
    fs.cpSync(assetsDir, destDir, { recursive: true });
    console.log(`✓ Assets copied to ${destDir}`);
  }

  // Copy manifest and service worker to dist
  const manifestSrc = 'public/manifest.json';
  const manifestDest = path.join(DIST_DIR, 'manifest.json');
  if (fs.existsSync(manifestSrc)) {
    fs.copyFileSync(manifestSrc, manifestDest);
    console.log(`✓ Manifest copied`);
  }

  const swSrc = 'public/sw.js';
  const swDest = path.join(DIST_DIR, 'sw.js');
  if (fs.existsSync(swSrc)) {
    fs.copyFileSync(swSrc, swDest);
    console.log(`✓ Service worker copied`);
  }

  // Also copy built bundle files to public/css and public/js for Frappe asset linking
  const cssSrc = path.join(DIST_DIR, 'css/kreativ_ess.bundle.css');
  const cssDest = 'public/css/kreativ_ess.bundle.css';
  if (fs.existsSync(cssSrc)) {
    fs.copyFileSync(cssSrc, cssDest);
    console.log(`✓ CSS copied to ${cssDest}`);
  }

  const cssMapSrc = path.join(DIST_DIR, 'css/kreativ_ess.bundle.css.map');
  const cssMapDest = 'public/css/kreativ_ess.bundle.css.map';
  if (fs.existsSync(cssMapSrc)) {
    fs.copyFileSync(cssMapSrc, cssMapDest);
    console.log(`✓ CSS map copied to ${cssMapDest}`);
  }

  const jsSrc = path.join(DIST_DIR, 'js/kreativ_ess.bundle.js');
  const jsDest = 'public/js/kreativ_ess.bundle.js';
  if (fs.existsSync(jsSrc)) {
    fs.copyFileSync(jsSrc, jsDest);
    console.log(`✓ JS copied to ${jsDest}`);
  }

  const jsMapSrc = path.join(DIST_DIR, 'js/kreativ_ess.bundle.js.map');
  const jsMapDest = 'public/js/kreativ_ess.bundle.js.map';
  if (fs.existsSync(jsMapSrc)) {
    fs.copyFileSync(jsMapSrc, jsMapDest);
    console.log(`✓ JS map copied to ${jsMapDest}`);
  }
}

async function generateVersionFile() {
  const version = {
    version: require('./package.json').version,
    buildTime: new Date().toISOString(),
    gitCommit: (() => {
      try {
        return require('child_process').execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
      } catch {
        return 'unknown';
      }
    })(),
    env: isProd ? 'production' : 'development',
  };

  fs.writeFileSync(path.join(DIST_DIR, 'version.json'), JSON.stringify(version, null, 2));
  console.log(`✓ Version file generated`);
}

async function runBuild() {
  const start = Date.now();
  console.log(`\n🔨 Building ${isProd ? 'production' : 'development'}...`);
  console.log(`   Watch mode: ${isWatch}\n`);

  try {
    await cleanDist();
    await Promise.all([buildCSS(), buildJS()]);
    await copyAssets();
    await generateVersionFile();

    const duration = Date.now() - start;
    console.log(`\n✅ Build complete in ${duration}ms\n`);

    if (isWatch) {
      console.log('👀 Watching for changes...\n');
    }
  } catch (error) {
    console.error('\n❌ Build failed:', error.message);
    if (error.errors) error.errors.forEach(e => console.error(`  ${e.location?.file || ''}:${e.location?.line || ''} - ${e.text}`));
    process.exit(1);
  }
}

async function watch() {
  const chokidar = require('chokidar');
  const watcher = chokidar.watch(['public/css/**/*.css', 'public/js/**/*.js', 'public/images/**/*', 'public/manifest.json'], {
    ignored: ['**/node_modules/**', '**/dist/**', '**/*.map'],
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 50 },
  });

  let rebuildTimer = null;
  const triggerRebuild = () => {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(runBuild, 150);
  };

  watcher.on('all', (event, filePath) => {
    console.log(`📝 ${event}: ${path.relative(process.cwd(), filePath)}`);
    triggerRebuild();
  });

  watcher.on('error', error => console.error('Watcher error:', error));

  process.on('SIGINT', () => {
    watcher.close();
    process.exit(0);
  });
}

// Run
runBuild().then(() => {
  if (isWatch) watch();
});