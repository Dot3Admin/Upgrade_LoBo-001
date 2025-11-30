import { GoogleGenAI, Modality } from "@google/genai";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import type { InsertCharacterAvatar, AvatarEmotionType } from "@shared/schema";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || ""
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
    console.log(`[🎭 아바타 생성] Gemini Imagen으로 스프라이트 시트 생성 시작 - ${characterNames}`);
    
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash-exp-image-generation",
      contents: prompt,
      config: {
        responseModalities: [Modality.TEXT, Modality.IMAGE],
      },
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find((part: any) => part.inlineData);
    
    if (!imagePart?.inlineData?.data) {
      console.error("[🎭 아바타 생성] 이미지 데이터 없음:", JSON.stringify(response, null, 2));
      return {
        success: false,
        error: "No image data in Gemini response"
      };
    }

    console.log(`[🎭 아바타 생성] Gemini 이미지 생성 완료, 슬라이싱 시작...`);

    const imageBuffer = Buffer.from(imagePart.inlineData.data, "base64");
    
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", String(agentId));
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    const spriteSheetPath = path.join(uploadsDir, "sprite_sheet.png");
    await fs.promises.writeFile(spriteSheetPath, imageBuffer);
    const spriteSheetUrl = `/uploads/avatars/${agentId}/sprite_sheet.png`;
    
    const slicedAvatars = await sliceSpriteSheetFromBuffer(imageBuffer, agentId, characters);
    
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
        spriteSheetUrl: spriteSheetUrl,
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
      spriteSheetUrl: spriteSheetUrl,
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

async function sliceSpriteSheetFromBuffer(
  imageBuffer: Buffer,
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
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", String(agentId));
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    const metadata = await sharp(imageBuffer).metadata();
    const actualWidth = metadata.width || SPRITE_SIZE;
    const actualHeight = metadata.height || SPRITE_SIZE;
    
    const cellWidth = Math.floor(actualWidth / GRID_SIZE);
    const cellHeight = Math.floor(actualHeight / GRID_SIZE);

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
        const left = colIndex * cellWidth;
        const top = rowIndex * cellHeight;

        const slicedBuffer = await sharp(imageBuffer)
          .extract({
            left,
            top,
            width: cellWidth,
            height: cellHeight
          })
          .resize(AVATAR_SIZE, AVATAR_SIZE)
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
    return sliceSpriteSheetFromBuffer(imageBuffer, agentId, characters);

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

export async function generateSingleCharacterAvatar(
  agentId: number,
  characterId: string,
  characterName: string
): Promise<SpriteSheetGenerationResult> {
  const prompt = `Create 4 emotion portraits for the character "${characterName}" in a horizontal row layout.

Layout: 4 square images side by side (1024x256 total, each cell 256x256 pixels)
Emotions from left to right: Happy (smiling), Angry (furious), Sad (crying/dejected), Neutral (calm/expressionless)

Character should have consistent features across all emotions - same hair, clothing, distinctive features.
Only the facial expression changes between each portrait.

Style: Flat vector illustration, minimalist design, thick clean black outlines, satirical caricature style, 2D game asset, vibrant colors, no shadows, no gradients, white background per cell.

Important: The character must be instantly recognizable as "${characterName}" with their well-known features.`;

  try {
    console.log(`[🎭 단일 캐릭터] Gemini로 ${characterName} 아바타 생성 시작`);
    
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash-exp-image-generation",
      contents: prompt,
      config: {
        responseModalities: [Modality.TEXT, Modality.IMAGE],
      },
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find((part: any) => part.inlineData);
    
    if (!imagePart?.inlineData?.data) {
      return {
        success: false,
        error: "No image data in Gemini response for single character"
      };
    }

    const imageBuffer = Buffer.from(imagePart.inlineData.data, "base64");
    
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", String(agentId));
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const spriteFilename = `${characterId}_sprite.png`;
    const spriteFilePath = path.join(uploadsDir, spriteFilename);
    await fs.promises.writeFile(spriteFilePath, imageBuffer);
    const spriteSheetUrl = `/uploads/avatars/${agentId}/${spriteFilename}`;

    const metadata = await sharp(imageBuffer).metadata();
    const actualWidth = metadata.width || 1024;
    const actualHeight = metadata.height || 256;
    
    const cellWidth = Math.floor(actualWidth / 4);
    const cellHeight = actualHeight;

    const emotions: Record<AvatarEmotionType, string> = {
      happy: "",
      angry: "",
      sad: "",
      neutral: ""
    };

    for (let colIndex = 0; colIndex < EMOTION_ORDER.length; colIndex++) {
      const emotion = EMOTION_ORDER[colIndex];
      const left = colIndex * cellWidth;

      const slicedBuffer = await sharp(imageBuffer)
        .extract({
          left,
          top: 0,
          width: cellWidth,
          height: cellHeight
        })
        .resize(AVATAR_SIZE, AVATAR_SIZE)
        .png()
        .toBuffer();

      const filename = `${characterId}_${emotion}.png`;
      const filePath = path.join(uploadsDir, filename);
      
      await fs.promises.writeFile(filePath, slicedBuffer);
      
      emotions[emotion] = `/uploads/avatars/${agentId}/${filename}`;
    }

    const existingAvatar = await storage.getCharacterAvatar(agentId, characterId);
    
    const avatarData: InsertCharacterAvatar = {
      agentId,
      characterId,
      characterName,
      spriteSheetUrl: spriteSheetUrl,
      happyImageUrl: emotions.happy,
      angryImageUrl: emotions.angry,
      sadImageUrl: emotions.sad,
      neutralImageUrl: emotions.neutral,
      rowIndex: 0,
      promptUsed: prompt,
    };

    if (existingAvatar) {
      await storage.updateCharacterAvatar(existingAvatar.id, avatarData);
    } else {
      await storage.createCharacterAvatar(avatarData);
    }

    console.log(`[🎭 단일 캐릭터] ${characterName} 아바타 저장 완료`);

    return {
      success: true,
      avatars: [{
        characterId,
        characterName,
        emotions
      }]
    };

  } catch (error) {
    console.error("[🎭 단일 캐릭터] 오류:", error);
    return {
      success: false,
      error: `Single character avatar generation failed: ${(error as Error).message}`
    };
  }
}
