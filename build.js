import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create dist directory
try {
  mkdirSync(join(__dirname, 'dist'), { recursive: true });
} catch (err) {
  // Directory already exists
}

// Read source file
const source = readFileSync(join(__dirname, 'src', 'index.js'), 'utf-8');

// Write ESM version
writeFileSync(join(__dirname, 'dist', 'index.esm.js'), source);

// Write CommonJS version (simple conversion)
const cjsSource = source
  .replace(/export class/g, 'class')
  .replace(/export function/g, 'function')
  + '\n\nmodule.exports = { EmailCollector, createEmailCollector };';

writeFileSync(join(__dirname, 'dist', 'index.js'), cjsSource);

console.log('✓ Build complete!');
