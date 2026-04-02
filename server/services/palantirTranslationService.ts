import { db } from '../db';
import { translationCache, type ChatHistoryEntry } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import crypto from 'crypto';
import { logGeminiUsage } from '../utils/tokenLogger';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

function hashText(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

async function getCachedTranslation(hash: string, targetLang: string): Promise<string | null> {
  try {
    const [cached] = await db.select()
      .from(translationCache)
      .where(and(
        eq(translationCache.sourceTextHash, hash),
        eq(translationCache.targetLanguage, targetLang)
      ))
      .limit(1);
    
    return cached?.translatedText || null;
  } catch (error) {
    console.error('[PalantirTranslation] Cache lookup error:', error);
    return null;
  }
}

async function saveTranslation(hash: string, targetLang: string, translatedText: string): Promise<void> {
  try {
    await db.insert(translationCache)
      .values({
        sourceTextHash: hash,
        targetLanguage: targetLang,
        translatedText
      })
      .onConflictDoNothing();
  } catch (error) {
    console.error('[PalantirTranslation] Cache save error:', error);
  }
}

async function translateWithGemini(text: string, targetLang: string): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const langName = getLangName(targetLang);
    const prompt = `Translate the following English text to ${langName}. Keep the same tone and style. Output ONLY the translated text, nothing else.

Text to translate:
${text}`;

    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const translated = result.response.text().trim();
    
    // V404: Translation 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(translated.length / 4),
      feature: 'palantir-translation',
      requestStartTime,
    }).catch(err => console.error('[V404] Palantir translation logging failed:', err));
    console.log(`[V404] palantir-translation 로깅 완료`);
    
    return translated;
  } catch (error) {
    console.error('[PalantirTranslation] Gemini translation error:', error);
    return text;
  }
}

function getLangName(code: string): string {
  const langMap: Record<string, string> = {
    'ko': 'Korean',
    'ja': 'Japanese',
    'zh': 'Chinese (Simplified)',
    'es': 'Spanish',
    'fr': 'French',
    'de': 'German',
    'pt': 'Portuguese',
    'vi': 'Vietnamese',
    'th': 'Thai',
    'id': 'Indonesian'
  };
  return langMap[code] || 'Korean';
}

export async function translate(text: string, targetLang: string): Promise<string> {
  if (!text || targetLang === 'en') {
    return text;
  }
  
  const hash = hashText(text);
  
  const cached = await getCachedTranslation(hash, targetLang);
  if (cached) {
    return cached;
  }
  
  const translated = await translateWithGemini(text, targetLang);
  
  await saveTranslation(hash, targetLang, translated);
  
  return translated;
}

export async function translateChatHistory(
  chatHistory: ChatHistoryEntry[],
  targetLang: string
): Promise<ChatHistoryEntry[]> {
  if (!chatHistory || chatHistory.length === 0 || targetLang === 'en') {
    return chatHistory;
  }
  
  const translatedHistory = await Promise.all(
    chatHistory.map(async (entry) => {
      const [translatedBadge, translatedSpeakers] = await Promise.all([
        translate(entry.badge, targetLang),
        Promise.all(entry.speakers.map(async (speaker) => ({
          ...speaker,
          message: await translate(speaker.message, targetLang)
        })))
      ]);
      
      return {
        ...entry,
        badge: translatedBadge,
        speakers: translatedSpeakers
      };
    })
  );
  
  return translatedHistory;
}
