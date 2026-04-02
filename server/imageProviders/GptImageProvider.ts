import { IImageProvider, GenerateImageArgs, GeneratedImage, ProviderUnavailableError } from './IImageProvider';
import { randomUUID } from 'crypto';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export class GptImageProvider implements IImageProvider {
  name = 'gptimage';

  async generate(args: GenerateImageArgs): Promise<GeneratedImage[]> {
    if (!process.env.OPENAI_API_KEY) {
      throw new ProviderUnavailableError('gptimage', 'OPENAI_API_KEY not configured');
    }

    const results: GeneratedImage[] = [];
    
    for (let i = 0; i < args.n; i++) {
      try {
        const response = await openai.images.generate({
          model: 'gpt-image-1',
          prompt: args.prompt,
          n: 1,
          size: args.size,
          quality: args.quality || 'low',
          background: 'transparent',
        } as any);

        if (response.data && response.data[0]?.b64_json) {
          results.push({
            id: randomUUID(),
            b64: response.data[0].b64_json,
          });
        } else if (response.data && response.data[0]?.url) {
          results.push({
            id: randomUUID(),
            url: response.data[0].url,
          });
        }
      } catch (error: any) {
        console.error(`[GptImageProvider] Error generating image ${i + 1}:`, error.message);
        
        if (error.message?.includes('verified') || error.message?.includes('organization')) {
          throw new ProviderUnavailableError('gptimage', 'Organization verification required. Switch to Mock provider.');
        }
        
        throw new ProviderUnavailableError('gptimage', error.message);
      }
    }

    console.log(`[GptImageProvider] Generated ${results.length} images`);
    return results;
  }
}
