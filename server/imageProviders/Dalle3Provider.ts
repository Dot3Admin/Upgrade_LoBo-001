import { IImageProvider, GenerateImageArgs, GeneratedImage, ProviderUnavailableError } from './IImageProvider';
import { randomUUID } from 'crypto';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export class Dalle3Provider implements IImageProvider {
  name = 'dalle3';

  async generate(args: GenerateImageArgs): Promise<GeneratedImage[]> {
    if (!process.env.OPENAI_API_KEY) {
      throw new ProviderUnavailableError('dalle3', 'OPENAI_API_KEY not configured');
    }

    const results: GeneratedImage[] = [];
    
    for (let i = 0; i < args.n; i++) {
      try {
        const response = await openai.images.generate({
          model: 'dall-e-3',
          prompt: args.prompt,
          n: 1,
          size: args.size,
          quality: args.quality === 'high' ? 'hd' : 'standard',
          response_format: 'b64_json',
        });

        if (response.data && response.data[0]?.b64_json) {
          results.push({
            id: randomUUID(),
            b64: response.data[0].b64_json,
          });
        }
      } catch (error: any) {
        console.error(`[Dalle3Provider] Error generating image ${i + 1}:`, error.message);
        throw new ProviderUnavailableError('dalle3', error.message);
      }
    }

    console.log(`[Dalle3Provider] Generated ${results.length} images`);
    return results;
  }
}
