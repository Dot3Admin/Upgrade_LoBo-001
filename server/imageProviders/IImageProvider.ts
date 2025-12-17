export interface GenerateImageArgs {
  prompt: string;
  n: number;
  size: "1024x1024";
  quality?: "low" | "standard" | "high";
  background?: "white";
}

export interface GeneratedImage {
  id: string;
  b64?: string;
  url?: string;
}

export interface IImageProvider {
  name: string;
  generate(args: GenerateImageArgs): Promise<GeneratedImage[]>;
}

export class ProviderUnavailableError extends Error {
  constructor(provider: string, message: string) {
    super(`Provider "${provider}" unavailable: ${message}`);
    this.name = 'ProviderUnavailableError';
  }
}
