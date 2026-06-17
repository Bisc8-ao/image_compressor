import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export function parseSize(sizeStr) {
  const match = sizeStr.match(/^(\d+(?:\.\d+)?)\s*(KB|MB|bytes?)?$/i);
  if (!match) throw new Error('Invalid size format. Use e.g. 500KB, 2MB, 1048576');
  let bytes = parseFloat(match[1]);
  const unit = (match[2] || 'KB').toLowerCase();
  if (unit === 'kb') bytes *= 1024;
  else if (unit === 'mb') bytes *= 1024 * 1024;
  return Math.round(bytes);
}

export function getOutputFormat(inputPath, targetFormat) {
  if (targetFormat) return targetFormat.toLowerCase();
  const ext = path.extname(inputPath).toLowerCase();
  const map = {
    '.jpg': 'jpeg', '.jpeg': 'jpeg',
    '.png': 'png', '.webp': 'webp',
    '.avif': 'avif', '.tiff': 'tiff', '.tif': 'tiff',
    '.gif': 'gif',
  };
  return map[ext] || 'jpeg';
}

export function extForFormat(format) {
  const map = { jpeg: '.jpg', png: '.png', webp: '.webp', avif: '.avif', tiff: '.tiff', gif: '.gif' };
  return map[format] || '.jpg';
}

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tiff', '.tif', '.gif']);

export function listImages(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase()));
}

async function resolveDimensions(inputPath, opts) {
  if (!opts.percent && !opts.width && !opts.height) return null;
  if (opts.percent) {
    const meta = await sharp(inputPath).metadata();
    const factor = opts.percent / 100;
    return {
      width: Math.round((meta.width || 0) * factor),
      height: Math.round((meta.height || 0) * factor),
    };
  }
  return { width: opts.width, height: opts.height };
}

function compressToBuffer(pipeline, format, quality, opts) {
  const fmtOpts = { quality };
  switch (format) {
    case 'jpeg': return pipeline.jpeg({ ...fmtOpts, mozjpeg: true }).toBuffer();
    case 'png': return pipeline.png({ ...fmtOpts, compressionLevel: 9, palette: true }).toBuffer();
    case 'webp': return pipeline.webp(fmtOpts).toBuffer();
    case 'avif': return pipeline.avif(fmtOpts).toBuffer();
    case 'tiff': return pipeline.tiff(fmtOpts).toBuffer();
    case 'gif': return pipeline.gif().toBuffer();
    default: return pipeline.jpeg({ ...fmtOpts, mozjpeg: true }).toBuffer();
  }
}

export async function compressToTargetSize(inputPath, outputPath, maxSizeBytes, opts = {}) {
  const stats = fs.statSync(inputPath);
  if (stats.size <= maxSizeBytes && !opts.format && !opts.width && !opts.height && !opts.percent) {
    fs.copyFileSync(inputPath, outputPath);
    return { success: true, quality: 100, size: stats.size, format: getOutputFormat(inputPath, null), skipped: true };
  }

  const format = getOutputFormat(inputPath, opts.format);
  const dims = await resolveDimensions(inputPath, opts);

  function buildPipeline(quality) {
    let pipeline = sharp(inputPath);
    if (dims) {
      pipeline = pipeline.resize(dims.width, dims.height, {
        fit: 'inside',
        withoutEnlargement: !opts.allowEnlarge,
      });
    }
    return compressToBuffer(pipeline, format, quality, opts);
  }

  let low = opts.minQuality || (format === 'png' ? 1 : 10);
  let high = opts.initialQuality || 100;
  let bestQuality = low;
  let bestBuffer = null;

  for (let i = 0; i < 15; i++) {
    if (low > high) break;
    const mid = Math.round((low + high) / 2);
    const buffer = await buildPipeline(mid);
    if (buffer.length <= maxSizeBytes) {
      bestQuality = mid;
      bestBuffer = buffer;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (bestBuffer) {
    fs.writeFileSync(outputPath, bestBuffer);
    return { success: true, quality: bestQuality, size: bestBuffer.length, format };
  }

  const fallback = await buildPipeline(low);
  fs.writeFileSync(outputPath, fallback);
  return {
    success: true,
    quality: low,
    size: fallback.length,
    format,
    warning: `Could not reach target size (best: ${(fallback.length / 1024).toFixed(1)} KB). Min quality ${low} used.`,
  };
}
