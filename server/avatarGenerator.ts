import { GoogleGenAI, Modality } from "@google/genai";
import OpenAI from "openai";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import type { InsertCharacterAvatar, AvatarEmotionType } from "@shared/schema";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || ""
});

// OpenAI DALL-E 3 클라이언트 (Gemini 폴백용)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

// 이미지 생성 제공자 타입
type ImageProvider = "gemini" | "dalle";

// 현재 사용할 제공자 (할당량 초과 시 자동 전환)
let currentProvider: ImageProvider = "gemini";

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
  agentId?: number;
  groupChatId?: number;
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

// DALL-E 3로 캐릭터 4개 감정을 한 이미지에 생성 (비용 최적화: 캐릭터당 1회 호출)
async function generateCharacterEmotionsWithDalle(
  characterName: string,
  style: string
): Promise<Buffer | null> {
  const prompt = `Create a 2x2 grid image showing 4 different emotions of ${characterName}:
- Top-left: HAPPY - smiling warmly, bright eyes, genuine joy
- Top-right: ANGRY - furious expression, furrowed brows, intense gaze  
- Bottom-left: SAD - downcast eyes, sorrowful expression, melancholic
- Bottom-right: NEUTRAL - calm and composed, relaxed features

Style: ${style}
Important: 
- Same character in all 4 panels with consistent appearance (hair, clothing, distinctive features)
- Only facial expression changes between panels
- Clear 2x2 grid layout with visible divisions
- Make ${characterName} instantly recognizable with their well-known features
- Square format (1024x1024), each cell approximately 512x512`;

  try {
    console.log(`[🎨 DALL-E] ${characterName} 4감정 그리드 생성 중...`);
    
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
      response_format: "b64_json"
    });

    if (response.data?.[0]?.b64_json) {
      console.log(`[🎨 DALL-E] ${characterName} 4감정 그리드 생성 완료`);
      return Buffer.from(response.data[0].b64_json, "base64");
    }
    return null;
  } catch (error) {
    console.error(`[🎨 DALL-E] ${characterName} 그리드 생성 실패:`, error);
    return null;
  }
}

// 2x2 그리드 이미지를 4개 감정으로 슬라이싱
async function sliceDalleGridToEmotions(
  imageBuffer: Buffer,
  uploadsDir: string,
  characterId: string
): Promise<Record<AvatarEmotionType, string>> {
  const emotions: Record<AvatarEmotionType, string> = {
    happy: "",
    angry: "",
    sad: "",
    neutral: ""
  };

  const metadata = await sharp(imageBuffer).metadata();
  const width = metadata.width || 1024;
  const height = metadata.height || 1024;
  const cellWidth = Math.floor(width / 2);
  const cellHeight = Math.floor(height / 2);

  // 2x2 그리드 매핑: [row, col] -> emotion
  const gridMap: Array<{ row: number; col: number; emotion: AvatarEmotionType }> = [
    { row: 0, col: 0, emotion: "happy" },   // Top-left
    { row: 0, col: 1, emotion: "angry" },   // Top-right
    { row: 1, col: 0, emotion: "sad" },     // Bottom-left
    { row: 1, col: 1, emotion: "neutral" }  // Bottom-right
  ];

  for (const { row, col, emotion } of gridMap) {
    try {
      const slicedBuffer = await sharp(imageBuffer)
        .extract({
          left: col * cellWidth,
          top: row * cellHeight,
          width: cellWidth,
          height: cellHeight
        })
        .resize(AVATAR_SIZE, AVATAR_SIZE)
        .png()
        .toBuffer();

      const filename = `${characterId}_${emotion}.png`;
      const filePath = path.join(uploadsDir, filename);
      await fs.promises.writeFile(filePath, slicedBuffer);
      
      emotions[emotion] = `/uploads/avatars/${path.basename(uploadsDir)}/${filename}`;
    } catch (err) {
      console.error(`[🎨 DALL-E] ${characterId} ${emotion} 슬라이싱 실패:`, err);
    }
  }

  return emotions;
}

// DALL-E 기반 캐릭터별 4감정 그리드 생성 (비용 최적화: 캐릭터당 1회 API 호출)
async function generateAvatarsWithDalle(
  request: SpriteSheetGenerationRequest
): Promise<SpriteSheetGenerationResult> {
  const { agentId, groupChatId, characters, customPromptStyle } = request;
  const idPrefix = groupChatId ? `gc_${groupChatId}` : `agent_${agentId}`;
  
  const defaultStyle = "Flat vector illustration style, minimalist design, thick clean black outlines, satirical caricature style, 2D game asset, vibrant colors, no shadows, no gradients, white background";
  const style = customPromptStyle || defaultStyle;
  
  const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  console.log(`[🎨 DALL-E 폴백] ${characters.length}명 캐릭터 아바타 생성 시작 (${idPrefix})`);
  console.log(`[🎨 DALL-E 폴백] 비용 최적화: 캐릭터당 1회 API 호출 (2x2 그리드)`);

  const allAvatars: Array<{
    characterId: string;
    characterName: string;
    emotions: Record<AvatarEmotionType, string>;
  }> = [];

  for (const character of characters) {
    // 캐릭터당 1회 호출로 4개 감정을 2x2 그리드로 생성
    const gridBuffer = await generateCharacterEmotionsWithDalle(character.characterName, style);
    
    if (gridBuffer) {
      // 2x2 그리드 슬라이싱
      const emotions = await sliceDalleGridToEmotions(gridBuffer, uploadsDir, character.characterId);
      
      // 스프라이트 시트도 저장
      const spriteFilename = `${character.characterId}_grid.png`;
      const spriteFilePath = path.join(uploadsDir, spriteFilename);
      await fs.promises.writeFile(spriteFilePath, gridBuffer);
      const spriteSheetUrl = `/uploads/avatars/${idPrefix}/${spriteFilename}`;
      
      // 하나라도 성공한 경우에만 DB에 저장
      if (Object.values(emotions).some(url => url !== "")) {
        let existingAvatar;
        if (groupChatId) {
          existingAvatar = await storage.getCharacterAvatarByGroupChat(groupChatId, character.characterId);
        } else if (agentId) {
          existingAvatar = await storage.getCharacterAvatar(agentId, character.characterId);
        }
        
        const avatarData: InsertCharacterAvatar = {
          agentId: agentId || null,
          groupChatId: groupChatId || null,
          characterId: character.characterId,
          characterName: character.characterName,
          spriteSheetUrl: spriteSheetUrl,
          happyImageUrl: emotions.happy || null,
          angryImageUrl: emotions.angry || null,
          sadImageUrl: emotions.sad || null,
          neutralImageUrl: emotions.neutral || null,
          rowIndex: character.rowIndex,
          promptUsed: `DALL-E 3 (2x2 grid): ${style}`,
        };

        if (existingAvatar) {
          await storage.updateCharacterAvatar(existingAvatar.id, avatarData);
        } else {
          await storage.createCharacterAvatar(avatarData);
        }

        allAvatars.push({
          characterId: character.characterId,
          characterName: character.characterName,
          emotions
        });
        
        console.log(`[🎨 DALL-E] ${character.characterName} 4감정 아바타 저장 완료`);
      }
    } else {
      console.warn(`[🎨 DALL-E] ${character.characterName} 그리드 생성 실패 - 스킵`);
    }
  }

  console.log(`[🎨 DALL-E 폴백] 완료 - ${allAvatars.length}/${characters.length}명 캐릭터 아바타 저장됨`);

  return {
    success: allAvatars.length > 0,
    avatars: allAvatars,
    error: allAvatars.length === 0 ? "DALL-E avatar generation failed for all characters" : undefined
  };
}

export async function generateSpriteSheet(
  request: SpriteSheetGenerationRequest
): Promise<SpriteSheetGenerationResult> {
  const { agentId, groupChatId, characters, customPromptStyle } = request;
  
  const effectiveId = groupChatId || agentId || 0;
  const idPrefix = groupChatId ? `gc_${groupChatId}` : `agent_${agentId}`;
  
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

  // Gemini 할당량 초과 시 DALL-E로 폴백
  if (currentProvider === "dalle") {
    console.log(`[🎭 아바타 생성] DALL-E 모드 활성화 (Gemini 할당량 초과)`);
    return generateAvatarsWithDalle(request);
  }

  try {
    console.log(`[🎭 아바타 생성] Gemini Imagen으로 스프라이트 시트 생성 시작 - ${characterNames} (${idPrefix})`);
    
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
    
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    const spriteSheetPath = path.join(uploadsDir, "sprite_sheet.png");
    await fs.promises.writeFile(spriteSheetPath, imageBuffer);
    const spriteSheetUrl = `/uploads/avatars/${idPrefix}/sprite_sheet.png`;
    
    const slicedAvatars = await sliceSpriteSheetFromBuffer(imageBuffer, idPrefix, characters);
    
    if (!slicedAvatars.success) {
      return {
        success: false,
        error: slicedAvatars.error
      };
    }

    for (const avatar of slicedAvatars.avatars!) {
      let existingAvatar;
      if (groupChatId) {
        existingAvatar = await storage.getCharacterAvatarByGroupChat(groupChatId, avatar.characterId);
      } else if (agentId) {
        existingAvatar = await storage.getCharacterAvatar(agentId, avatar.characterId);
      }
      
      const avatarData: InsertCharacterAvatar = {
        agentId: agentId || null,
        groupChatId: groupChatId || null,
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

    console.log(`[🎭 아바타 생성] 완료 - ${characters.length}명 캐릭터의 아바타 저장됨 (${idPrefix})`);

    return {
      success: true,
      spriteSheetUrl: spriteSheetUrl,
      avatars: slicedAvatars.avatars
    };

  } catch (error: any) {
    console.error("[🎭 아바타 생성] 오류:", error);
    
    // 429 할당량 초과 에러 감지 시 DALL-E로 자동 전환
    // Google API 에러는 대문자 "Quota"로 시작하고, status가 문자열일 수 있음
    const errorMessage = (error?.message || "").toLowerCase();
    const errorStatus = error?.status;
    const isQuotaError = 
      errorStatus === 429 || 
      errorStatus === "RESOURCE_EXHAUSTED" ||
      errorMessage.includes("quota") || 
      errorMessage.includes("resource_exhausted") ||
      errorMessage.includes("rate limit") ||
      errorMessage.includes("exceeded");
    
    if (isQuotaError) {
      console.log(`[🎭 아바타 생성] ⚠️ Gemini 할당량 초과 감지 - DALL-E로 폴백 전환`);
      console.log(`[🎭 아바타 생성] 에러 상세: status=${errorStatus}, message="${error?.message?.substring(0, 100)}..."`);
      currentProvider = "dalle";
      return generateAvatarsWithDalle(request);
    }
    
    return {
      success: false,
      error: `Avatar generation failed: ${(error as Error).message}`
    };
  }
}

async function sliceSpriteSheetFromBuffer(
  imageBuffer: Buffer,
  idPrefix: string,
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
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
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
        
        emotions[emotion] = `/uploads/avatars/${idPrefix}/${filename}`;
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
  idPrefix: string,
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
    return sliceSpriteSheetFromBuffer(imageBuffer, idPrefix, characters);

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

export async function getCharacterAvatarsByGroupChat(
  groupChatId: number
): Promise<Array<{
  characterId: string;
  characterName: string;
  avatars: Record<AvatarEmotionType, string | null>;
}>> {
  const avatars = await storage.getCharacterAvatarsByGroupChat(groupChatId);
  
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

function normalizeCharacterId(name: string): string {
  return name.toLowerCase()
    .replace(/[^a-z0-9가-힣]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export async function generateAvatarsForGroupChat(
  groupChatId: number,
  characterNames: string[]
): Promise<SpriteSheetGenerationResult> {
  if (characterNames.length === 0) {
    return { success: false, error: "No characters to generate avatars for" };
  }

  console.log(`[🎭 PARALLEL AVATAR] 그룹채팅 ${groupChatId}에 대해 ${characterNames.length}명 캐릭터 아바타 병렬 생성 시작`);
  console.log(`[🎭 PARALLEL AVATAR] 캐릭터 목록: ${characterNames.join(", ")}`);

  const characters: CharacterConfig[] = characterNames.map((name, index) => ({
    characterId: normalizeCharacterId(name),
    characterName: name,
    rowIndex: index
  }));

  if (characters.length <= 4) {
    return await generateSpriteSheet({
      groupChatId,
      characters
    });
  }

  const results: SpriteSheetGenerationResult[] = [];
  for (let i = 0; i < characters.length; i += 4) {
    const batch = characters.slice(i, i + 4).map((c, idx) => ({
      ...c,
      rowIndex: idx
    }));
    
    const result = await generateSpriteSheet({
      groupChatId,
      characters: batch
    });
    results.push(result);
  }

  const allSuccessful = results.every(r => r.success);
  const allAvatars = results.flatMap(r => r.avatars || []);
  
  return {
    success: allSuccessful,
    avatars: allAvatars,
    error: allSuccessful ? undefined : "Some avatar batches failed"
  };
}

export async function generateSingleCharacterAvatar(
  idOrOptions: number | { agentId?: number; groupChatId?: number },
  characterId: string,
  characterName: string
): Promise<SpriteSheetGenerationResult> {
  const agentId = typeof idOrOptions === 'number' ? idOrOptions : idOrOptions.agentId;
  const groupChatId = typeof idOrOptions === 'object' ? idOrOptions.groupChatId : undefined;
  const idPrefix = groupChatId ? `gc_${groupChatId}` : `agent_${agentId}`;
  
  const prompt = `Create 4 emotion portraits for the character "${characterName}" in a horizontal row layout.

Layout: 4 square images side by side (1024x256 total, each cell 256x256 pixels)
Emotions from left to right: Happy (smiling), Angry (furious), Sad (crying/dejected), Neutral (calm/expressionless)

Character should have consistent features across all emotions - same hair, clothing, distinctive features.
Only the facial expression changes between each portrait.

Style: Flat vector illustration, minimalist design, thick clean black outlines, satirical caricature style, 2D game asset, vibrant colors, no shadows, no gradients, white background per cell.

Important: The character must be instantly recognizable as "${characterName}" with their well-known features.`;

  try {
    console.log(`[🎭 단일 캐릭터] Gemini로 ${characterName} 아바타 생성 시작 (${idPrefix})`);
    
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
    
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const spriteFilename = `${characterId}_sprite.png`;
    const spriteFilePath = path.join(uploadsDir, spriteFilename);
    await fs.promises.writeFile(spriteFilePath, imageBuffer);
    const spriteSheetUrl = `/uploads/avatars/${idPrefix}/${spriteFilename}`;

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
      
      emotions[emotion] = `/uploads/avatars/${idPrefix}/${filename}`;
    }

    let existingAvatar;
    if (groupChatId) {
      existingAvatar = await storage.getCharacterAvatarByGroupChat(groupChatId, characterId);
    } else if (agentId) {
      existingAvatar = await storage.getCharacterAvatar(agentId, characterId);
    }
    
    const avatarData: InsertCharacterAvatar = {
      agentId: agentId || null,
      groupChatId: groupChatId || null,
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

    console.log(`[🎭 단일 캐릭터] ${characterName} 아바타 저장 완료 (${idPrefix})`);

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
