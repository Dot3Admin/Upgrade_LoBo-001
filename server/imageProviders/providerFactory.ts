import { IImageProvider } from './IImageProvider';
import { MockProvider } from './MockProvider';
import { Dalle3Provider } from './Dalle3Provider';
import { GptImageProvider } from './GptImageProvider';

export type ProviderType = 'mock' | 'dalle3' | 'gptimage';

const providers: Record<ProviderType, () => IImageProvider> = {
  mock: () => new MockProvider(),
  dalle3: () => new Dalle3Provider(),
  gptimage: () => new GptImageProvider(),
};

export function getImageProvider(overrideProvider?: ProviderType): IImageProvider {
  const envProvider = (process.env.IMAGE_PROVIDER || 'mock') as ProviderType;
  const selectedProvider = overrideProvider || envProvider;
  
  const factory = providers[selectedProvider];
  
  if (!factory) {
    console.warn(`[ProviderFactory] Unknown provider "${selectedProvider}", falling back to mock`);
    return new MockProvider();
  }
  
  console.log(`[ProviderFactory] Using provider: ${selectedProvider}`);
  return factory();
}

export function getAvailableProviders(): ProviderType[] {
  return Object.keys(providers) as ProviderType[];
}

export function getCurrentProviderName(): string {
  return (process.env.IMAGE_PROVIDER || 'mock');
}
