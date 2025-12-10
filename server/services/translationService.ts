import { db } from '../db';
import { translations, type Translation, type InsertTranslation } from '@shared/schema';
import { eq, and } from 'drizzle-orm';

const INITIAL_TRANSLATIONS: InsertTranslation[] = [
  // Korean (ko)
  { key: 'tagline', languageCode: 'ko', value: '이슈를 소환해 플레이하라. 팩트 서바이벌 SUMMON', category: 'ui' },
  { key: 'placeholder', languageCode: 'ko', value: '토론 주제를 입력하세요...', category: 'ui' },
  { key: 'followUpPlaceholder', languageCode: 'ko', value: '현재 주제를 심화하거나 확장할 추가 질문...', category: 'ui' },
  { key: 'send', languageCode: 'ko', value: '전송', category: 'ui' },
  { key: 'home', languageCode: 'ko', value: '홈으로', category: 'ui' },
  { key: 'share', languageCode: 'ko', value: '공유', category: 'ui' },
  { key: 'liveTopics', languageCode: 'ko', value: 'Live Topics', category: 'ui' },
  { key: 'insight', languageCode: 'ko', value: 'INSIGHT', category: 'ui' },
  { key: 'recommended', languageCode: 'ko', value: '추천', category: 'ui' },
  { key: 'disclaimer', languageCode: 'ko', value: 'SUMMON은 공개된 뉴스를 기반으로 인물의 관점을 시뮬레이션하는 AI 도구입니다. 생성된 대화는 실제 사실과 다를 수 있으며, 법적 효력이 없습니다.', category: 'ui' },
  { key: 'aiInference', languageCode: 'ko', value: 'AI 추론', category: 'ui' },
  { key: 'sources', languageCode: 'ko', value: '출처', category: 'ui' },
  { key: 'loading', languageCode: 'ko', value: '로딩 중...', category: 'ui' },
  { key: 'selectCountry', languageCode: 'ko', value: '국가 선택', category: 'ui' },
  { key: 'loadingMessage', languageCode: 'ko', value: '데이터 수집 중... 인물 관점 시뮬레이션 생성 중', category: 'ui' },
  { key: 'generating', languageCode: 'ko', value: '생성 중...', category: 'ui' },
  { key: 'shareCopied', languageCode: 'ko', value: '공유 링크가 클립보드에 복사되었습니다.', category: 'ui' },
  { key: 'errorGenerating', languageCode: 'ko', value: 'AI 응답 생성 중 오류가 발생했습니다. 다시 시도해주세요.', category: 'ui' },
  { key: 'otherPerspectives', languageCode: 'ko', value: '다른 관점을 듣고 싶으신가요? 아래 인물을 클릭하세요.', category: 'ui' },
  { key: 'locale', languageCode: 'ko', value: 'ko-KR', category: 'system' },
  // Anchor Teaser - Korean
  { key: 'teaserSponsor1', languageCode: 'ko', value: '이 답변은 나이키의 지원으로 생성되고 있습니다.', category: 'teaser' },
  { key: 'teaserSponsor2', languageCode: 'ko', value: '답변을.. 기다리는 동안 쿠팡 특가 확인해보세요.', category: 'teaser' },
  { key: 'teaserSponsor3', languageCode: 'ko', value: '잠시만요, 스타벅스 커피 한 잔 마시고 생각 좀 해볼게요..', category: 'teaser' },
  { key: 'teaserSituation', languageCode: 'ko', value: '상황입니다.', category: 'teaser' },
  { key: 'teaserConflict', languageCode: 'ko', value: '이 벌어지고 있습니다.', category: 'teaser' },
  { key: 'teaserStakeholders', languageCode: 'ko', value: '관계자들 입장을', category: 'teaser' },
  { key: 'teaserEtc', languageCode: 'ko', value: '등', category: 'teaser' },
  { key: 'teaserPosition', languageCode: 'ko', value: '입장을 직접', category: 'teaser' },

  // English (en)
  { key: 'tagline', languageCode: 'en', value: 'Summon the issue and play. Fact Survival SUMMON', category: 'ui' },
  { key: 'placeholder', languageCode: 'en', value: 'Enter a debate topic...', category: 'ui' },
  { key: 'followUpPlaceholder', languageCode: 'en', value: 'Ask a follow-up question to deepen the discussion...', category: 'ui' },
  { key: 'send', languageCode: 'en', value: 'Send', category: 'ui' },
  { key: 'home', languageCode: 'en', value: 'Home', category: 'ui' },
  { key: 'share', languageCode: 'en', value: 'Share', category: 'ui' },
  { key: 'liveTopics', languageCode: 'en', value: 'Live Topics', category: 'ui' },
  { key: 'insight', languageCode: 'en', value: 'INSIGHT', category: 'ui' },
  { key: 'recommended', languageCode: 'en', value: 'Recommended', category: 'ui' },
  { key: 'disclaimer', languageCode: 'en', value: 'SUMMON is an AI tool that simulates perspectives based on public news. Generated conversations may differ from actual facts and have no legal effect.', category: 'ui' },
  { key: 'aiInference', languageCode: 'en', value: 'AI Inference', category: 'ui' },
  { key: 'sources', languageCode: 'en', value: 'Sources', category: 'ui' },
  { key: 'loading', languageCode: 'en', value: 'Loading...', category: 'ui' },
  { key: 'selectCountry', languageCode: 'en', value: 'Select Country', category: 'ui' },
  { key: 'loadingMessage', languageCode: 'en', value: 'Collecting data... Generating perspective simulation', category: 'ui' },
  { key: 'generating', languageCode: 'en', value: 'Generating...', category: 'ui' },
  { key: 'shareCopied', languageCode: 'en', value: 'Share link copied to clipboard.', category: 'ui' },
  { key: 'errorGenerating', languageCode: 'en', value: 'Error generating AI response. Please try again.', category: 'ui' },
  { key: 'otherPerspectives', languageCode: 'en', value: 'Want to hear other perspectives? Click on a person below.', category: 'ui' },
  { key: 'locale', languageCode: 'en', value: 'en-US', category: 'system' },
  // Anchor Teaser - English
  { key: 'teaserSponsor1', languageCode: 'en', value: 'This answer is brought to you by Nike.', category: 'teaser' },
  { key: 'teaserSponsor2', languageCode: 'en', value: 'While waiting... check out Amazon deals.', category: 'teaser' },
  { key: 'teaserSponsor3', languageCode: 'en', value: 'Hold on, let me grab a Starbucks coffee and think about this..', category: 'teaser' },
  { key: 'teaserSituation', languageCode: 'en', value: 'situation.', category: 'teaser' },
  { key: 'teaserConflict', languageCode: 'en', value: 'is unfolding.', category: 'teaser' },
  { key: 'teaserStakeholders', languageCode: 'en', value: "Let's cross-examine the stakeholders!", category: 'teaser' },
  { key: 'teaserEtc', languageCode: 'en', value: 'and others', category: 'teaser' },
  { key: 'teaserPosition', languageCode: 'en', value: "'s position directly!", category: 'teaser' },
  { key: 'teaserTones', languageCode: 'en', value: 'serious,interesting,controversial,heated,intense', category: 'teaser' },
  { key: 'teaserVerb', languageCode: 'en', value: "Let's hear", category: 'teaser' },

  // Japanese (ja)
  { key: 'tagline', languageCode: 'ja', value: 'イシューを召喚してプレイせよ。ファクトサバイバル SUMMON', category: 'ui' },
  { key: 'placeholder', languageCode: 'ja', value: '議論のテーマを入力してください...', category: 'ui' },
  { key: 'followUpPlaceholder', languageCode: 'ja', value: 'フォローアップの質問を入力...', category: 'ui' },
  { key: 'send', languageCode: 'ja', value: '送信', category: 'ui' },
  { key: 'home', languageCode: 'ja', value: 'ホーム', category: 'ui' },
  { key: 'share', languageCode: 'ja', value: '共有', category: 'ui' },
  { key: 'liveTopics', languageCode: 'ja', value: 'ライブトピック', category: 'ui' },
  { key: 'insight', languageCode: 'ja', value: 'インサイト', category: 'ui' },
  { key: 'recommended', languageCode: 'ja', value: 'おすすめ', category: 'ui' },
  { key: 'disclaimer', languageCode: 'ja', value: 'SUMMONは公開ニュースに基づいて人物の視点をシミュレートするAIツールです。生成された会話は実際の事実と異なる場合があり、法的効力はありません。', category: 'ui' },
  { key: 'aiInference', languageCode: 'ja', value: 'AI推論', category: 'ui' },
  { key: 'sources', languageCode: 'ja', value: '出典', category: 'ui' },
  { key: 'loading', languageCode: 'ja', value: '読み込み中...', category: 'ui' },
  { key: 'selectCountry', languageCode: 'ja', value: '国を選択', category: 'ui' },
  { key: 'loadingMessage', languageCode: 'ja', value: 'データ収集中... 視点シミュレーション生成中', category: 'ui' },
  { key: 'generating', languageCode: 'ja', value: '生成中...', category: 'ui' },
  { key: 'shareCopied', languageCode: 'ja', value: '共有リンクがクリップボードにコピーされました。', category: 'ui' },
  { key: 'errorGenerating', languageCode: 'ja', value: 'AI応答の生成中にエラーが発生しました。再試行してください。', category: 'ui' },
  { key: 'otherPerspectives', languageCode: 'ja', value: '他の視点を聞きたいですか？下の人物をクリックしてください。', category: 'ui' },
  { key: 'locale', languageCode: 'ja', value: 'ja-JP', category: 'system' },
  // Anchor Teaser - Japanese
  { key: 'teaserSponsor1', languageCode: 'ja', value: 'この回答はナイキの提供でお届けしています。', category: 'teaser' },
  { key: 'teaserSponsor2', languageCode: 'ja', value: 'お待ちの間に...Amazonセールをチェック。', category: 'teaser' },
  { key: 'teaserSponsor3', languageCode: 'ja', value: 'ちょっと待って、スタバのコーヒーを飲みながら考えさせて..', category: 'teaser' },
  { key: 'teaserSituation', languageCode: 'ja', value: '状況です。', category: 'teaser' },
  { key: 'teaserConflict', languageCode: 'ja', value: 'が繰り広げられています。', category: 'teaser' },
  { key: 'teaserStakeholders', languageCode: 'ja', value: '関係者の立場を検証します！', category: 'teaser' },
  { key: 'teaserEtc', languageCode: 'ja', value: 'など', category: 'teaser' },
  { key: 'teaserPosition', languageCode: 'ja', value: 'の立場を直接聞いてみましょう！', category: 'teaser' },
  { key: 'teaserTones', languageCode: 'ja', value: '深刻な,興味深い,物議を醸す,白熱した,激しい', category: 'teaser' },
  { key: 'teaserVerb', languageCode: 'ja', value: '聞いてみましょう', category: 'teaser' },

  // Chinese (zh)
  { key: 'tagline', languageCode: 'zh', value: '召唤议题，开始对战。事实生存战 SUMMON', category: 'ui' },
  { key: 'placeholder', languageCode: 'zh', value: '输入辩论主题...', category: 'ui' },
  { key: 'followUpPlaceholder', languageCode: 'zh', value: '输入后续问题以深化讨论...', category: 'ui' },
  { key: 'send', languageCode: 'zh', value: '发送', category: 'ui' },
  { key: 'home', languageCode: 'zh', value: '首页', category: 'ui' },
  { key: 'share', languageCode: 'zh', value: '分享', category: 'ui' },
  { key: 'liveTopics', languageCode: 'zh', value: '实时话题', category: 'ui' },
  { key: 'insight', languageCode: 'zh', value: '洞察', category: 'ui' },
  { key: 'recommended', languageCode: 'zh', value: '推荐', category: 'ui' },
  { key: 'disclaimer', languageCode: 'zh', value: 'SUMMON是一款基于公开新闻模拟人物观点的AI工具。生成的对话可能与实际情况有所不同，不具有法律效力。', category: 'ui' },
  { key: 'aiInference', languageCode: 'zh', value: 'AI推理', category: 'ui' },
  { key: 'sources', languageCode: 'zh', value: '来源', category: 'ui' },
  { key: 'loading', languageCode: 'zh', value: '加载中...', category: 'ui' },
  { key: 'selectCountry', languageCode: 'zh', value: '选择国家', category: 'ui' },
  { key: 'loadingMessage', languageCode: 'zh', value: '数据收集中... 生成人物观点模拟', category: 'ui' },
  { key: 'generating', languageCode: 'zh', value: '生成中...', category: 'ui' },
  { key: 'shareCopied', languageCode: 'zh', value: '分享链接已复制到剪贴板。', category: 'ui' },
  { key: 'errorGenerating', languageCode: 'zh', value: 'AI响应生成过程中发生错误，请重试。', category: 'ui' },
  { key: 'otherPerspectives', languageCode: 'zh', value: '想听听其他观点吗？点击下方人物。', category: 'ui' },
  { key: 'locale', languageCode: 'zh', value: 'zh-CN', category: 'system' },
  // Anchor Teaser - Chinese
  { key: 'teaserSponsor1', languageCode: 'zh', value: '本回答由耐克赞助播出。', category: 'teaser' },
  { key: 'teaserSponsor2', languageCode: 'zh', value: '等待期间...看看淘宝特惠吧。', category: 'teaser' },
  { key: 'teaserSponsor3', languageCode: 'zh', value: '稍等，让我喝杯星巴克咖啡想一想..', category: 'teaser' },
  { key: 'teaserSituation', languageCode: 'zh', value: '的局面。', category: 'teaser' },
  { key: 'teaserConflict', languageCode: 'zh', value: '正在上演。', category: 'teaser' },
  { key: 'teaserStakeholders', languageCode: 'zh', value: '让我们来听听相关人士的立场！', category: 'teaser' },
  { key: 'teaserEtc', languageCode: 'zh', value: '等人', category: 'teaser' },
  { key: 'teaserPosition', languageCode: 'zh', value: '的立场！', category: 'teaser' },
  { key: 'teaserTones', languageCode: 'zh', value: '严峻的,有趣的,争议性的,激烈的,紧张的', category: 'teaser' },
  { key: 'teaserVerb', languageCode: 'zh', value: '让我们来听听', category: 'teaser' },
];

const translationCache = new Map<string, Record<string, string>>();
let lastCacheRefresh = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5분

export async function seedTranslations(): Promise<void> {
  try {
    const existing = await db.select().from(translations).limit(1);
    
    if (existing.length === 0) {
      console.log('[TranslationService] Seeding initial translations...');
      
      for (const t of INITIAL_TRANSLATIONS) {
        await db.insert(translations).values(t).onConflictDoNothing();
      }
      
      console.log(`[TranslationService] Seeded ${INITIAL_TRANSLATIONS.length} translations`);
    } else {
      console.log('[TranslationService] Translations already exist, skipping seed');
    }
  } catch (error) {
    console.error('[TranslationService] Error seeding translations:', error);
  }
}

export async function getTranslations(languageCode: string): Promise<Record<string, string>> {
  const now = Date.now();
  
  if (translationCache.has(languageCode) && (now - lastCacheRefresh) < CACHE_TTL) {
    return translationCache.get(languageCode)!;
  }

  try {
    const rows = await db.select().from(translations).where(eq(translations.languageCode, languageCode));
    
    const result: Record<string, string> = {};
    for (const row of rows) {
      result[row.key] = row.value;
    }

    // 빈 결과면 영어 fallback
    if (Object.keys(result).length === 0 && languageCode !== 'en') {
      return getTranslations('en');
    }

    translationCache.set(languageCode, result);
    lastCacheRefresh = now;
    
    return result;
  } catch (error) {
    console.error('[TranslationService] Error fetching translations:', error);
    return {};
  }
}

export async function getAllTranslations(): Promise<Translation[]> {
  try {
    return await db.select().from(translations);
  } catch (error) {
    console.error('[TranslationService] Error fetching all translations:', error);
    return [];
  }
}

export async function upsertTranslation(data: InsertTranslation): Promise<Translation | null> {
  try {
    const existing = await db.select().from(translations)
      .where(and(
        eq(translations.key, data.key),
        eq(translations.languageCode, data.languageCode)
      ));

    if (existing.length > 0) {
      const updated = await db.update(translations)
        .set({ value: data.value, category: data.category, updatedAt: new Date() })
        .where(and(
          eq(translations.key, data.key),
          eq(translations.languageCode, data.languageCode)
        ))
        .returning();
      
      translationCache.delete(data.languageCode);
      return updated[0];
    } else {
      const inserted = await db.insert(translations).values(data).returning();
      translationCache.delete(data.languageCode);
      return inserted[0];
    }
  } catch (error) {
    console.error('[TranslationService] Error upserting translation:', error);
    return null;
  }
}

export async function deleteTranslation(key: string, languageCode: string): Promise<boolean> {
  try {
    await db.delete(translations)
      .where(and(
        eq(translations.key, key),
        eq(translations.languageCode, languageCode)
      ));
    
    translationCache.delete(languageCode);
    return true;
  } catch (error) {
    console.error('[TranslationService] Error deleting translation:', error);
    return false;
  }
}

export function clearTranslationCache(): void {
  translationCache.clear();
  lastCacheRefresh = 0;
}
