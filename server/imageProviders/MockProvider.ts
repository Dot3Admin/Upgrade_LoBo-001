import { IImageProvider, GenerateImageArgs, GeneratedImage } from './IImageProvider';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

const MOCK_ASSETS_DIR = path.join(process.cwd(), 'server/mock_assets');

const MOCK_ASSET_FILES: Record<string, string[]> = {
  body: ['body_base.png'],
  hair: ['hair_punk.png'],
  eyes: ['eyes_neutral.png', 'eyes_angry.png'],
  mouth: ['mouth_neutral.png', 'mouth_angry.png'],
  accessory: ['accessory_visor.png'],
};

export class MockProvider implements IImageProvider {
  name = 'mock';

  async generate(args: GenerateImageArgs): Promise<GeneratedImage[]> {
    const results: GeneratedImage[] = [];
    
    const partType = this.extractPartType(args.prompt);
    const availableFiles = MOCK_ASSET_FILES[partType] || MOCK_ASSET_FILES.body;
    
    for (let i = 0; i < args.n; i++) {
      const fileIndex = i % availableFiles.length;
      const fileName = availableFiles[fileIndex];
      const filePath = path.join(MOCK_ASSETS_DIR, partType, fileName);
      
      let b64Data: string;
      
      if (fs.existsSync(filePath)) {
        const buffer = fs.readFileSync(filePath);
        b64Data = buffer.toString('base64');
      } else {
        b64Data = this.generatePlaceholderPNG(partType, i);
      }
      
      results.push({
        id: randomUUID(),
        b64: b64Data,
      });
    }
    
    console.log(`[MockProvider] Generated ${results.length} images for partType: ${partType}`);
    return results;
  }

  private extractPartType(prompt: string): string {
    const lowerPrompt = prompt.toLowerCase();
    if (lowerPrompt.includes('eyes') || lowerPrompt.includes('눈')) return 'eyes';
    if (lowerPrompt.includes('mouth') || lowerPrompt.includes('입')) return 'mouth';
    if (lowerPrompt.includes('hair') || lowerPrompt.includes('머리')) return 'hair';
    if (lowerPrompt.includes('accessory') || lowerPrompt.includes('악세서리')) return 'accessory';
    return 'body';
  }

  private generatePlaceholderPNG(partType: string, index: number): string {
    const colors: Record<string, { r: number; g: number; b: number }> = {
      body: { r: 255, g: 200, b: 150 },
      hair: { r: 50, g: 50, b: 50 },
      eyes: { r: 100, g: 200, b: 255 },
      mouth: { r: 255, g: 100, b: 100 },
      accessory: { r: 200, g: 200, b: 50 },
    };
    
    const color = colors[partType] || colors.body;
    const variance = (index * 20) % 50;
    
    const r = Math.min(255, color.r + variance);
    const g = Math.min(255, color.g + variance);
    const b = Math.min(255, color.b + variance);
    
    return this.createMinimalPNG(r, g, b);
  }

  private createMinimalPNG(r: number, g: number, b: number): string {
    const width = 64;
    const height = 64;
    
    const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    
    const ihdr = this.createIHDRChunk(width, height);
    const idat = this.createSimpleIDATChunk(width, height, r, g, b);
    const iend = this.createIENDChunk();
    
    const png = Buffer.concat([signature, ihdr, idat, iend]);
    return png.toString('base64');
  }

  private createIHDRChunk(width: number, height: number): Buffer {
    const data = Buffer.alloc(13);
    data.writeUInt32BE(width, 0);
    data.writeUInt32BE(height, 4);
    data.writeUInt8(8, 8);
    data.writeUInt8(6, 9);
    data.writeUInt8(0, 10);
    data.writeUInt8(0, 11);
    data.writeUInt8(0, 12);
    
    return this.wrapChunk('IHDR', data);
  }

  private createSimpleIDATChunk(width: number, height: number, r: number, g: number, b: number): Buffer {
    const zlib = require('zlib');
    
    const rawData: number[] = [];
    for (let y = 0; y < height; y++) {
      rawData.push(0);
      for (let x = 0; x < width; x++) {
        const centerX = width / 2;
        const centerY = height / 2;
        const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
        const maxDist = Math.min(width, height) / 3;
        
        if (dist < maxDist) {
          rawData.push(r, g, b, 255);
        } else {
          rawData.push(0, 0, 0, 0);
        }
      }
    }
    
    const compressed = zlib.deflateSync(Buffer.from(rawData));
    return this.wrapChunk('IDAT', compressed);
  }

  private createIENDChunk(): Buffer {
    return this.wrapChunk('IEND', Buffer.alloc(0));
  }

  private wrapChunk(type: string, data: Buffer): Buffer {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length, 0);
    
    const typeBuffer = Buffer.from(type, 'ascii');
    const crc = this.crc32(Buffer.concat([typeBuffer, data]));
    const crcBuffer = Buffer.alloc(4);
    crcBuffer.writeUInt32BE(crc >>> 0, 0);
    
    return Buffer.concat([length, typeBuffer, data, crcBuffer]);
  }

  private crc32(data: Buffer): number {
    let crc = 0xFFFFFFFF;
    const table = this.getCRCTable();
    
    for (let i = 0; i < data.length; i++) {
      crc = (crc >>> 8) ^ table[(crc ^ data[i]) & 0xFF];
    }
    
    return crc ^ 0xFFFFFFFF;
  }

  private crcTable: number[] | null = null;
  
  private getCRCTable(): number[] {
    if (this.crcTable) return this.crcTable;
    
    this.crcTable = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      this.crcTable[n] = c;
    }
    return this.crcTable;
  }
}
