import OpenAI from "openai";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import type { InsertCharacterAvatar, AvatarEmotionType } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const EMOTION_ORDER: AvatarEmotionType[] = ["happy", "angry", "sad", "neutral"];
const GRID_SIZE = 4;
const SPRITE_SIZE = 1024;
const AVATAR_SIZE = 256;

export interface CharacterConfig {
  characterId: string;
  characterName: string;
  rowIndex: number;
}

export interface SpriteSheetGenerationRequest {
  agentId: number;
  characters: CharacterConfig[];
  customPromptStyle?: string;
}

export interface SpriteSheetGenerationResult {
  success: boolean;
  spriteSheetUrl?: string;
  avatars?: Array<{
    characterId: string;
    characterName: string;
    emotions: Record<AvatarEmotionType, string>;
  }>;
  error?: string;
}

export async function generateSpriteSheet(
  request: SpriteSheetGenerationRequest
): Promise<SpriteSheetGenerationResult> {
  const { agentId, characters, customPromptStyle } = request;
  
  if (characters.length === 0 || characters.length > 4) {
    return {
      success: false,
      error: "Characters must be between 1 and 4"
    };
  }

  const characterNames = characters.map(c => c.characterName).join(", ");
  const defaultStyle = "Flat vector illustration style, minimalist design, thick clean black outlines, satirical caricature style, 2D game asset, no shadows, no gradients, isolated on white background";
  
  const prompt = `Create a 4x4 grid sprite sheet (1024x1024 pixels total, each cell 256x256 pixels).

Layout:
- 4 rows (one for each character): ${characterNames}
- 4 columns (emotions in order): Happy, Angry, Sad, Neutral

Each character should have consistent features across all 4 emotions, only the facial expression changes.
Keep a clear grid layout with visible divisions between cells.

Style: ${customPromptStyle || defaultStyle}

Important: Make sure each character is clearly distinguishable and the emotions are clearly visible in their facial expressions.`;

  try {
    console.log(`[🎭 아바타 생성] 스프라이트 시트 생성 시작 - ${characterNames}`);
    
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    const imageUrl = response.data?.[0]?.url;
    
    if (!imageUrl) {
      return {
        success: false,
        error: "Failed to generate image from DALL-E 3"
      };
    }

    console.log(`[🎭 아바타 생성] DALL-E 3 이미지 생성 완료, 슬라이싱 시작...`);

    const slicedAvatars = await sliceSpriteSheet(imageUrl, agentId, characters);
    
    if (!slicedAvatars.success) {
      return {
        success: false,
        error: slicedAvatars.error
      };
    }

    for (const avatar of slicedAvatars.avatars!) {
      const existingAvatar = await storage.getCharacterAvatar(agentId, avatar.characterId);
      
      const avatarData: InsertCharacterAvatar = {
        agentId,
        characterId: avatar.characterId,
        characterName: avatar.characterName,
        spriteSheetUrl: imageUrl,
        happyImageUrl: avatar.emotions.happy,
        angryImageUrl: avatar.emotions.angry,
        sadImageUrl: avatar.emotions.sad,
        neutralImageUrl: avatar.emotions.neutral,
        rowIndex: avatar.rowIndex,
        promptUsed: prompt,
      };

      if (existingAvatar) {
        await storage.updateCharacterAvatar(existingAvatar.id, avatarData);
      } else {
        await storage.createCharacterAvatar(avatarData);
      }
    }

    console.log(`[🎭 아바타 생성] 완료 - ${characters.length}명 캐릭터의 아바타 저장됨`);

    return {
      success: true,
      spriteSheetUrl: imageUrl,
      avatars: slicedAvatars.avatars
    };

  } catch (error) {
    console.error("[🎭 아바타 생성] 오류:", error);
    return {
      success: false,
      error: `Avatar generation failed: ${(error as Error).message}`
    };
  }
}

async function sliceSpriteSheet(
  imageUrl: string,
  agentId: number,
  characters: CharacterConfig[]
): Promise<{
  success: boolean;
  avatars?: Array<{
    characterId: string;
    characterName: string;
    rowIndex: number;
    emotions: Record<AvatarEmotionType, string>;
  }>;
  error?: string;
}> {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      return { success: false, error: "Failed to download image from URL" };
    }
    
    const imageBuffer = Buffer.from(await response.arrayBuffer());
    
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", String(agentId));
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const avatars: Array<{
      characterId: string;
      characterName: string;
      rowIndex: number;
      emotions: Record<AvatarEmotionType, string>;
    }> = [];

    for (const character of characters) {
      const { characterId, characterName, rowIndex } = character;
      const emotions: Record<AvatarEmotionType, string> = {
        happy: "",
        angry: "",
        sad: "",
        neutral: ""
      };

      for (let colIndex = 0; colIndex < EMOTION_ORDER.length; colIndex++) {
        const emotion = EMOTION_ORDER[colIndex];
        const left = colIndex * AVATAR_SIZE;
        const top = rowIndex * AVATAR_SIZE;

        const slicedBuffer = await sharp(imageBuffer)
          .extract({
            left,
            top,
            width: AVATAR_SIZE,
            height: AVATAR_SIZE
          })
          .png()
          .toBuffer();

        const filename = `${characterId}_${emotion}.png`;
        const filePath = path.join(uploadsDir, filename);
        
        await fs.promises.writeFile(filePath, slicedBuffer);
        
        emotions[emotion] = `/uploads/avatars/${agentId}/${filename}`;
      }

      avatars.push({
        characterId,
        characterName,
        rowIndex,
        emotions
      });

      console.log(`[🎭 슬라이싱] ${characterName} (${characterId}) - 4개 감정 이미지 저장 완료`);
    }

    return { success: true, avatars };

  } catch (error) {
    console.error("[🎭 슬라이싱] 오류:", error);
    return {
      success: false,
      error: `Image slicing failed: ${(error as Error).message}`
    };
  }
}

export async function getCharacterAvatarUrl(
  agentId: number,
  characterId: string,
  emotion: AvatarEmotionType
): Promise<string | null> {
  const avatar = await storage.getCharacterAvatar(agentId, characterId);
  
  if (!avatar) {
    return null;
  }

  switch (emotion) {
    case "happy":
      return avatar.happyImageUrl;
    case "angry":
      return avatar.angryImageUrl;
    case "sad":
      return avatar.sadImageUrl;
    case "neutral":
    default:
      return avatar.neutralImageUrl;
  }
}

export async function getCharacterAvatarsByAgent(
  agentId: number
): Promise<Array<{
  characterId: string;
  characterName: string;
  avatars: Record<AvatarEmotionType, string | null>;
}>> {
  const avatars = await storage.getCharacterAvatars(agentId);
  
  return avatars.map(avatar => ({
    characterId: avatar.characterId,
    characterName: avatar.characterName,
    avatars: {
      happy: avatar.happyImageUrl,
      angry: avatar.angryImageUrl,
      sad: avatar.sadImageUrl,
      neutral: avatar.neutralImageUrl
    }
  }));
}
