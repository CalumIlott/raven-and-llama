const fs = require('node:fs');
const path = require('node:path');

const packageEntry = require.resolve('canvas-confetti');
const sourcePath = path.resolve(path.dirname(packageEntry), '../dist/confetti.browser.js');
const destinationDirectory = path.resolve(__dirname, '../public/js/vendor');
const destinationPath = path.join(destinationDirectory, 'confetti.js');

fs.mkdirSync(destinationDirectory, { recursive: true });
fs.copyFileSync(sourcePath, destinationPath);
// Self-host the OCR engine and English language data; no recipe image leaves the browser.
const ocrDirectory = path.join(destinationDirectory, 'ocr');
fs.mkdirSync(ocrDirectory, { recursive: true });
const tesseractDirectory = path.dirname(require.resolve('tesseract.js/package.json'));
const coreDirectory = path.dirname(require.resolve('tesseract.js-core/package.json'));
const languageDirectory = path.dirname(require.resolve('@tesseract.js-data/eng/package.json'));
for (const [source, name] of [
  [path.join(tesseractDirectory, 'dist', 'tesseract.min.js'), 'tesseract.min.js'],
  [path.join(tesseractDirectory, 'dist', 'worker.min.js'), 'worker.min.js'],
  [path.join(tesseractDirectory, 'dist', 'tesseract.min.js.LICENSE.txt'), 'tesseract.min.js.LICENSE.txt'],
  [path.join(tesseractDirectory, 'dist', 'worker.min.js.LICENSE.txt'), 'worker.min.js.LICENSE.txt'],
  [path.join(coreDirectory, 'tesseract-core-lstm.wasm.js'), 'tesseract-core-lstm.wasm.js'],
  [path.join(coreDirectory, 'tesseract-core-simd-lstm.wasm.js'), 'tesseract-core-simd-lstm.wasm.js'],
  [path.join(coreDirectory, 'tesseract-core-relaxedsimd-lstm.wasm.js'), 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  [path.join(languageDirectory, '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata.gz'],
  [path.join(tesseractDirectory, 'LICENSE.md'), 'tesseract-LICENSE.md'],
  [path.join(coreDirectory, 'LICENSE'), 'tesseract-core-LICENSE']
]) fs.copyFileSync(source, path.join(ocrDirectory, name));
