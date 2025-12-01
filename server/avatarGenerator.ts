import { GoogleAuth } from "google-auth-library";
import OpenAI from "openai";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import type { InsertCharacterAvatar, AvatarEmotionType } from "@shared/schema";

// Vertex AI Imagen 3 클라이언트 설정
const GCP_PROJECT_ID = process.env.GCP_PROJECT_ID || "";
const GCP_LOCATION = process.env.GCP_LOCATION || "us-central1";
const IMAGEN_MODEL = "imagen-3.0-generate-001";

// 서비스 계정 인증을 위한 GoogleAuth 클라이언트
let googleAuthClient: GoogleAuth | null = null;

function initGoogleAuth(): GoogleAuth {
  if (googleAuthClient) return googleAuthClient;
  
  const serviceAccountKey = process.env.GCP_SERVICE_ACCOUNT_KEY;
  if (!serviceAccountKey) {
    throw new Error("GCP_SERVICE_ACCOUNT_KEY environment variable is not set");
  }
  
  try {
    const credentials = JSON.parse(serviceAccountKey);
    googleAuthClient = new GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });
    console.log("[🎨 Imagen 3] Google Auth 클라이언트 초기화 완료");
    return googleAuthClient;
  } catch (error) {
    throw new Error(`Failed to parse GCP_SERVICE_ACCOUNT_KEY: ${(error as Error).message}`);
  }
}

// OpenAI DALL-E 3 클라이언트 (Imagen 3 폴백용)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

// 이미지 생성 제공자 타입
type ImageProvider = "imagen" | "dalle";

// 현재 사용할 제공자 (할당량 초과 시 자동 전환)
let currentProvider: ImageProvider = "imagen";

const EMOTION_ORDER: AvatarEmotionType[] = ["happy", "angry", "sad", "neutral"];
const GRID_SIZE = 4;
const SPRITE_SIZE = 1024;
const AVATAR_SIZE = 128;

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

// Vertex AI Imagen 3 API 호출 함수
async function generateImageWithImagen3(prompt: string): Promise<Buffer | null> {
  try {
    const auth = initGoogleAuth();
    const client = await auth.getClient();
    
    // getRequestHeaders()를 사용하여 올바른 Authorization 헤더 얻기
    const headers = await client.getRequestHeaders();
    
    const endpoint = `https://${GCP_LOCATION}-aiplatform.googleapis.com/v1/projects/${GCP_PROJECT_ID}/locations/${GCP_LOCATION}/publishers/google/models/${IMAGEN_MODEL}:predict`;
    
    console.log(`[🎨 Imagen 3] API 호출 시작: ${GCP_LOCATION}/${IMAGEN_MODEL}`);
    
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: "1:1",
        },
      }),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[🎨 Imagen 3] API 오류 (${response.status}):`, errorText);
      
      // 할당량 초과 시 DALL-E로 폴백
      if (response.status === 429 || errorText.includes("RESOURCE_EXHAUSTED")) {
        console.log("[🎨 Imagen 3] 할당량 초과 - DALL-E로 폴백");
        currentProvider = "dalle";
      }
      return null;
    }
    
    const data = await response.json();
    
    // Imagen 3 응답에서 base64 이미지 추출
    const predictions = data.predictions;
    if (!predictions || predictions.length === 0) {
      console.error("[🎨 Imagen 3] 응답에 이미지 없음");
      return null;
    }
    
    const base64Image = predictions[0].bytesBase64Encoded;
    if (!base64Image) {
      console.error("[🎨 Imagen 3] base64 이미지 데이터 없음");
      return null;
    }
    
    console.log("[🎨 Imagen 3] 이미지 생성 완료");
    return Buffer.from(base64Image, "base64");
    
  } catch (error) {
    console.error("[🎨 Imagen 3] 오류:", error);
    return null;
  }
}

// 감정별 표정 설명
const EMOTION_DESCRIPTIONS: Record<AvatarEmotionType, string> = {
  happy: "smiling warmly with bright eyes, genuine joy and happiness, friendly expression",
  angry: "furious expression with furrowed brows, intense gaze, stern and serious",
  sad: "downcast eyes with sorrowful expression, melancholic and thoughtful",
  neutral: "calm and composed, relaxed features, professional and confident"
};

// Imagen 3로 단일 감정 이미지 생성
async function generateSingleEmotionWithImagen3(
  characterName: string,
  emotion: AvatarEmotionType,
  style: string
): Promise<Buffer | null> {
  const emotionDesc = EMOTION_DESCRIPTIONS[emotion];
  
  const prompt = `Portrait of ${characterName}, ${emotionDesc}.

Style: ${style}

Requirements:
- Single person portrait, head and shoulders only
- Clear facial expression showing ${emotion} emotion
- High quality, detailed face
- Centered composition on solid white background
- Make the person instantly recognizable with their distinctive features`;

  console.log(`[🎨 Imagen 3] ${characterName} (${emotion}) 생성 중...`);
  const result = await generateImageWithImagen3(prompt);
  
  if (result) {
    console.log(`[🎨 Imagen 3] ${characterName} (${emotion}) 생성 완료`);
  }
  
  return result;
}

// DALL-E로 단일 감정 이미지 생성
async function generateSingleEmotionWithDalle(
  characterName: string,
  emotion: AvatarEmotionType,
  style: string
): Promise<Buffer | null> {
  const emotionDesc = EMOTION_DESCRIPTIONS[emotion];
  
  const prompt = `Portrait of ${characterName}, ${emotionDesc}.

Style: ${style}

Requirements:
- Single person portrait, head and shoulders only
- Clear facial expression showing ${emotion} emotion
- High quality, detailed face
- Centered composition on solid white background
- Make the person instantly recognizable with their distinctive features`;

  try {
    console.log(`[🎨 DALL-E] ${characterName} (${emotion}) 생성 중...`);
    
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
      response_format: "b64_json"
    });

    if (response.data?.[0]?.b64_json) {
      console.log(`[🎨 DALL-E] ${characterName} (${emotion}) 생성 완료`);
      return Buffer.from(response.data[0].b64_json, "base64");
    }
    return null;
  } catch (error) {
    console.error(`[🎨 DALL-E] ${characterName} (${emotion}) 생성 실패:`, error);
    return null;
  }
}

// 캐릭터의 4개 감정을 개별적으로 생성 (정확한 슬라이싱 보장)
async function generateAllEmotionsForCharacter(
  characterName: string,
  characterId: string,
  style: string,
  uploadsDir: string,
  provider: ImageProvider = "imagen"
): Promise<Record<AvatarEmotionType, string>> {
  const emotions: Record<AvatarEmotionType, string> = {
    happy: "",
    angry: "",
    sad: "",
    neutral: ""
  };

  for (const emotion of EMOTION_ORDER) {
    let imageBuffer: Buffer | null = null;
    
    if (provider === "imagen") {
      // Imagen 3 시도
      imageBuffer = await generateSingleEmotionWithImagen3(characterName, emotion, style);
      
      // Imagen 실패 시 DALL-E로 폴백 (개별 감정마다 폴백)
      if (!imageBuffer) {
        console.log(`[🎨] ${characterName} (${emotion}) Imagen 3 실패 - DALL-E로 폴백`);
        imageBuffer = await generateSingleEmotionWithDalle(characterName, emotion, style);
      }
    } else {
      // DALL-E 모드
      imageBuffer = await generateSingleEmotionWithDalle(characterName, emotion, style);
    }
    
    if (imageBuffer) {
      try {
        const resizedBuffer = await sharp(imageBuffer)
          .resize(AVATAR_SIZE, AVATAR_SIZE)
          .png()
          .toBuffer();
        
        const filename = `${characterId}_${emotion}.png`;
        const filePath = path.join(uploadsDir, filename);
        await fs.promises.writeFile(filePath, resizedBuffer);
        
        emotions[emotion] = `/uploads/avatars/${path.basename(uploadsDir)}/${filename}`;
        console.log(`[🎨] ${characterName} ${emotion} 저장됨: ${filename}`);
      } catch (err) {
        console.error(`[🎨] ${characterName} ${emotion} 저장 실패:`, err);
      }
    } else {
      console.warn(`[🎨] ${characterName} ${emotion} 모든 제공자 실패`);
    }
  }

  return emotions;
}

// Imagen 3 기반 캐릭터별 개별 감정 이미지 생성 (캐릭터당 4회 API 호출 - 정확도 향상)
async function generateAvatarsWithImagen3(
  request: SpriteSheetGenerationRequest
): Promise<SpriteSheetGenerationResult> {
  const { agentId, groupChatId, characters, customPromptStyle } = request;
  const idPrefix = groupChatId ? `gc_${groupChatId}` : `agent_${agentId}`;
  
  const defaultStyle = "Photorealistic portrait, professional photography, studio lighting, high detail, sharp focus";
  const style = customPromptStyle || defaultStyle;
  
  const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  console.log(`[🎨 Imagen 3] ${characters.length}명 캐릭터 아바타 개별 생성 시작 (${idPrefix})`);

  const allAvatars: Array<{
    characterId: string;
    characterName: string;
    emotions: Record<AvatarEmotionType, string>;
  }> = [];

  for (const character of characters) {
    console.log(`[🎨] ${character.characterName} 4개 감정 개별 생성 시작...`);
    
    const emotions = await generateAllEmotionsForCharacter(
      character.characterName,
      character.characterId,
      style,
      uploadsDir,
      currentProvider
    );
    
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
        spriteSheetUrl: null,
        happyImageUrl: emotions.happy || null,
        angryImageUrl: emotions.angry || null,
        sadImageUrl: emotions.sad || null,
        neutralImageUrl: emotions.neutral || null,
        rowIndex: character.rowIndex,
        promptUsed: `Individual emotions (${currentProvider}): ${style}`,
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
      
      console.log(`[🎨] ${character.characterName} 4감정 아바타 저장 완료`);
    } else {
      console.warn(`[🎨] ${character.characterName} 모든 감정 생성 실패`);
    }
  }

  console.log(`[🎨 Imagen 3] 완료 - ${allAvatars.length}/${characters.length}명 캐릭터 아바타 저장됨`);

  return {
    success: allAvatars.length > 0,
    avatars: allAvatars,
    error: allAvatars.length === 0 ? "Avatar generation failed for all characters" : undefined
  };
}

// DALL-E 기반 캐릭터별 개별 감정 이미지 생성 (캐릭터당 4회 API 호출 - 정확도 향상)
async function generateAvatarsWithDalle(
  request: SpriteSheetGenerationRequest
): Promise<SpriteSheetGenerationResult> {
  const { agentId, groupChatId, characters, customPromptStyle } = request;
  const idPrefix = groupChatId ? `gc_${groupChatId}` : `agent_${agentId}`;
  
  const defaultStyle = "Photorealistic portrait, professional photography, studio lighting, high detail, sharp focus";
  const style = customPromptStyle || defaultStyle;
  
  const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  console.log(`[🎨 DALL-E 폴백] ${characters.length}명 캐릭터 아바타 개별 생성 시작 (${idPrefix})`);

  const allAvatars: Array<{
    characterId: string;
    characterName: string;
    emotions: Record<AvatarEmotionType, string>;
  }> = [];

  for (const character of characters) {
    console.log(`[🎨 DALL-E] ${character.characterName} 4개 감정 개별 생성 시작...`);
    
    const emotions = await generateAllEmotionsForCharacter(
      character.characterName,
      character.characterId,
      style,
      uploadsDir,
      "dalle"
    );
    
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
        spriteSheetUrl: null,
        happyImageUrl: emotions.happy || null,
        angryImageUrl: emotions.angry || null,
        sadImageUrl: emotions.sad || null,
        neutralImageUrl: emotions.neutral || null,
        rowIndex: character.rowIndex,
        promptUsed: `Individual emotions (dalle): ${style}`,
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
    } else {
      console.warn(`[🎨 DALL-E] ${character.characterName} 모든 감정 생성 실패`);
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

  // Imagen 3 사용 (기본) 또는 DALL-E 폴백
  if (currentProvider === "imagen") {
    console.log(`[🎭 아바타 생성] Imagen 3로 아바타 생성 시작 - ${characterNames} (${idPrefix})`);
    return generateAvatarsWithImagen3(request);
  } else {
    console.log(`[🎭 아바타 생성] DALL-E 모드 활성화 (Imagen 3 할당량 초과)`);
    return generateAvatarsWithDalle(request);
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
  
  const defaultStyle = "Photorealistic portrait, professional photography, studio lighting, high detail, sharp focus";
  
  console.log(`[🎭 단일 캐릭터] ${characterName} 개별 감정 아바타 생성 시작 (${idPrefix})`);
  
  const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  
  // 개별 감정 이미지 생성 (4개 각각 생성)
  const emotions = await generateAllEmotionsForCharacter(
    characterName,
    characterId,
    defaultStyle,
    uploadsDir,
    currentProvider
  );
  
  if (!Object.values(emotions).some(url => url !== "")) {
    return {
      success: false,
      error: "Avatar generation failed for all emotions"
    };
  }
  
  // DB에 저장
  let existingAvatar;
  if (groupChatId) {
    existingAvatar = await storage.getCharacterAvatarByGroupChat(groupChatId, characterId);
  } else if (agentId) {
    existingAvatar = await storage.getCharacterAvatar(agentId, characterId);
  }
  
  const avatarData: InsertCharacterAvatar = {
    agentId: agentId || null,
    groupChatId: groupChatId || null,
    characterId: characterId,
    characterName: characterName,
    spriteSheetUrl: null,
    happyImageUrl: emotions.happy || null,
    angryImageUrl: emotions.angry || null,
    sadImageUrl: emotions.sad || null,
    neutralImageUrl: emotions.neutral || null,
    rowIndex: 0,
    promptUsed: `Individual emotions (${currentProvider}): ${defaultStyle}`,
  };

  if (existingAvatar) {
    await storage.updateCharacterAvatar(existingAvatar.id, avatarData);
  } else {
    await storage.createCharacterAvatar(avatarData);
  }

  console.log(`[🎭 단일 캐릭터] ${characterName} 4감정 아바타 저장 완료`);

  return {
    success: true,
    avatars: [{
      characterId,
      characterName,
      emotions
    }]
  };
}

async function processAvatarGrid(
  gridBuffer: Buffer,
  agentId: number | undefined,
  groupChatId: number | undefined,
  idPrefix: string,
  characterId: string,
  characterName: string,
  promptUsed: string
): Promise<SpriteSheetGenerationResult> {
  try {
    const uploadsDir = path.join(process.cwd(), "uploads", "avatars", idPrefix);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    // 2x2 그리드 슬라이싱
    const emotions = await sliceDalleGridToEmotions(gridBuffer, uploadsDir, characterId);
    
    // 스프라이트 시트도 저장
    const spriteFilename = `${characterId}_grid.png`;
    const spriteFilePath = path.join(uploadsDir, spriteFilename);
    await fs.promises.writeFile(spriteFilePath, gridBuffer);
    const spriteSheetUrl = `/uploads/avatars/${idPrefix}/${spriteFilename}`;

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
      happyImageUrl: emotions.happy || null,
      angryImageUrl: emotions.angry || null,
      sadImageUrl: emotions.sad || null,
      neutralImageUrl: emotions.neutral || null,
      rowIndex: 0,
      promptUsed,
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
