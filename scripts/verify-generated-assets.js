const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'raven-generated-assets-'));
const cssOutput = path.join(temporaryDirectory, 'tailwind.css');
const confettiOutput = path.join(temporaryDirectory, 'confetti.js');
const tailwindPackagePath = require.resolve('@tailwindcss/cli/package.json');
const tailwindPackage = require(tailwindPackagePath);
const tailwindCli = path.resolve(path.dirname(tailwindPackagePath), tailwindPackage.bin.tailwindcss);

try {
  const build = spawnSync(process.execPath, [
    tailwindCli,
    '--input', path.join(projectRoot, 'tailwind.input.css'),
    '--output', cssOutput,
    '--minify'
  ], { cwd: projectRoot, encoding: 'utf8' });

  if (build.status !== 0) {
    process.stderr.write(build.stdout || '');
    process.stderr.write(build.stderr || 'Tailwind build failed.\n');
    process.exitCode = build.status || 1;
  } else {
    const packageEntry = require.resolve('canvas-confetti');
    const confettiSource = path.resolve(path.dirname(packageEntry), '../dist/confetti.browser.js');
    fs.copyFileSync(confettiSource, confettiOutput);

    const generatedAssets = [
      [cssOutput, path.join(projectRoot, 'public', 'css', 'tailwind.css')],
      [confettiOutput, path.join(projectRoot, 'public', 'js', 'vendor', 'confetti.js')]
    ];
    const ocrPath = path.join(projectRoot, 'public', 'js', 'vendor', 'ocr');
    const tessPath = path.dirname(require.resolve('tesseract.js/package.json'));
    const corePath = path.dirname(require.resolve('tesseract.js-core/package.json'));
    const langPath = path.dirname(require.resolve('@tesseract.js-data/eng/package.json'));
    generatedAssets.push(
      [path.join(tessPath, 'dist', 'tesseract.min.js'), path.join(ocrPath, 'tesseract.min.js')],
      [path.join(tessPath, 'dist', 'worker.min.js'), path.join(ocrPath, 'worker.min.js')],
      [path.join(tessPath, 'dist', 'tesseract.min.js.LICENSE.txt'), path.join(ocrPath, 'tesseract.min.js.LICENSE.txt')],
      [path.join(tessPath, 'dist', 'worker.min.js.LICENSE.txt'), path.join(ocrPath, 'worker.min.js.LICENSE.txt')],
      [path.join(corePath, 'tesseract-core-lstm.wasm.js'), path.join(ocrPath, 'tesseract-core-lstm.wasm.js')],
      [path.join(corePath, 'tesseract-core-simd-lstm.wasm.js'), path.join(ocrPath, 'tesseract-core-simd-lstm.wasm.js')],
      [path.join(corePath, 'tesseract-core-relaxedsimd-lstm.wasm.js'), path.join(ocrPath, 'tesseract-core-relaxedsimd-lstm.wasm.js')],
      [path.join(langPath, '4.0.0_best_int', 'eng.traineddata.gz'), path.join(ocrPath, 'eng.traineddata.gz')],
      [path.join(tessPath, 'LICENSE.md'), path.join(ocrPath, 'tesseract-LICENSE.md')],
      [path.join(corePath, 'LICENSE'), path.join(ocrPath, 'tesseract-core-LICENSE')]
    );
    for (const [expectedPath, committedPath] of generatedAssets) {
      if (!fs.existsSync(committedPath) || !fs.readFileSync(expectedPath).equals(fs.readFileSync(committedPath))) {
        process.stderr.write(`Generated asset is missing or stale: ${path.relative(projectRoot, committedPath)}\n`);
        process.exitCode = 1;
      }
    }
  }
} finally {
  fs.rmSync(temporaryDirectory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}