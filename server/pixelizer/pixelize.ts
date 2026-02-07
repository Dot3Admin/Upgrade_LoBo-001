let _sharpModule: typeof import("sharp") | null = null;
const getSharp = async () => {
  if (!_sharpModule) {
    try { _sharpModule = await import("sharp"); } catch { _sharpModule = null; }
  }
  return _sharpModule?.default ?? null;
};

export interface PixelizeOptions {
  targetSize?: number;
  whiteThreshold?: number;
  centerContent?: boolean;
}

const DEFAULT_OPTIONS: Required<PixelizeOptions> = {
  targetSize: 64,
  whiteThreshold: 245,
  centerContent: true,
};

export async function pixelize(
  inputBuffer: Buffer,
  options: PixelizeOptions = {}
): Promise<Buffer> {
  const sharp = await getSharp();
  if (!sharp) throw new Error("sharp not available");
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  let image = sharp(inputBuffer);
  const metadata = await image.metadata();
  
  if (!metadata.width || !metadata.height) {
    throw new Error('Invalid image: cannot read dimensions');
  }

  image = await removeNearWhiteBackground(image, opts.whiteThreshold);
  
  if (opts.centerContent) {
    image = await centerAndCrop(image, opts.targetSize);
  } else {
    const sharpMod = await getSharp();
    image = image.resize(opts.targetSize, opts.targetSize, {
      kernel: sharpMod!.kernel.nearest,
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
  }
  
  const result = await image.png().toBuffer();
  
  console.log(`[Pixelizer] Processed image: ${metadata.width}x${metadata.height} → ${opts.targetSize}x${opts.targetSize}`);
  
  return result;
}

async function removeNearWhiteBackground(
  image: any,
  threshold: number
): Promise<any> {
  const sharp = await getSharp();
  if (!sharp) throw new Error("sharp not available");
  const { data, info } = await image
    .raw()
    .ensureAlpha()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8Array(data);
  const channels = info.channels;
  
  for (let i = 0; i < pixels.length; i += channels) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    
    if (r > threshold && g > threshold && b > threshold) {
      pixels[i + 3] = 0;
    }
  }

  return sharp(Buffer.from(pixels), {
    raw: {
      width: info.width,
      height: info.height,
      channels: channels as 4,
    },
  });
}

async function centerAndCrop(
  image: any,
  targetSize: number
): Promise<any> {
  const sharp = await getSharp();
  if (!sharp) throw new Error("sharp not available");
  const { data, info } = await image
    .raw()
    .ensureAlpha()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8Array(data);
  const channels = info.channels;
  const width = info.width;
  const height = info.height;

  let minX = width, maxX = 0, minY = height, maxY = 0;
  let hasContent = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const alpha = pixels[idx + 3];
      
      if (alpha > 10) {
        hasContent = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!hasContent) {
    return sharp(Buffer.from(pixels), {
      raw: { width, height, channels: channels as 4 },
    }).resize(targetSize, targetSize, {
      kernel: sharp.kernel.nearest,
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
  }

  const contentWidth = maxX - minX + 1;
  const contentHeight = maxY - minY + 1;
  const contentSize = Math.max(contentWidth, contentHeight);
  
  const padding = Math.ceil(contentSize * 0.1);
  const canvasSize = contentSize + padding * 2;

  const centeredImage = sharp(Buffer.from(pixels), {
    raw: { width, height, channels: channels as 4 },
  })
    .extract({
      left: Math.max(0, minX - padding),
      top: Math.max(0, minY - padding),
      width: Math.min(canvasSize, width - Math.max(0, minX - padding)),
      height: Math.min(canvasSize, height - Math.max(0, minY - padding)),
    })
    .resize(targetSize, targetSize, {
      kernel: sharp.kernel.nearest,
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });

  return centeredImage;
}

export async function savePixelizedAsset(
  inputBuffer: Buffer,
  outputPath: string,
  options: PixelizeOptions = {}
): Promise<string> {
  const sharp = await getSharp();
  if (!sharp) throw new Error("sharp not available");
  const pixelized = await pixelize(inputBuffer, options);
  
  await sharp(pixelized).toFile(outputPath);
  
  console.log(`[Pixelizer] Saved to: ${outputPath}`);
  return outputPath;
}
