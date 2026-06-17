#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { program } from 'commander';
import { compressToTargetSize, parseSize, extForFormat, listImages } from './src/compress.js';

program
  .name('image-compress')
  .description('Compress all images from input/ to output/ folder')
  .argument('<maxSize>', 'Maximum file size per image (e.g. 500KB, 2MB, 1048576)')
  .option('-f, --format <format>', 'Output format (jpeg, png, webp, avif, tiff)')
  .option('-w, --width <number>', 'Width in pixels')
  .option('-h, --height <number>', 'Height in pixels')
  .option('-p, --percent <number>', 'Resize by percentage (e.g. 50 = half, 200 = double)')
  .option('-q, --initial-quality <number>', 'Starting quality (default: 100)')
  .option('-m, --min-quality <number>', 'Minimum quality (default: 10)')
  .action(async (maxSize, opts) => {
    const inputDir = path.resolve('input');
    const outputDir = path.resolve('output');

    if (!fs.existsSync(inputDir)) {
      console.error('✗ input/ folder does not exist');
      process.exit(1);
    }

    const images = listImages(inputDir);
    if (images.length === 0) {
      console.error('✗ No images found in input/');
      process.exit(1);
    }

    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    const maxBytes = parseSize(maxSize);
    let success = 0;
    let failed = 0;

    for (const file of images) {
      const inputPath = path.join(inputDir, file);
      const ext = path.extname(file);
      const base = path.basename(file, ext);
      const outFormat = opts.format || null;
      const outputFile = `${base}_compressed${outFormat ? extForFormat(outFormat) : ext}`;
      const outputPath = path.join(outputDir, outputFile);

      try {
        const result = await compressToTargetSize(inputPath, outputPath, maxBytes, {
          format: opts.format,
          initialQuality: opts.initialQuality ? parseInt(opts.initialQuality) : undefined,
          minQuality: opts.minQuality ? parseInt(opts.minQuality) : undefined,
          width: opts.width ? parseInt(opts.width) : undefined,
          height: opts.height ? parseInt(opts.height) : undefined,
          percent: opts.percent ? parseFloat(opts.percent) : undefined,
        });
        console.log(`✓ ${file} -> ${outputFile}`);
        console.log(`  ${result.format} | q:${result.quality} | ${(result.size / 1024).toFixed(1)} KB`);
        if (result.skipped) console.log(`  ℹ Already within target, copied`);
        if (result.warning) console.log(`  ⚠ ${result.warning}`);
        success++;
      } catch (err) {
        console.error(`✗ ${file}: ${err.message}`);
        failed++;
      }
    }

    console.log(`\nDone: ${success} compressed, ${failed} failed`);
  });

program.parse();
