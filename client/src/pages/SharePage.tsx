const __sharePageChunkT0 = performance.now();
console.log("[CAST][CHUNK] SharePage module executed", { t: __sharePageChunkT0 });

import { useParams, useLocation } from "wouter";
import { resolveLang } from "@/lib/lang";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Home, Share2, Check, ExternalLink, User, Heart, Eye, FileText, AlertTriangle } from "lucide-react";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState, useRef, useMemo, useEffect, useLayoutEffect } from "react";
import { ensureAuthorUuid } from "@/hooks/useSummonAuthor";
import { useTranslation } from 'react-i18next';
import { ReportModal } from '@/components/ReportModal';
import { CountryCode } from '@/lib/countryConfig';
import { getDisclaimerContent } from '@/lib/disclaimerTerms';
import { SummonBridge } from '@/components/SummonBridge';
import { hydrateStoryTemplate, hydrateStoryWithSpecialHandling, extractAllCharacterMetadata } from '@shared/characterAnonymizer';
import { isKpopGroupName, getGroupMembers, findGroupByMemberName, mapMembersToNewGroup, MAX_STORY_MEMBERS } from '@shared/kpopGroups';
import { forceUnlockScroll } from '@shared/scrollLock';
import type { CharacterMetadata } from '@shared/schema';
import { motion } from 'framer-motion';
import myDeluTextLogo from "@/assets/mydelu-text.png";
import myDeluStarsLogo from "@/assets/mydelu-stars.png";

interface SharedMessage {
  id: number;
  content: string;
  agentName: string | null;
  senderName?: string | null;
  createdAt?: string;
  sources?: { url: string; title: string }[];
  isGrounded?: boolean | null;
  metadata?: any;
  position?: 'left' | 'right';
  emotion?: string;
}

interface SnapshotData {
  shareId: string;
  title?: string;
  messages: SharedMessage[];
  speakerChips?: any[];
  metadata?: any;
  viewCount?: number;
  createdAt?: string;
  authorId?: string | null;
  authorNickname?: string | null;
  isAnonymized?: boolean;
  storyTemplate?: string | null;
  characterMetadata?: any[] | null;
}

// 🔓 V656: SharePage 진입 시 스크롤 락 해제 - 단일 관리자 사용
function hardUnlockDocumentScroll(tag = "SHAREPAGE") {
  forceUnlockScroll(tag);
}

// 📖 V165.6: CallNAskUnified와 동일한 NOVEL_STYLE 적용
// 🔧 V654.5: wrapper를 전용 스크롤 컨테이너로 변경 (전략 A)
// - h-[100dvh]: 동적 뷰포트 높이 (iOS safe area 대응)
// - overflow-y-auto: 내부 스크롤 활성화
// - overscroll-contain: 스크롤 체이닝 방지
const NOVEL_STYLE = {
  wrapper: 'bg-[#0a1929] h-[100dvh] overflow-y-auto overscroll-contain',
  container: 'max-w-3xl mx-auto px-6 sm:px-10 py-5 pt-20',
  sceneHeader: 'text-center mb-6',
  sceneTitle: 'text-lg font-bold text-slate-100 tracking-widest mb-4',
  sceneMeta: 'bg-[#0a1929]/80 border border-slate-700/50 rounded-lg px-5 py-4 mb-4 text-center',
  sceneMetaTag: 'text-cyan-400 font-medium',
  sceneMetaText: 'text-slate-300 text-sm leading-relaxed',
  sceneMetaSummary: 'text-slate-500 text-xs mt-2 leading-relaxed italic',
  divider: 'flex items-center justify-center gap-3 my-6',
  dividerLine: 'w-20 h-px bg-gradient-to-r from-transparent via-slate-600 to-transparent',
  dividerStar: 'text-slate-500 text-sm',
  dialogue: 'text-[17px] leading-[1.85] text-slate-100 mb-6',
  speaker: 'font-bold mr-0.5',
  quote: 'text-slate-100',
  narration: 'text-[16px] leading-[1.8] text-slate-400 italic mb-5 text-center',
  paragraph: 'mb-5',
  scenarioTitle: 'text-base font-medium text-slate-300 mb-4 text-center',
  webNovelBlock: 'text-[17px] leading-[1.85] text-slate-100 mb-6',
  webNovelContent: 'space-y-2',
  webNovelNarration: 'text-slate-300 leading-[1.8]',
  webNovelDialogue: 'text-slate-100 font-medium',
} as const;

// 🌐 V533: SharePage 다국어 번역
const SHARE_PAGE_TRANSLATIONS: Record<string, {
  like: string;
  share: string;
  copied: string;
  startNew: string;
  privateContent: string;
  notFound: string;
  privateDesc: string;
  notFoundDesc: string;
  report: string;
  disclaimerText: string;
  disclaimerTitle: string;
  urlCopied: string;
}> = {
  ko: { like: '좋아요', share: '공유', copied: '복사됨', startNew: 'myDelu 시작하기', privateContent: '비공개 콘텐츠', notFound: '대화를 찾을 수 없습니다', privateDesc: '이 글은 작가에 의해 비공개로 전환되었습니다.', notFoundDesc: '이 링크가 만료되었거나 존재하지 않는 대화입니다.', report: '신고', disclaimerText: 'myDelu는 AI 기반 창작 글쓰기 플랫폼입니다. 생성된 모든 캐릭터와 스토리는 허구이며 실제 인물이나 단체의 견해나 정체성을 나타내지 않습니다.', disclaimerTitle: '면책 조항 및 이용 약관', urlCopied: 'URL이 클립보드에 복사되었습니다!' },
  en: { like: 'Like', share: 'Share', copied: 'Copied', startNew: 'Start myDelu', privateContent: 'Private Content', notFound: 'Conversation not found', privateDesc: 'This content has been set to private by the author.', notFoundDesc: 'This link has expired or the conversation does not exist.', report: 'Report', disclaimerText: 'myDelu is an AI-powered creative writing platform. All characters and stories generated are fictional and do not represent the views or identities of any real person or entity.', disclaimerTitle: 'Disclaimer & Terms', urlCopied: 'URL copied to clipboard!' },
  jp: { like: 'いいね', share: '共有', copied: 'コピー済', startNew: 'myDeluを始める', privateContent: '非公開コンテンツ', notFound: '会話が見つかりません', privateDesc: 'このコンテンツは作者により非公開に設定されました。', notFoundDesc: 'このリンクは期限切れか、存在しない会話です。', report: '報告', disclaimerText: 'myDeluはAI搭載のクリエイティブライティングプラットフォームです。生成されたすべてのキャラクターとストーリーはフィクションであり、実在の人物や団体の見解やアイデンティティを表すものではありません。', disclaimerTitle: '免責事項と利用規約', urlCopied: 'URLがクリップボードにコピーされました！' },
  es: { like: 'Me gusta', share: 'Compartir', copied: 'Copiado', startNew: 'Iniciar myDelu', privateContent: 'Contenido privado', notFound: 'Conversación no encontrada', privateDesc: 'Este contenido ha sido configurado como privado por el autor.', notFoundDesc: 'Este enlace ha expirado o la conversación no existe.', report: 'Reportar', disclaimerText: 'myDelu es una plataforma de escritura creativa impulsada por IA. Todos los personajes e historias generados son ficticios y no representan las opiniones o identidades de ninguna persona o entidad real.', disclaimerTitle: 'Aviso Legal y Términos', urlCopied: '¡URL copiada al portapapeles!' },
  pt: { like: 'Curtir', share: 'Compartilhar', copied: 'Copiado', startNew: 'Iniciar myDelu', privateContent: 'Conteúdo privado', notFound: 'Conversa não encontrada', privateDesc: 'Este conteúdo foi definido como privado pelo autor.', notFoundDesc: 'Este link expirou ou a conversa não existe.', report: 'Denunciar', disclaimerText: 'myDelu é uma plataforma de escrita criativa alimentada por IA. Todos os personagens e histórias gerados são fictícios e não representam as opiniões ou identidades de qualquer pessoa ou entidade real.', disclaimerTitle: 'Aviso Legal e Termos', urlCopied: 'URL copiado para a área de transferência!' },
  ph: { like: 'Like', share: 'Share', copied: 'Nakopya', startNew: 'Simulan ang myDelu', privateContent: 'Pribadong Nilalaman', notFound: 'Hindi nahanap ang usapan', privateDesc: 'Ang nilalamang ito ay itinakda bilang pribado ng may-akda.', notFoundDesc: 'Ang link na ito ay nag-expire na o hindi umiiral ang usapan.', report: 'I-report', disclaimerText: 'Ang myDelu ay isang AI-powered creative writing platform. Lahat ng mga karakter at kwento na nabuo ay fictional at hindi kumakatawan sa mga pananaw o pagkakakilanlan ng sinumang tunay na tao o entity.', disclaimerTitle: 'Disclaimer at Mga Tuntunin', urlCopied: 'Nakopya ang URL sa clipboard!' },
  zh: { like: '喜欢', share: '分享', copied: '已复制', startNew: '开始 myDelu', privateContent: '私密内容', notFound: '未找到对话', privateDesc: '此内容已被作者设为私密。', notFoundDesc: '此链接已过期或对话不存在。', report: '举报', disclaimerText: 'myDelu是一个AI驱动的创意写作平台。所有生成的角色和故事都是虚构的，不代表任何真实人物或实体的观点或身份。', disclaimerTitle: '免责声明和条款', urlCopied: 'URL已复制到剪贴板！' },
  th: { like: 'ถูกใจ', share: 'แชร์', copied: 'คัดลอกแล้ว', startNew: 'เริ่ม myDelu', privateContent: 'เนื้อหาส่วนตัว', notFound: 'ไม่พบการสนทนา', privateDesc: 'เนื้อหานี้ถูกตั้งค่าเป็นส่วนตัวโดยผู้เขียน', notFoundDesc: 'ลิงก์นี้หมดอายุหรือการสนทนาไม่มีอยู่', report: 'รายงาน', disclaimerText: 'myDelu เป็นแพลตฟอร์มการเขียนสร้างสรรค์ที่ขับเคลื่อนด้วย AI ตัวละครและเรื่องราวทั้งหมดที่สร้างขึ้นเป็นเรื่องสมมติและไม่ได้แสดงถึงมุมมองหรือตัวตนของบุคคลหรือหน่วยงานใดๆ ที่มีอยู่จริง', disclaimerTitle: 'ข้อจำกัดความรับผิดชอบและข้อกำหนด', urlCopied: 'คัดลอก URL ไปยังคลิปบอร์ดแล้ว!' },
  hi: { like: 'पसंद', share: 'शेयर', copied: 'कॉपी किया', startNew: 'myDelu शुरू करें', privateContent: 'निजी सामग्री', notFound: 'बातचीत नहीं मिली', privateDesc: 'यह सामग्री लेखक द्वारा निजी सेट की गई है।', notFoundDesc: 'यह लिंक समाप्त हो गया है या बातचीत मौजूद नहीं है।', report: 'रिपोर्ट', disclaimerText: 'myDelu एक AI-संचालित रचनात्मक लेखन मंच है। उत्पन्न सभी पात्र और कहानियां काल्पनिक हैं और किसी भी वास्तविक व्यक्ति या संस्था के विचारों या पहचान का प्रतिनिधित्व नहीं करती हैं।', disclaimerTitle: 'अस्वीकरण और शर्तें', urlCopied: 'URL क्लिपबोर्ड पर कॉपी किया गया!' },
  ru: { like: 'Нравится', share: 'Поделиться', copied: 'Скопировано', startNew: 'Начать myDelu', privateContent: 'Приватный контент', notFound: 'Разговор не найден', privateDesc: 'Этот контент был скрыт автором.', notFoundDesc: 'Эта ссылка истекла или разговор не существует.', report: 'Жалоба', disclaimerText: 'myDelu — это платформа для творческого письма на базе ИИ. Все созданные персонажи и истории являются вымышленными и не отражают взгляды или личность каких-либо реальных людей или организаций.', disclaimerTitle: 'Отказ от ответственности и условия', urlCopied: 'URL скопирован в буфер обмена!' },
};

const SHARE_LANG_MAP: Partial<Record<CountryCode, string>> = {
  kr: 'ko', us: 'en', jp: 'jp', es: 'es', pt: 'pt', ph: 'ph', cn: 'zh', th: 'th', in: 'hi', ru: 'ru',
};

// V165.1: 화자별 대사 색상 팔레트 (CallNAskUnified와 동일)
const DIALOGUE_SPEAKER_COLORS = [
  '#4ade80', // Green
  '#60a5fa', // Blue
  '#f472b6', // Pink
  '#fbbf24', // Amber
  '#a78bfa', // Violet
  '#2dd4bf', // Teal
  '#fb7185', // Rose
  '#34d399', // Emerald
];

// 🔥 V520.7: 화자 이름 기반 HSLA 해시 색상 생성 (CallNAskUnified와 동일)
const generateHSLAColorFromName = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
    hash = hash & hash;
  }
  const hue = Math.abs(hash) % 360;
  const saturation = 65 + (Math.abs(hash >> 8) % 20);
  const lightness = 55 + (Math.abs(hash >> 16) % 15);
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
};

// 🔥 V520.7: 화자별 대사 색상 캐시 및 함수 (CallNAskUnified와 동일)
const dialogueSpeakerColorCache: Record<string, string> = {};

// 🛡️ V520.21: 다국어 이름 정규화 레지스트리 - 화자 이름 변형을 정규화하여 색상 일관성 보장
const speakerNameNormalizationRegistry: Map<string, string> = new Map();

// 🛡️ V520.21: 화자 이름 정규화 함수 - 레지스트리에서 정규화된 이름 검색
const normalizeSpeakerName = (name: string): string => {
  const trimmedName = name.trim();
  return speakerNameNormalizationRegistry.get(trimmedName.toLowerCase()) || trimmedName;
};

// 🛡️ V520.21: 콘텐츠에서 화자 이름 변형 추출 및 레지스트리 등록
// 🛡️ V541.10: 각 화자를 자기 자신의 canonical name으로 등록 (첫 번째 화자로 통일 제거)
const registerSpeakerVariations = (content: string): void => {
  const v520Pattern = /\[([^\]]{1,30})\]\s*["\u201C\u201D]/g;
  let match;
  const speakers: string[] = [];
  
  while ((match = v520Pattern.exec(content)) !== null) {
    const speaker = match[1].trim();
    if (speaker && !speakers.includes(speaker)) {
      speakers.push(speaker);
    }
  }
  
  // 🛡️ V541.10: 각 화자를 개별 canonical name으로 등록 - 독립적인 색상 해시 보장
  // 이전 로직: speakers[0]을 모든 화자의 canonical로 설정 → 모든 대사 동일 색상 버그
  // 새 로직: 각 화자가 자기 자신을 canonical로 등록 → 각 화자별 고유 색상
  speakers.forEach(name => {
    const normalizedName = name.toLowerCase();
    // 이미 등록된 경우 덮어쓰지 않음 (registerCastNamesFromNameMap 우선)
    if (!speakerNameNormalizationRegistry.has(normalizedName)) {
      speakerNameNormalizationRegistry.set(normalizedName, name);
    }
  });
};

// 🛡️ V520.21: CharacterMetadata에서 nameVariations을 사용하여 정규화 레지스트리 시드
// 🛡️ V520.21.1: 기존 항목 덮어쓰기 + 색상 캐시 클리어로 렌더링 타이밍 이슈 해결
const seedSpeakerNormalizationFromMetadata = (characterMetadata: CharacterMetadata[] | null | undefined): void => {
  if (!characterMetadata || characterMetadata.length === 0) return;
  
  // 색상 캐시 클리어 - 새 정규화 매핑이 적용되도록
  Object.keys(dialogueSpeakerColorCache).forEach(key => delete dialogueSpeakerColorCache[key]);
  
  for (const char of characterMetadata) {
    const canonicalName = char.displayName;
    if (!canonicalName) continue;
    
    // displayName 등록 (덮어쓰기 허용)
    speakerNameNormalizationRegistry.set(canonicalName.toLowerCase(), canonicalName);
    
    // nameVariations의 모든 변형 등록 (덮어쓰기 허용)
    if (char.nameVariations && char.nameVariations.length > 0) {
      for (const variation of char.nameVariations) {
        if (variation) {
          speakerNameNormalizationRegistry.set(variation.toLowerCase(), canonicalName);
        }
      }
    }
    
    // originalName도 등록 (덮어쓰기 허용)
    if (char.originalName) {
      speakerNameNormalizationRegistry.set(char.originalName.toLowerCase(), canonicalName);
    }
  }
};

// 🛡️ V541.9: 캐스팅 이름을 정규화 레지스트리에 등록 - Hydration 후 색상 일관성 보장
// nameMap: { "캐릭터1": "손예지", "캐릭터2": "이명복" }
// 캐스팅된 이름(손예지)을 원본 이름(캐릭터1)과 동일한 canonical name으로 매핑
const registerCastNamesFromNameMap = (nameMap: Record<string, string>): void => {
  if (!nameMap || Object.keys(nameMap).length === 0) return;
  
  // 색상 캐시 클리어 - 새 캐스팅 이름이 올바른 색상을 받도록
  Object.keys(dialogueSpeakerColorCache).forEach(key => delete dialogueSpeakerColorCache[key]);
  
  // nameMap의 각 항목: key = 원본 이름(캐릭터1), value = 캐스팅 이름(손예지)
  for (const [originalName, castName] of Object.entries(nameMap)) {
    if (!castName) continue;
    
    // 🔥 V541.9: 캐스팅 이름을 캐스팅 이름 자체를 canonical로 등록
    // 동일 인물의 캐스팅 이름끼리 같은 색상을 받도록 함
    const normalizedCast = castName.toLowerCase().trim();
    const normalizedOriginal = originalName.toLowerCase().trim();
    
    // 캐스팅 이름을 canonical name으로 설정
    if (!speakerNameNormalizationRegistry.has(normalizedCast)) {
      speakerNameNormalizationRegistry.set(normalizedCast, castName);
    }
    
    // 원본 이름도 캐스팅 이름과 같은 canonical로 매핑 (동일 인물 색상 일치)
    speakerNameNormalizationRegistry.set(normalizedOriginal, castName);
  }
};

const getDialogueSpeakerColor = (speakerName: string): string => {
  // 🛡️ V520.21: 정규화된 이름으로 색상 조회
  const normalizedName = normalizeSpeakerName(speakerName);
  if (dialogueSpeakerColorCache[normalizedName]) {
    return dialogueSpeakerColorCache[normalizedName];
  }
  const color = generateHSLAColorFromName(normalizedName);
  dialogueSpeakerColorCache[normalizedName] = color;
  return color;
};

// 🔥 V520.17: 역할 라벨 및 메타데이터 제거 유틸리티 함수 (CallNAskUnified와 완전 동기화)
const stripRoleLabelAndMetadata = (text: string): string => {
  if (!text) return '';
  
  let result = text;
  
  // 🛡️ V520.21: V520 화자 태그 보존 - sanitization 전에 플레이스홀더로 대체
  const v520Placeholders: string[] = [];
  const v520Pattern = /\[([^\]]{1,30})\]\s*(["\u201C\u201D])/g;
  result = result.replace(v520Pattern, (match, speaker, quote) => {
    const placeholder = `__V520_SPEAKER_${v520Placeholders.length}__${quote}`;
    v520Placeholders.push(speaker);
    return placeholder;
  });
  
  // 🔥 V520.7: ||| ###PERSONAS### 및 이후 모든 텍스트 완전 제거 (최우선 처리)
  const personasIndex = result.indexOf('###PERSONAS###');
  if (personasIndex !== -1) {
    const beforePersonas = result.substring(0, personasIndex);
    result = beforePersonas.replace(/\s*\|\|\|\s*$/, '').trim();
  }
  
  // 🎬 V520.20: "Scene N 시작 - 이전 장면에서..." 자동 생성 프롬프트 제거
  result = result.replace(/^Scene\s*\d+\s*시작\s*[-–—]\s*이전\s*장면에서[^\n]*\n*/gim, '');
  
  // 🛡️ V520.21: Sanitization 후 V520 화자 태그 복원
  result = result
    // 🔥 V520.14: 모든 NARRATOR 패턴 완벽 제거 (위치 무관, 최우선 처리)
    .replace(/\*?\*?⚖️?\s*_?_?NARRATOR_?_?\s*\*?\*?\s*/gi, '')
    .replace(/^\s*NARRATOR\s*$/gm, '')
    .replace(/^\s*\[?NARRATOR\]?\s*$/gm, '')
    .replace(/^NARRATOR\s+/gm, '')
    .replace(/\bNARRATOR\b\s*/g, '')
    // 🔥 V520.12: **[이름]** 볼드 대괄호 패턴 제거 (이름만 추출하지 않고 전체 제거)
    .replace(/^\*\*\[[^\]]+\]\*\*\s*/gm, '')
    // 🔥 V520.12: 줄 시작의 **이름** 역할 헤더 제거 (한글/영어 이름)
    .replace(/^\*\*[가-힣A-Za-z\s]+\*\*\s*/gm, '')
    // 🔥 V520.7: **⚖️ __NARRATOR__** 시작 패턴 완벽 제거
    .replace(/^\*\*⚖️\s*__NARRATOR__\s*\*\*\s*/gm, '')
    .replace(/^\*\*⚖️[^*]*\*\*\s*/gm, '')
    // V520.5: 기타 bold 역할 헤더 제거
    .replace(/^\*\*[⚖️\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵📖✍️🖊️]+\s*[^*\n]*\*\*\s*/gmu, '')
    .replace(/^\*\*[\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵]+\s*[\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵]*\s*[^*\n]+\*\*\s*/gmu, '')
    .replace(/^\[?[^:\[\]\n]+::[^:\[\]\n]+::[^:\[\]\n]*\]?\s*/gm, '')
    .replace(/\[([^\[\]]+)::([^\[\]]+)::([^\[\]]*)\]\s*/g, '')
    // V520.4: ||| 턴 구분자 제거 (줄 시작/끝/독립)
    .replace(/^\|\|\|\s*/gm, '')
    .replace(/\s*\|\|\|\s*$/gm, '')
    .replace(/\s*\|\|\|/g, '')
    .trim();
  
  // 🛡️ V520.21: V520 화자 태그 복원 - 플레이스홀더를 원래 [이름] 형식으로 되돌림
  v520Placeholders.forEach((speaker, idx) => {
    const placeholderPattern = new RegExp(`__V520_SPEAKER_${idx}__(["\u201C\u201D])`, 'g');
    result = result.replace(placeholderPattern, `[${speaker}] $1`);
  });
  
  return result;
};

// V165.1: 서술문에서 화자 이름 감지 (CallNAskUnified와 동일)
const extractSpeakerFromNarration = (narration: string): string | null => {
  const koreanPatterns = [
    /^([가-힣]{2,10})(?:은|는|이|가|의|도)\s/,
    /([가-힣]{2,10})(?:은|는|이|가).*(?:말했다|외쳤다|중얼거렸다|속삭였다|대답했다|소리쳤다|웃으며|울며)/,
  ];
  
  for (const pattern of koreanPatterns) {
    const match = narration.match(pattern);
    if (match) {
      return match[1];
    }
  }
  return null;
};

// 🛡️ V541.8: 메시지 콘텐츠 내 대사 개수 계산 (색상 인덱스 연속성용)
const countDialoguesInContent = (content: string): number => {
  if (!content) return 0;
  
  let cleanedContent = stripRoleLabelAndMetadata(content);
  cleanedContent = cleanedContent.replace(/""/g, '"');
  
  // V520 패턴 [이름] "대사" 체크
  const visualNarrativePattern = /\[[^\]]{1,30}\]\s*["\u201C\u201D]([^"\u201C\u201D\n]+)["\u201C\u201D]/g;
  const hasVisualNarrative = /\[[^\]]{1,30}\]\s*["\u201C\u201D]/.test(cleanedContent);
  
  if (hasVisualNarrative) {
    const matches = cleanedContent.match(visualNarrativePattern);
    return matches ? matches.length : 0;
  } else {
    // 일반 대사 패턴 (따옴표, 「」)
    const dialoguePattern = /([""][^""]+[""]|「[^」]+」)/g;
    const matches = cleanedContent.match(dialoguePattern);
    return matches ? matches.length : 0;
  }
};

// 🔥 V520.7: 웹소설 포맷 콘텐츠 렌더러 (CallNAskUnified와 완전 동기화)
interface WebNovelContentProps {
  content: string;
  speakerColor: string;
  narrationColor?: string;
  startingDialogueIndex?: number; // 🛡️ V541.8: 메시지 간 대사 인덱스 연속성 보장
}

const WebNovelContent = ({ 
  content, 
  speakerColor,
  narrationColor = '#cbd5e1',
  startingDialogueIndex = 0 // 🛡️ V541.8: 이전 메시지들의 대사 개수 누적값
}: WebNovelContentProps) => {
  if (!content) return null;
  
  let cleanedContent = stripRoleLabelAndMetadata(content);
  
  // 🔥 V646.10: STATE MACHINE FORMAT 파싱 - <<NARRATION>>과 <<DIALOGUE>> 블록 처리
  // AI가 상태 머신 형식으로 출력한 경우, 헤더를 제거하고 콘텐츠만 추출 (CallNAskUnified와 동일)
  const hasStateMachineFormat = /<<(NARRATION|DIALOGUE)>>/.test(cleanedContent);
  if (hasStateMachineFormat) {
    // 🛡️ V650.1: 첫 번째 태그 앞의 쓰레기 텍스트 제거 (AI가 잘못 출력한 경우 방어)
    // 예: "민수 <<NARRATION>> ..." → "<<NARRATION>> ..."
    cleanedContent = cleanedContent.replace(/^[^<]*(?=<<(NARRATION|DIALOGUE)>>)/, "");
    
    // 상태 블록 파싱: <<NARRATION>> 내용... <<DIALOGUE>> [화자] "대사" ...
    const blocks = cleanedContent.split(/<<(NARRATION|DIALOGUE)>>/g).filter(Boolean);
    let reconstructed = "";
    let lastBlockType: string | null = null;
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i].trim();
      if (block === "NARRATION" || block === "DIALOGUE") {
        // 상태 헤더 자체는 스킵 (다음 블록이 실제 콘텐츠)
        lastBlockType = block;
        continue;
      }
      // 🛡️ V650.1: NARRATION 블록 내 따옴표 문장은 잘못된 형식 - 제거
      // AI가 NARRATION 안에 대사를 넣은 경우 방어
      let cleanBlock = block;
      if (lastBlockType === "NARRATION") {
        // NARRATION 블록에서 "..."나 "..." 패턴 제거 (잘못된 대사)
        cleanBlock = block.replace(/^[""][^""]*[""]\s*/g, "").trim();
      }
      // 콘텐츠 블록 - 앞에 줄바꿈 추가하여 문단 분리
      if (reconstructed && cleanBlock) {
        reconstructed += "\n\n";
      }
      if (cleanBlock) {
        reconstructed += cleanBlock;
      }
    }
    cleanedContent = reconstructed.trim();
  }
  
  // 🛡️ V541.6: 이중 따옴표("") → 단일 따옴표(") 정규화
  // DB에서 [이름] ""대사"" 형식으로 저장된 경우 V520 패턴 매칭이 실패함
  // 이중 따옴표를 단일 따옴표로 변환하여 정규식이 정상 매칭되도록 함
  cleanedContent = cleanedContent.replace(/""/g, '"');
  
  // 전체를 감싸는 바깥 따옴표 제거
  if ((cleanedContent.startsWith('"') && cleanedContent.endsWith('"')) ||
      (cleanedContent.startsWith('"') && cleanedContent.endsWith('"'))) {
    cleanedContent = cleanedContent.slice(1, -1).trim();
  }
  
  const segments: { type: 'narration' | 'dialogue'; text: string; speaker?: string }[] = [];
  
  // 🛡️ V520.21: 화자 이름 변형 레지스트리에 등록 (색상 일관성 보장)
  registerSpeakerVariations(cleanedContent);
  
  // 🔥 V520.17: Visual Narrative 시스템 - [이름] "대사" 패턴 우선 처리 (CallNAskUnified와 완전 동기화)
  // 📖 V520.17: 곡선 따옴표("") 지원 추가 - LLM이 출력하는 Unicode 따옴표도 매칭
  // 🛡️ V520.21: 화자 이름은 30자 이하로 제한 - Scene 설명 [...] 과 구분
  // Unicode: " = \u201C (LEFT), " = \u201D (RIGHT), " = straight quote
  const hasVisualNarrative = /\[[^\]]{1,30}\]\s*["\u201C\u201D]/.test(cleanedContent);
  // 🔥 V520.17: 시작/끝 모두 직선/곡선 따옴표 허용 (CallNAskUnified 동일)
  // 🛡️ V520.21: 화자 이름 30자 제한으로 Scene 설명과 구분
  const visualNarrativePattern = /\[([^\]]{1,30})\]\s*["\u201C\u201D]([^"\u201C\u201D\n]+)["\u201C\u201D]/g;
  
  if (hasVisualNarrative) {
    let lastIndex = 0;
    let match;
    
    while ((match = visualNarrativePattern.exec(cleanedContent)) !== null) {
      // 대사 앞의 지문 추가
      const narrationBefore = cleanedContent.slice(lastIndex, match.index).trim();
      if (narrationBefore) {
        segments.push({ type: 'narration', text: narrationBefore });
      }
      
      // 🔥 V520.17: [이름] 태그 숨기고 대사만 표시, speaker로 색상 결정
      const speaker = match[1].trim();
      // 📖 V520.17: Unicode 곡선 따옴표로 통일 출력
      const dialogueText = `"${match[2]}"`;
      segments.push({
        type: 'dialogue',
        text: dialogueText,
        speaker: speaker
      });
      lastIndex = match.index + match[0].length;
    }
    
    // 마지막 대사 이후의 지문 추가
    const remainingNarration = cleanedContent.slice(lastIndex).trim();
    if (remainingNarration) {
      segments.push({ type: 'narration', text: remainingNarration });
    }
  } else {
    // 기존 로직: 줄바꿈 문단 우선 + 따옴표 패턴 폴백
    const paragraphs = cleanedContent.split(/\n\n+/).map(p => p.trim()).filter(p => p);
    
    if (paragraphs.length > 1) {
      paragraphs.forEach(paragraph => {
        const isDialogue = /^[""].*[""]$|^「.*」$/.test(paragraph.trim());
        if (isDialogue) {
          segments.push({ type: 'dialogue', text: paragraph });
        } else {
          const detectedSpeaker = extractSpeakerFromNarration(paragraph);
          segments.push({ type: 'narration', text: paragraph, speaker: detectedSpeaker || undefined });
        }
      });
    } else {
      const dialoguePattern = /([""][^""]+[""]|「[^」]+」)/g;
      let lastIndex = 0;
      let match;
      
      while ((match = dialoguePattern.exec(cleanedContent)) !== null) {
        if (match.index > lastIndex) {
          const narrationText = cleanedContent.slice(lastIndex, match.index).trim();
          if (narrationText) {
            const detectedSpeaker = extractSpeakerFromNarration(narrationText);
            segments.push({ type: 'narration', text: narrationText, speaker: detectedSpeaker || undefined });
          }
        }
        segments.push({ type: 'dialogue', text: match[0] });
        lastIndex = match.index + match[0].length;
      }
      
      if (lastIndex < cleanedContent.length) {
        const remainingText = cleanedContent.slice(lastIndex).trim();
        if (remainingText) {
          const detectedSpeaker = extractSpeakerFromNarration(remainingText);
          segments.push({ type: 'narration', text: remainingText, speaker: detectedSpeaker || undefined });
        }
      }
      
      if (segments.length === 0) {
        segments.push({ type: 'narration', text: cleanedContent });
      }
    }
  }
  
  // 🔥 V520.7: 화자별 색상 적용 - Visual Narrative speaker 우선
  // 🛡️ V541.7: 화자 감지는 바로 다음 대사에만 적용, 그 후 인덱스 기반 색상 사용
  // 🛡️ V541.8: startingDialogueIndex로 메시지 간 색상 연속성 보장
  let currentSpeaker: string | null = null;
  let dialogueIndex = startingDialogueIndex;
  const segmentsWithSpeaker = segments.map((segment) => {
    if (segment.type === 'narration') {
      const detectedSpeaker = segment.speaker || extractSpeakerFromNarration(segment.text);
      if (detectedSpeaker) {
        currentSpeaker = detectedSpeaker;
      }
      return { ...segment, speaker: null, dialogueIdx: -1 };
    } else {
      const thisDialogueIdx = dialogueIndex;
      dialogueIndex++;
      const resolvedSpeaker = segment.speaker || currentSpeaker;
      // 🛡️ V541.7: 대사 처리 후 화자 초기화 - 다음 대사는 새로 감지하거나 인덱스 기반 색상 사용
      currentSpeaker = null;
      return { ...segment, speaker: resolvedSpeaker, dialogueIdx: thisDialogueIdx };
    }
  });
  
  return (
    <div className={NOVEL_STYLE.webNovelContent}>
      {segmentsWithSpeaker.map((segment, idx) => {
        if (segment.type === 'dialogue') {
          // 🔥 V520.7: 화자 우선 색상 정책
          let dialogueColor: string;
          if (segment.speaker) {
            dialogueColor = getDialogueSpeakerColor(segment.speaker);
          } else {
            dialogueColor = DIALOGUE_SPEAKER_COLORS[segment.dialogueIdx % DIALOGUE_SPEAKER_COLORS.length];
          }
          return (
            <div 
              key={idx}
              className={NOVEL_STYLE.webNovelDialogue}
              style={{ color: dialogueColor }}
            >
              {segment.text}
            </div>
          );
        } else {
          return (
            <div 
              key={idx}
              className={NOVEL_STYLE.webNovelNarration}
              style={{ color: narrationColor }}
            >
              {segment.text}
            </div>
          );
        }
      })}
    </div>
  );
};

export default function SharePage() {
  const { shareId: rawShareId } = useParams<{ shareId: string }>();
  const isPendingMode = rawShareId === 'pending';
  const [resolvedShareId, setResolvedShareId] = useState<string | null>(null);
  const shareId = isPendingMode ? resolvedShareId : rawShareId;
  const [, navigate] = useLocation();
  const { t } = useTranslation('callnask');
  const [copied, setCopied] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [expandedSources, setExpandedSources] = useState<number | null>(null);

  const [pendingPreviewData, setPendingPreviewData] = useState<{
    shareId: string;
    title: string;
    genre: string;
    isAdult: boolean;
    openingPreview: string;
    isAnonymized: boolean;
    characterMetadata: any[] | null;
    authorNickname: string | null;
  } | null>(null);
  const [pendingError, setPendingError] = useState(false);

  useEffect(() => {
    if (!isPendingMode) return;
    const t0 = performance.now();
    console.log('[SHARE_PREVIEW][PENDING_MODE] building local preview');
    try {
      const raw = sessionStorage.getItem('pending_share_fanfic');
      if (!raw) {
        console.warn('[SHARE_PREVIEW][PENDING_MODE] no sessionStorage data, redirecting home');
        setPendingError(true);
        return;
      }
      const fanfic = JSON.parse(raw);
      sessionStorage.removeItem('pending_share_fanfic');

      let openingPreview = '';
      if (Array.isArray(fanfic.turns)) {
        for (const turn of fanfic.turns) {
          const role = turn.speaker || '';
          if (role === 'system') continue;
          const content = turn.rawContent || turn.content || '';
          const cleaned = content
            .replace(/<<(?:DIALOGUE|NARRATION|DESCRIPTION)>>/g, '')
            .replace(/\*\*⚖️\s*__NARRATOR__\*\*/g, '')
            .replace(/\[\{\{CHAR_[^}]*\}\}\]/g, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
          if (cleaned.length >= 80) {
            openingPreview = cleaned.substring(0, 1200);
            break;
          }
          if (!openingPreview && cleaned.length >= 10) {
            openingPreview = cleaned.substring(0, 1200);
          }
        }
      }

      let characterMetadata: any[] | null = null;
      if (fanfic.characters && fanfic.characters.length > 0) {
        characterMetadata = extractAllCharacterMetadata(fanfic.characters);
      }

      const localPreview = {
        shareId: 'pending',
        title: fanfic.title || '',
        genre: fanfic.genre || 'romance',
        isAdult: false,
        openingPreview,
        isAnonymized: !!characterMetadata && characterMetadata.length > 0,
        characterMetadata,
        authorNickname: null,
      };
      setPendingPreviewData(localPreview);
      console.log(`[SHARE_PREVIEW][PENDING_MODE] local preview built ms=${Math.round(performance.now() - t0)} opening=${openingPreview.length} chars=${characterMetadata?.length || 0}`);

      const createShareInBackground = async () => {
        const createT0 = Date.now();
        console.log('[SHARE_PREVIEW][CREATE_START]');
        try {
          let authorUuid = localStorage.getItem("summon_author_uuid_v2") ||
            localStorage.getItem("summon_author_uuid");
          if (!authorUuid) {
            authorUuid = crypto.randomUUID();
            localStorage.setItem("summon_author_uuid_v2", authorUuid);
          }

          const messages = (fanfic.turns || []).map((turn: any, idx: number) => ({
            id: idx,
            content: turn.rawContent || turn.content,
            senderName: turn.speaker,
            createdAt: new Date().toISOString(),
          }));

          const response = await fetch("/api/share", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: fanfic.title,
              messages,
              speakerChips: fanfic.characters,
              metadata: {
                genre: fanfic.genre,
                scenarioFields: fanfic.scenarioFields,
                sceneCount: fanfic.sceneCount || 1,
                totalTurns: fanfic.totalTurns || messages.length,
              },
              createdBy: "guest",
              authorId: authorUuid,
              lang: resolveLang(),
              characterMetadata,
            }),
          });

          if (!response.ok) throw new Error('Share creation failed');
          const data = await response.json();
          const ms = Date.now() - createT0;
          console.log(`[SHARE_PREVIEW][CREATE_OK] ms=${ms} shareId=${data.shareId}`);
          setResolvedShareId(data.shareId);
          navigate(`/share/${data.shareId}`, { replace: true });
        } catch (err) {
          console.error(`[SHARE_PREVIEW][CREATE_ERR] ms=${Date.now() - createT0}`, err);
          setPendingError(true);
        }
      };
      createShareInBackground();
    } catch (err) {
      console.warn('[SHARE_PREVIEW][PENDING_MODE_ERR]', err);
      setPendingError(true);
    }
  }, [isPendingMode, navigate]);
  
  // 🌐 V533: 언어 설정 가져오기 (localStorage 우선, 없으면 브라우저 언어 감지)
  const getUserCountry = (): CountryCode => {
    if (typeof window === 'undefined') return 'us';
    const stored = localStorage.getItem('selectedCountry');
    if (stored && stored in SHARE_LANG_MAP) return stored as CountryCode;
    // 브라우저 언어 감지
    const browserLang = navigator.language?.toLowerCase() || '';
    if (browserLang.startsWith('ko')) return 'kr';
    if (browserLang.startsWith('ja')) return 'jp';
    if (browserLang.startsWith('zh')) return 'cn';
    if (browserLang.startsWith('es')) return 'es';
    if (browserLang.startsWith('pt')) return 'pt';
    if (browserLang.startsWith('th')) return 'th';
    if (browserLang.startsWith('hi')) return 'in';
    if (browserLang.startsWith('ru')) return 'ru';
    if (browserLang.startsWith('fil') || browserLang.startsWith('tl')) return 'ph';
    return 'us';
  };
  const userCountry = getUserCountry();
  const langKey = SHARE_LANG_MAP[userCountry] || 'en';
  const pageT = SHARE_PAGE_TRANSLATIONS[langKey] || SHARE_PAGE_TRANSLATIONS['en'];
  const disclaimerContent = useMemo(() => getDisclaimerContent(userCountry), [userCountry]);
  
  // ❤️ V2.0: 좋아요 상태
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [viewCount, setViewCount] = useState(0);
  const visitorUuidRef = useRef<string | null>(null);
  const viewTrackedRef = useRef(false);
  const queryClient = useQueryClient();
  
  // 🚀 GA4: Reader Journey 추적용 refs
  const pageOpenTimeRef = useRef<number>(Date.now());
  const storyFinishedRef = useRef(false);
  const referrerIdRef = useRef<string | null>(null);
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlT = Number(params.get("t") || 0);
    const from = params.get("from");
    const now = Date.now();
    const clickToEntry = urlT ? (now - urlT) : null;
    if (clickToEntry !== null) {
      console.log(`[SHARE][CLICK_TO_ENTRY] ms=${clickToEntry} shareId=${shareId}`);
    }
    if (from === "home" && urlT) {
      console.log(`[SHARE][ENTRY_FROM_HOME] ms=${now - urlT} shareId=${shareId} clickT=${urlT} entryT=${now}`);
    }
    if (from === "previewModal" && urlT) {
      console.log(`[SHARE_PREVIEW][CLICK_TO_ENTRY] ms=${now - urlT} from=previewModal shareId=${shareId || 'pending'}`);
    }
    const navEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const navType = navEntry?.type ?? "unknown";
    const referrer = document.referrer || "none";
    console.log(`[SHARE][NAV_TYPE] type=${navType} referrer=${referrer}`);
    console.log("[SHARE][BOOT] SharePage v=20260211-6");
    console.log(`[CAST][LOAD] start shareId=${shareId}`);
  }, []);

  const [castingComplete, setCastingComplete] = useState(false);

  const { data: previewData, isLoading: isPreviewLoading } = useQuery<{
    shareId: string;
    title: string;
    genre: string;
    isAdult: boolean;
    openingPreview: string;
    isAnonymized: boolean;
    characterMetadata: any[] | null;
    authorNickname: string | null;
  }>({
    queryKey: ['/api/share', shareId, 'preview'],
    queryFn: async () => {
      const t0 = performance.now();
      const storedUuid = localStorage.getItem('summon_author_uuid_v2') || localStorage.getItem('summon_author_uuid');
      const url = storedUuid
        ? `/api/share/${shareId}/preview?visitorUuid=${storedUuid}`
        : `/api/share/${shareId}/preview`;
      const resp = await fetch(url);
      if (!resp.ok) {
        const err = await resp.json();
        if (err.isPrivate) { setIsPrivate(true); }
        throw new Error(err.message || 'Preview load failed');
      }
      const data = await resp.json();
      const ms = Math.round(performance.now() - t0);
      console.log(`[CAST][LOAD] preview_ok ms=${ms} len=${(data.openingPreview||'').length} charMeta=${(data.characterMetadata||[]).length}`);
      return data;
    },
    enabled: !!shareId,
    staleTime: Infinity,
  });

  const effectivePreviewData = previewData || pendingPreviewData;

  // 🚀 GA4: 페이지 로드시 referrer_id 추출
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    referrerIdRef.current = urlParams.get('ref');
  }, []);
  
  // V165.1: 화자별 색상 매핑 (ref 사용으로 React 규칙 준수)
  const speakerColorMapRef = useRef<Record<string, string>>({});
  const colorIndexRef = useRef(0);
  
  const getSpeakerColor = (speakerName: string): string => {
    if (!speakerColorMapRef.current[speakerName]) {
      speakerColorMapRef.current[speakerName] = DIALOGUE_SPEAKER_COLORS[colorIndexRef.current % DIALOGUE_SPEAKER_COLORS.length];
      colorIndexRef.current++;
    }
    return speakerColorMapRef.current[speakerName];
  };

  // V260: 비공개 콘텐츠 상태
  const [isPrivate, setIsPrivate] = useState(false);
  
  // 📜 V530: Disclaimer Modal
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  
  // 🚨 Report Modal
  const [showReportModal, setShowReportModal] = useState(false);
  
  // 🛡️ V537: 소환 브릿지 상태
  const [showSummonBridge, setShowSummonBridge] = useState(false);
  const [hydratedNameMap, setHydratedNameMap] = useState<Record<string, string> | null>(null);
  const [hydratedMessages, setHydratedMessages] = useState<SharedMessage[] | null>(null);
  const [hydratedMetadata, setHydratedMetadata] = useState<any>(null);
  
  const needsCasting = effectivePreviewData?.isAnonymized && effectivePreviewData?.characterMetadata && effectivePreviewData.characterMetadata.length > 0;
  const heavyEnabled = !!shareId && !!effectivePreviewData && (!needsCasting || castingComplete);
  const heavyFetchStartRef = useRef<number>(0);

  const { data: sharedData, isLoading, error } = useQuery<SnapshotData>({
    queryKey: ['/api/share', shareId],
    queryFn: async () => {
      const fetchStart = performance.now();
      heavyFetchStartRef.current = fetchStart;
      console.log(`[CAST][LOAD] heavy_start shareId=${shareId}`);
      const storedUuid = localStorage.getItem('summon_author_uuid_v2') || localStorage.getItem('summon_author_uuid');
      const url = storedUuid 
        ? `/api/share/${shareId}?visitorUuid=${storedUuid}`
        : `/api/share/${shareId}`;
      
      console.error("[SHAREPAGE:API_FETCH]", { url, shareId, ts: Date.now() });
      
      const response = await fetch(url);
      
      console.error("[SHAREPAGE:API_RESPONSE]", { 
        status: response.status, 
        ok: response.ok,
        shareId,
        ts: Date.now() 
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        if (errorData.isPrivate) {
          setIsPrivate(true);
          throw new Error(errorData.message);
        }
        throw new Error(errorData.message || t('sharePage.loadError'));
      }
      const data = await response.json();
      const fetchMs = Math.round(performance.now() - fetchStart);
      const sizeEstimate = JSON.stringify(data).length;
      console.log(`[SHARE][LOAD] fetched ms=${fetchMs} size=${sizeEstimate} messages=${(data.messages || []).length}`);
      return data;
    },
    enabled: heavyEnabled,
  });

  useEffect(() => {
    if (sharedData && !isLoading && heavyFetchStartRef.current > 0) {
      const ms = Math.round(performance.now() - heavyFetchStartRef.current);
      console.log(`[CAST][LOAD] heavy_ok ms=${ms} messages=${(sharedData.messages||[]).length}`);
      heavyFetchStartRef.current = 0;
    }
  }, [sharedData, isLoading]);

  const [allMessagesReady, setAllMessagesReady] = useState(false);

  // 🛡️ V537: hydrate된 메시지가 있으면 사용, 없으면 원본 사용
  const allMessages = hydratedMessages || sharedData?.messages || [];
  const INITIAL_RENDER_COUNT = 3;
  const messages = allMessagesReady ? allMessages : allMessages.slice(0, INITIAL_RENDER_COUNT);

  useEffect(() => {
    if (allMessages.length > INITIAL_RENDER_COUNT && !allMessagesReady) {
      const id = requestAnimationFrame(() => {
        setTimeout(() => {
          setAllMessagesReady(true);
          console.log(`[SHARE][RENDER] all_messages_ready count=${allMessages.length} ms=${Math.round(performance.now())}`);
        }, 0);
      });
      return () => cancelAnimationFrame(id);
    } else if (allMessages.length <= INITIAL_RENDER_COUNT && allMessages.length > 0) {
      setAllMessagesReady(true);
    }
  }, [allMessages.length, allMessagesReady]);
  
  // 🎬 V165.4: 웹소설 포맷 여부 감지 (metadata + 백업 감지)
  // 🛡️ V537: hydrate된 metadata 우선 사용
  const activeMetadata = hydratedMetadata || sharedData?.metadata;
  
  const isWebNovelFormat = useMemo(() => {
    // 1. metadata에서 직접 확인 (V165.4: boolean/string 모두 처리)
    const isWebNovelFlag = activeMetadata?.isWebNovel;
    if (isWebNovelFlag === true || isWebNovelFlag === 'true') return true;
    
    // 2. genre 값 확인 (한글/영문 모두 지원, optional chaining으로 안전하게)
    // 🛡️ V520.22: 모든 크리에이티브 장르를 웹소설 포맷으로 인식 (CallNAskUnified와 동기화)
    const genreRaw = activeMetadata?.genre;
    const genre = genreRaw ? String(genreRaw).toLowerCase() : '';
    const CREATIVE_GENRES = [
      'romance', 'possession', 'regression', 'office', 'fantasy', 
      'comedy', 'fanfic', 'school', 'other',
      // 한글 장르명
      '로맨스', '빙의', '회귀', '오피스', '판타지', 
      '코미디', '팬픽', '학원', '기타'
    ];
    if (CREATIVE_GENRES.includes(genre)) {
      return true;
    }
    
    // 3. 백업 감지: 메시지 콘텐츠 패턴 분석 (기존 공유에도 적용)
    // - 대사 패턴 (따옴표, 「」)과 지문이 혼합된 형식
    // - [TIME], [LOCATION] 등의 메타데이터 태그
    if (allMessages.length > 0) {
      const hasWebNovelPatterns = allMessages.some(msg => {
        const content = msg.content || '';
        // 따옴표로 감싼 대사 패턴
        const hasDialogueQuotes = /[""].*[""]|「.*」/.test(content);
        // 서술문 패턴 (한국어 서술체)
        const hasNarration = /[가-힣]+(은|는|이|가|을|를)/.test(content) && 
                            /[.다했였겠]\.?\s*$/.test(content);
        // 시나리오 메타데이터 태그
        const hasSceneTags = /\[TIME\]|\[LOCATION\]|\[SCENE\]/.test(content);
        
        return (hasDialogueQuotes && hasNarration) || hasSceneTags;
      });
      
      // 최소 3개 이상의 메시지가 웹소설 패턴을 가지면 웹소설로 간주
      const patternMatchCount = allMessages.filter(msg => {
        const content = msg.content || '';
        return /[""].*[""]|「.*」/.test(content) || /\[TIME\]|\[LOCATION\]/.test(content);
      }).length;
      
      if (patternMatchCount >= 3 || hasWebNovelPatterns) return true;
    }
    
    return false;
  }, [activeMetadata, allMessages]);

  // 🔓 V654.2: 1차 핫픽스 - SharePage 진입 시 강제 스크롤 언락
  const shareWrapperRef = useRef<HTMLDivElement>(null);
  const [mountTimestamp] = useState(() => Date.now());
  
  // 🔍 V654.5: SharePage 마운트 + 스크롤 컨테이너 진단 (전략 A: wrapper 기반)
  useLayoutEffect(() => {
    console.error("[SHAREPAGE:ENTRY]", { 
      href: window.location.href, 
      shareId,
      ts: Date.now() 
    });
    
    hardUnlockDocumentScroll("SHAREPAGE:ENTRY");
  }, [shareId]);

  useEffect(() => {
    if (effectivePreviewData && !isPreviewLoading) {
      console.log(`[CAST][RENDER] first_paint ms=${Date.now() - mountTimestamp} shareId=${shareId}`);
    }
  }, [effectivePreviewData, isPreviewLoading, mountTimestamp, shareId]);
  
  // 🔍 V654.5: 500ms 후 wrapper 스크롤 검증 (콘텐츠 로드 후)
  useEffect(() => {
    const verifyScroll = () => {
      const wrapper = shareWrapperRef.current;
      if (!wrapper) {
        console.error("[SHAREPAGE:SCROLL_VERIFY] wrapper not mounted");
        return;
      }
      
      const wrapperStyle = getComputedStyle(wrapper);
      const canScroll = wrapper.scrollHeight > wrapper.clientHeight;
      
      console.error("[SHAREPAGE:SCROLL_VERIFY]", {
        canScroll,
        wrapperScrollHeight: wrapper.scrollHeight,
        wrapperClientHeight: wrapper.clientHeight,
        wrapperScrollTop: wrapper.scrollTop,
        wrapperOverflowY: wrapperStyle.overflowY,
        wrapperHeight: wrapperStyle.height,
        docScrollHeight: document.documentElement.scrollHeight,
        docClientHeight: document.documentElement.clientHeight,
      });
    };
    
    // 500ms 후 검증 (콘텐츠 렌더링 완료 후)
    const t = window.setTimeout(verifyScroll, 500);
    return () => clearTimeout(t);
  }, [sharedData]);
  
  // 🔧 V654.5: iOS 터치 스크롤 지원 - WebkitOverflowScrolling
  useEffect(() => {
    const wrapper = shareWrapperRef.current;
    if (wrapper) {
      // iOS 부드러운 스크롤 지원
      (wrapper.style as unknown as Record<string, string>).webkitOverflowScrolling = 'touch';
    }
  }, []);
  
  // 🚀 GA4: reader_finished_story 스크롤 + IntersectionObserver 추적 (모바일 robust)
  const storyEndRef = useRef<HTMLDivElement>(null);
  
  const fireReaderFinishedEvent = (scrollDepth: number, trigger: 'scroll' | 'intersection') => {
    if (storyFinishedRef.current) return;
    storyFinishedRef.current = true;
    
    if ((window as any).gtag) {
      const timeToFinish = Math.round((Date.now() - pageOpenTimeRef.current) / 1000);
      (window as any).gtag('event', 'reader_finished_story', {
        'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
        'story_id': shareId || 'unknown',
        'referrer_id': referrerIdRef.current,
        'time_to_finish': timeToFinish,
        'scroll_depth': scrollDepth,
        'trigger': trigger
      });
      console.log(`✅ [GA4] reader_finished_story: ${timeToFinish}s, depth=${scrollDepth}%, trigger=${trigger}`);
    }
  };
  
  useEffect(() => {
    // 방법 1: 스크롤 백분율 기반
    const handleScroll = () => {
      if (storyFinishedRef.current) return;
      
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = window.scrollY;
      const clientHeight = window.innerHeight;
      const scrollDepth = Math.round((scrollTop + clientHeight) / scrollHeight * 100);
      
      if (scrollDepth >= 90) {
        fireReaderFinishedEvent(scrollDepth, 'scroll');
      }
    };
    
    // 방법 2: IntersectionObserver로 마지막 요소가 화면에 보이면 트리거 (모바일 robust)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !storyFinishedRef.current) {
            const scrollHeight = document.documentElement.scrollHeight;
            const scrollTop = window.scrollY;
            const clientHeight = window.innerHeight;
            const scrollDepth = Math.round((scrollTop + clientHeight) / scrollHeight * 100);
            fireReaderFinishedEvent(scrollDepth, 'intersection');
          }
        });
      },
      { threshold: 0.5 }
    );
    
    if (storyEndRef.current) {
      observer.observe(storyEndRef.current);
    }
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      observer.disconnect();
    };
  }, [shareId]);
  
  // ❤️ V2.0: sharedData에서 초기 값 동기화
  useEffect(() => {
    if (sharedData) {
      setViewCount(sharedData.viewCount || 0);
      setLikeCount((sharedData as any).likeCount || 0);
    }
  }, [sharedData]);
  
  // ❤️ V2.0: 조회수 기록 (중복 방지 + 작가 자가조회 제외)
  useEffect(() => {
    if (!shareId || !sharedData || viewTrackedRef.current) return;
    
    const trackView = async () => {
      try {
        const uuid = ensureAuthorUuid();
        visitorUuidRef.current = uuid;
        viewTrackedRef.current = true;
        
        const response = await fetch(`/api/share/${shareId}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visitorUuid: uuid }),
        });
        
        if (response.ok) {
          const result = await response.json();
          if (result.counted) {
            setViewCount(prev => prev + 1);
          }
        }
        
        // 좋아요 상태 확인
        const statusResponse = await fetch(`/api/share/${shareId}/reaction-status?visitorUuid=${uuid}`);
        if (statusResponse.ok) {
          const status = await statusResponse.json();
          setIsLiked(status.isLiked);
        }
      } catch (err) {
        console.error('[SharePage] 조회수 기록 실패:', err);
      }
    };
    
    trackView();
  }, [shareId, sharedData]);
  
  // 🛡️ V537.1: 익명화 패턴 자동 감지 및 동적 메타데이터 생성
  const detectedCharacterMetadata = useMemo(() => {
    if (!sharedData?.messages) return null;
    
    // 모든 메시지에서 {{CHAR_N}} 패턴 추출
    const allContent = sharedData.messages.map((m: SharedMessage) => m.content || '').join('\n');
    const charPattern = /\{\{CHAR_(\d+)\}\}/g;
    const foundChars = new Set<number>();
    let match;
    while ((match = charPattern.exec(allContent)) !== null) {
      foundChars.add(parseInt(match[1], 10));
    }
    
    if (foundChars.size === 0) return null;
    
    // 동적 characterMetadata 생성
    return Array.from(foundChars).sort((a, b) => a - b).map(n => ({
      charKey: `CHAR_${n}`,
      originalName: `캐릭터 ${n}`, // V537.1: 원본 이름 (플레이스홀더)
      displayName: `캐릭터 ${n}`,
      gender: 'unknown' as const,
      ageGroup: 'unknown' as const,
      occupation: 'unknown' as const,
    })) as CharacterMetadata[];
  }, [sharedData?.messages]);
  
  // 🛡️ V537.1: 실제 사용할 characterMetadata 결정 (서버 우선, 없으면 자동 감지)
  // V645: 로드된 메타데이터에 특별 캐릭터 플래그가 없으면 다시 감지
  // V680: 개별 멤버로 확장된 K-POP 그룹 메타데이터를 그룹 단위로 재구성
  const effectiveCharacterMetadata = useMemo(() => {
    const baseMetadata = (sharedData?.characterMetadata as CharacterMetadata[] | null) || detectedCharacterMetadata;
    if (!baseMetadata) return null;
    
    // V680: Phase 1 - 개별 멤버를 그룹 단위로 병합
    const groupedMetadata: CharacterMetadata[] = [];
    const processedIndices = new Set<number>();
    
    for (let i = 0; i < baseMetadata.length; i++) {
      if (processedIndices.has(i)) continue;
      const char = baseMetadata[i];
      
      if (char.isGroup && char.usedMembers && char.usedMembers.length > 0) {
        groupedMetadata.push(char);
        processedIndices.add(i);
        continue;
      }
      
      const isSelfInsert = char.isSelfInsert || char.displayName === '나' || char.displayName.toLowerCase() === 'me';
      if (isSelfInsert) {
        groupedMetadata.push({ ...char, isSelfInsert: true });
        processedIndices.add(i);
        continue;
      }
      
      if (isKpopGroupName(char.displayName)) {
        const members = getGroupMembers(char.displayName);
        groupedMetadata.push({
          ...char,
          isGroup: true,
          groupName: char.displayName,
          usedMembers: members?.slice(0, MAX_STORY_MEMBERS).map(m => ({
            name: m.name, gender: m.gender, position: m.position,
          })),
        });
        processedIndices.add(i);
        continue;
      }
      
      const memberLookup = findGroupByMemberName(char.displayName);
      if (memberLookup && !char.isGroup) {
        const { group } = memberLookup;
        const sameGroupIndices = [i];
        for (let j = i + 1; j < baseMetadata.length; j++) {
          if (processedIndices.has(j)) continue;
          const otherLookup = findGroupByMemberName(baseMetadata[j].displayName);
          if (otherLookup && otherLookup.group.name === group.name) {
            sameGroupIndices.push(j);
          }
        }
        
        if (sameGroupIndices.length >= 2) {
          const collectedMembers = sameGroupIndices.map(idx => {
            const ml = findGroupByMemberName(baseMetadata[idx].displayName);
            return ml ? {
              name: ml.member.name,
              gender: ml.member.gender as "male" | "female" | "other" | "unknown",
              position: ml.member.position,
              charKey: baseMetadata[idx].charKey,
            } : null;
          }).filter((m): m is NonNullable<typeof m> => m !== null);
          
          groupedMetadata.push({
            ...char,
            charKey: char.charKey,
            originalName: group.name,
            displayName: group.nameEn || group.name,
            isGroup: true,
            groupName: group.name,
            gender: group.gender as any,
            usedMembers: collectedMembers,
          });
          sameGroupIndices.forEach(idx => processedIndices.add(idx));
          continue;
        }
      }
      
      groupedMetadata.push(char);
      processedIndices.add(i);
    }
    
    return groupedMetadata;
  }, [sharedData?.characterMetadata, detectedCharacterMetadata]);

  // 🛡️ V520.21.2: useMemo를 사용하여 렌더링 전에 정규화 레지스트리 시드
  // useMemo는 렌더링 전에 동기적으로 실행되므로 첫 렌더링에서도 올바른 색상 보장
  const speakerNormalizationSeeded = useMemo(() => {
    if (effectiveCharacterMetadata && effectiveCharacterMetadata.length > 0) {
      seedSpeakerNormalizationFromMetadata(effectiveCharacterMetadata);
      return true;
    }
    return false;
  }, [effectiveCharacterMetadata]);
  
  // 🛡️ V537: 익명화된 콘텐츠면 소환 브릿지 표시 - preview 데이터로 즉시 판단
  useEffect(() => {
    if (hydratedNameMap) return;

    if (effectivePreviewData) {
      const hasPreviewMeta = effectivePreviewData.characterMetadata && 
        Array.isArray(effectivePreviewData.characterMetadata) && 
        effectivePreviewData.characterMetadata.length > 0;
      if (effectivePreviewData.isAnonymized && hasPreviewMeta) {
        setShowSummonBridge(true);
        return;
      }
    }

    if (!sharedData) return;
    const hasServerMetadata = sharedData.characterMetadata && 
      Array.isArray(sharedData.characterMetadata) && 
      sharedData.characterMetadata.length > 0;
    const hasDetectedPattern = detectedCharacterMetadata && detectedCharacterMetadata.length > 0;
    if ((sharedData.isAnonymized && hasServerMetadata) || hasDetectedPattern) {
      setShowSummonBridge(true);
    }
  }, [effectivePreviewData, sharedData, hydratedNameMap, detectedCharacterMetadata]);
  
  const pendingNameMapRef = useRef<Record<string, string> | null>(null);

  useEffect(() => {
    if (pendingNameMapRef.current && sharedData?.messages) {
      const nm = pendingNameMapRef.current;
      pendingNameMapRef.current = null;
      applyHydration(nm);
    }
  }, [sharedData]);

  const applyHydration = (nameMap: Record<string, string>) => {
    if (!sharedData?.messages) {
      pendingNameMapRef.current = nameMap;
      return;
    }
    
    // V680: 개별 멤버에서 복원된 그룹의 경우, nameMap을 멤버별 charKey로 확장
    if (effectiveCharacterMetadata) {
      const expandedNameMap = { ...nameMap };
      for (const char of effectiveCharacterMetadata) {
        if (char.isGroup && char.usedMembers && expandedNameMap[char.charKey]) {
          const newGroupInput = expandedNameMap[char.charKey];
          const hasOriginalCharKeys = char.usedMembers.some(m => m.charKey);
          if (hasOriginalCharKeys) {
            const memberMapping = mapMembersToNewGroup(char.usedMembers, newGroupInput);
            for (const member of char.usedMembers) {
              if (member.charKey && member.charKey !== char.charKey) {
                const newName = memberMapping[member.name];
                if (newName) {
                  expandedNameMap[member.charKey] = newName;
                }
              }
            }
            const firstMemberName = char.usedMembers[0]?.name;
            if (firstMemberName && memberMapping[firstMemberName]) {
              expandedNameMap[char.charKey] = memberMapping[firstMemberName];
            }
          }
        }
      }
      Object.assign(nameMap, expandedNameMap);
    }
    
    let hydrated: SharedMessage[];
    
    // V541.2: 익명화된 스냅샷인데 storyTemplate이 없으면 hydration 중단
    if (sharedData.isAnonymized && !sharedData.storyTemplate) {
      console.warn('[V541.2] 익명화된 스냅샷이지만 storyTemplate 누락 - 원본 표시');
      setHydratedMessages(null);
      setShowSummonBridge(false);
      return;
    }
    
    // V645: 특별 캐릭터 확인 (나, 그룹)
    const hasSpecialChars = effectiveCharacterMetadata?.some(
      (char: CharacterMetadata) => char.isSelfInsert || char.isGroup
    );
    
    // V541.2: storyTemplate이 있으면 구조화된 템플릿에서 hydrate
    if (sharedData.storyTemplate && sharedData.isAnonymized) {
      // 구조화된 형식 파싱: [MSG_IDX]sender:::content\n---MSG_SEP---\n...
      const msgParts = sharedData.storyTemplate.split('\n---MSG_SEP---\n');
      
      hydrated = sharedData.messages.map((msg: SharedMessage, idx: number) => {
        // 해당 인덱스의 익명화된 파트 찾기
        const part = msgParts.find(p => p.startsWith(`[MSG_${idx}]`));
        if (part) {
          // [MSG_IDX]sender:::content 형식 파싱
          const match = part.match(/^\[MSG_\d+\](.*):::(.*)$/s);
          if (match) {
            const anonymizedSender = match[1];
            const anonymizedContent = match[2];
            // V645: 특별 캐릭터가 있으면 hydrateStoryWithSpecialHandling 사용
            let hydratedContent: string;
            let hydratedSender: string | null;
            
            if (hasSpecialChars && effectiveCharacterMetadata) {
              hydratedContent = hydrateStoryWithSpecialHandling(anonymizedContent, effectiveCharacterMetadata, nameMap);
              hydratedSender = anonymizedSender 
                ? hydrateStoryWithSpecialHandling(anonymizedSender, effectiveCharacterMetadata, nameMap) 
                : (msg.senderName ?? null);
            } else {
              hydratedContent = hydrateStoryTemplate(anonymizedContent, nameMap);
              hydratedSender = anonymizedSender ? hydrateStoryTemplate(anonymizedSender, nameMap) : (msg.senderName ?? null);
            }
            
            return {
              ...msg,
              content: hydratedContent,
              senderName: hydratedSender || msg.senderName,
            };
          }
        }
        // 🛡️ V541.5: 파싱 실패 시 simple hydration fallback 적용
        // storyTemplate 포맷이 [MSG_IDX]:::가 아닌 경우에도 {{CHAR_N}} 치환
        console.log(`[V541.5] 메시지 ${idx} 구조화 파싱 실패 - simple hydration fallback 적용`);
        
        // V645: 특별 캐릭터 처리
        if (hasSpecialChars && effectiveCharacterMetadata) {
          return {
            ...msg,
            content: hydrateStoryWithSpecialHandling(msg.content, effectiveCharacterMetadata, nameMap),
            senderName: msg.senderName 
              ? hydrateStoryWithSpecialHandling(msg.senderName, effectiveCharacterMetadata, nameMap) 
              : msg.senderName,
          };
        }
        
        return {
          ...msg,
          content: hydrateStoryTemplate(msg.content, nameMap),
          senderName: msg.senderName ? hydrateStoryTemplate(msg.senderName, nameMap) : msg.senderName,
        };
      });
    } else {
      // 레거시: 익명화 안 된 스냅샷 - 원본 그대로 사용 (hydration 시도 안 함)
      hydrated = sharedData.messages;
    }
    
    // 🛡️ V541.2: metadata 처리
    let newMetadata = sharedData.metadata;
    if (sharedData.metadata) {
      newMetadata = { ...sharedData.metadata };
      
      // V648 + V651: 제목 hydrate - rawTitle 우선 ({{CHAR_N}} placeholders), 없으면 anonymizedTitle, 그 다음 sharedData.title
      // V645: 특별 캐릭터가 있으면 hydrateStoryWithSpecialHandling 사용
      // V651: rawTitle에 {{CHAR_N}} 플레이스홀더가 없으면 스토리 템플릿 치환으로 폴백
      if (newMetadata.rawTitle) {
        // V651: Check if rawTitle actually has {{CHAR_N}} placeholders
        const titleHasPlaceholders = /\{\{CHAR_\d+\}\}/.test(newMetadata.rawTitle);
        
        if (titleHasPlaceholders) {
          // V648: rawTitle has {{CHAR_N}} placeholders - replace with character names using stored order
          let hydratedRawTitle = newMetadata.rawTitle;
          // Use rawTitleCharacters if available (correct order), otherwise fall back to nameMap keys
          const originalCharOrder: string[] = newMetadata.rawTitleCharacters || Object.keys(nameMap);
          for (let i = 0; i < originalCharOrder.length; i++) {
            const originalCharName = originalCharOrder[i];
            const placeholder = `{{CHAR_${i + 1}}}`;
            // Get the reader's chosen name from nameMap using original character as key
            const readerName = nameMap[originalCharName] || originalCharName;
            hydratedRawTitle = hydratedRawTitle.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), readerName);
          }
          newMetadata.hydratedTitle = hydratedRawTitle;
        } else {
          // V651: rawTitle에 플레이스홀더 없음 - storyTemplate 방식으로 치환 시도 (영어 이름 등 대체)
          console.warn(`[⚠️ V651] rawTitle without placeholders, applying storyTemplate hydration: ${newMetadata.rawTitle}`);
          newMetadata.hydratedTitle = hasSpecialChars && effectiveCharacterMetadata
            ? hydrateStoryWithSpecialHandling(newMetadata.rawTitle, effectiveCharacterMetadata, nameMap)
            : hydrateStoryTemplate(newMetadata.rawTitle, nameMap);
        }
      } else if (newMetadata.anonymizedTitle) {
        newMetadata.hydratedTitle = hasSpecialChars && effectiveCharacterMetadata
          ? hydrateStoryWithSpecialHandling(newMetadata.anonymizedTitle, effectiveCharacterMetadata, nameMap)
          : hydrateStoryTemplate(newMetadata.anonymizedTitle, nameMap);
      } else if (sharedData.title) {
        // 원본 제목에도 캐스팅 적용 (캐릭터 이름이 포함된 경우)
        newMetadata.hydratedTitle = hasSpecialChars && effectiveCharacterMetadata
          ? hydrateStoryWithSpecialHandling(sharedData.title, effectiveCharacterMetadata, nameMap)
          : hydrateStoryTemplate(sharedData.title, nameMap);
      }
      
      // scenarioContext.characters hydrate (캐릭터 표시용)
      if (newMetadata.scenarioContext?.characters) {
        newMetadata.scenarioContext = {
          ...newMetadata.scenarioContext,
          characters: newMetadata.scenarioContext.characters.map((char: string) => {
            return hasSpecialChars && effectiveCharacterMetadata
              ? hydrateStoryWithSpecialHandling(char, effectiveCharacterMetadata, nameMap)
              : hydrateStoryTemplate(char, nameMap);
          }),
        };
      }
      
      // storyTemplate hydrate (전체 스토리 텍스트)
      if (sharedData.storyTemplate) {
        newMetadata.hydratedStoryTemplate = hasSpecialChars && effectiveCharacterMetadata
          ? hydrateStoryWithSpecialHandling(sharedData.storyTemplate, effectiveCharacterMetadata, nameMap)
          : hydrateStoryTemplate(sharedData.storyTemplate, nameMap);
      }
    }
    
    // 🛡️ V541.9: 캐스팅 이름을 정규화 레지스트리에 등록 - 색상 일관성 보장
    // 이 호출로 hydrate된 콘텐츠의 캐스팅 이름이 올바른 색상을 받음
    registerCastNamesFromNameMap(nameMap);
    
    setHydratedMessages(hydrated);
    setHydratedMetadata(newMetadata);
    setHydratedNameMap(nameMap);
    setShowSummonBridge(false);
  };

  const handleSummonComplete = (nameMap: Record<string, string>) => {
    applyHydration(nameMap);
  };
  
  // ❤️ V2.0: 좋아요 토글 mutation
  const likeMutation = useMutation({
    mutationFn: async () => {
      const uuid = visitorUuidRef.current || ensureAuthorUuid();
      const response = await fetch(`/api/share/${shareId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorUuid: uuid }),
      });
      
      if (!response.ok) {
        throw new Error('좋아요 처리 실패');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success && data.reason !== 'self_like') {
        setIsLiked(data.isLiked);
        setLikeCount(data.likeCount);
      }
    },
  });
  
  const handleLike = () => {
    if (likeMutation.isPending) return;
    likeMutation.mutate();
  };

  const handleStartNew = () => {
    // 🚀 GA4: reader_started_new_story 추적
    if ((window as any).gtag) {
      const secondsFromOpen = Math.round((Date.now() - pageOpenTimeRef.current) / 1000);
      (window as any).gtag('event', 'reader_started_new_story', {
        'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
        'story_id': shareId || 'unknown',
        'referrer_id': referrerIdRef.current,
        'time_from_link_open': secondsFromOpen
      });
      console.log(`✅ [GA4] reader_started_new_story: ${secondsFromOpen}s from link open`);
    }
    console.log("[HOME][NAV] start from=share");
    navigate('/callnask');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    
    // 🔔 항상 클립보드에 복사하고 토스트 표시 (먼저 실행)
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setShowToast(true);
      setTimeout(() => {
        setCopied(false);
        setShowToast(false);
      }, 2000);
    } catch (clipboardErr) {
      console.error('Clipboard copy failed:', clipboardErr);
    }
  };

  if (isPreviewLoading) {
    return (
      <div className={`${NOVEL_STYLE.wrapper} flex items-center justify-center`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-slate-400 font-mono">대화를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (pendingError && !effectivePreviewData) {
    return (
      <div className={`${NOVEL_STYLE.wrapper} flex items-center justify-center`}>
        <div className="text-center max-w-md mx-auto px-4">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-white mb-2">
            {pageT.notFound}
          </h1>
          <p className="text-slate-400 mb-6">
            {pageT.notFoundDesc}
          </p>
          <Button
            onClick={handleStartNew}
            className="bg-cyan-600 hover:bg-cyan-500 text-white"
            data-testid="button-pending-error-home"
          >
            {pageT.startNew}
          </Button>
        </div>
      </div>
    );
  }

  if ((error && !effectivePreviewData) || (!sharedData && !effectivePreviewData && !isPendingMode)) {
    return (
      <div className={`${NOVEL_STYLE.wrapper} flex items-center justify-center`}>
        <div className="text-center max-w-md mx-auto px-4">
          <div className="text-6xl mb-4">{isPrivate ? '🔐' : '🔒'}</div>
          <h1 className="text-2xl font-bold text-white mb-2">
            {isPrivate ? pageT.privateContent : pageT.notFound}
          </h1>
          <p className="text-slate-400 mb-6">
            {isPrivate ? pageT.privateDesc : pageT.notFoundDesc}
          </p>
          <Button 
            onClick={handleStartNew}
            className="bg-cyan-600 hover:bg-cyan-500 text-white"
            data-testid="button-start-new"
          >
            {pageT.startNew}
          </Button>
        </div>
      </div>
    );
  }

  // 🛡️ V537.2: 소환 브릿지 표시 (캐스팅 보드 컨셉) - preview 데이터로 즉시 렌더
  const previewCharMeta = effectivePreviewData?.characterMetadata as CharacterMetadata[] | null;
  const castCharMeta = effectiveCharacterMetadata || previewCharMeta;
  const castAuthorName = sharedData?.authorNickname || effectivePreviewData?.authorNickname || undefined;

  if (showSummonBridge && castCharMeta && castCharMeta.length > 0) {
    const castOpening = effectivePreviewData?.openingPreview || '';
    console.log("[CAST][PREVIEW_DATA] hasOpening=", !!castOpening, "len=", castOpening.length);
    return (
      <SummonBridge
        characterMetadata={castCharMeta}
        onSummon={(nameMap) => {
          setCastingComplete(true);
          handleSummonComplete(nameMap);
        }}
        language={langKey}
        authorName={castAuthorName}
        storyTitle={undefined}
        storyId={shareId || 'pending'}
        referrerId={referrerIdRef.current}
        openingPreview={castOpening}
      />
    );
  }
  
  // 🛡️ V541.4: 익명화된 콘텐츠인데 아직 hydration 전이면 로딩 표시 (플레이스홀더 노출 방지)
  const needsHydrationCheck = (sharedData?.isAnonymized || effectivePreviewData?.isAnonymized || detectedCharacterMetadata?.length) && !hydratedNameMap;
  if (needsHydrationCheck && !showSummonBridge) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0a1929] via-[#1a1a3a] to-[#0a0a1a] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!sharedData) {
    return (
      <div className={`${NOVEL_STYLE.wrapper} flex items-center justify-center`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-slate-400 font-mono">대화를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  // V555: 리캐스팅 시 hydratedTitle 사용, 없으면 원본 title을 직접 hydrate
  const effectiveMetadata = hydratedMetadata || sharedData.metadata;
  // 📖 V520.28: 원래 제목 (작가 작성) - 메시지 콘텐츠에서 필터링용
  const originalTitle = sharedData.title || '';
  // V555: 캐스팅된 제목 계산 - hydratedTitle > 원본 title hydrate > 원본 title
  const title = effectiveMetadata?.hydratedTitle 
    || (hydratedNameMap && originalTitle ? hydrateStoryTemplate(originalTitle, hydratedNameMap) : '')
    || originalTitle;

  return (
    <div ref={shareWrapperRef} className={NOVEL_STYLE.wrapper}>
      {/* 🔍 V654.3: 디버그 배지 - 개발 환경에서만 표시 */}
      {import.meta.env.DEV && (
        <div 
          className="fixed bottom-2 left-2 z-[9999] bg-green-600 text-white text-xs px-2 py-1 rounded shadow-lg font-mono"
          data-testid="debug-sharepage-badge"
        >
          SharePage Mounted ✅ / {shareId?.slice(0, 8)}... / {mountTimestamp}
        </div>
      )}
      {/* 📖 V529.2: 상단 프레임 - myDelu 로고(좌) + 좋아요/닉네임/공유(우) - V562: CallNAsk 테마 통일 */}
      <div className="fixed top-0 left-0 right-0 z-50 border-b border-purple-300 bg-[#D8D0F0]/95 backdrop-blur-sm">
        <div className="px-4 py-3 max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            {/* 왼쪽: myDelu 로고 - V533: /callnask로 이동 - V563: 새 로고 적용 (회전 별 + 텍스트) */}
            <a href="/callnask" data-testid="link-logo-home" className="block" onClick={(e) => { e.preventDefault(); console.log("[HOME][NAV] start from=logo"); navigate('/callnask'); }}>
              <div className="relative h-[36px] flex items-center justify-center overflow-visible cursor-pointer hover:opacity-80 transition-opacity">
                <img
                  src={myDeluTextLogo}
                  alt="myDelu"
                  className="h-full object-contain relative z-10"
                  data-testid="img-logo"
                />
                <motion.img
                  src={myDeluStarsLogo}
                  alt=""
                  animate={{ rotate: [0, 360] }}
                  transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
                  className="absolute z-0 pointer-events-none"
                  style={{ 
                    left: '73%',
                    top: '-15%',
                    transform: 'translateX(0%)',
                    width: '35%',
                    height: 'auto',
                  }}
                />
              </div>
            </a>
            
            {/* 오른쪽: 좋아요 - 닉네임 - 공유 순서 */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleLike}
                disabled={likeMutation.isPending}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  isLiked 
                    ? 'text-rose-600 bg-white border border-rose-400 hover:bg-rose-50' 
                    : 'text-purple-700 bg-white/80 border border-purple-300 hover:bg-white hover:border-purple-400'
                }`}
                data-testid="button-like"
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                {pageT.like}
              </button>
              
              {sharedData.authorNickname && sharedData.authorId && (
                <button 
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-cyan-600 bg-white border border-cyan-400 rounded-lg cursor-pointer hover:bg-cyan-50 hover:border-cyan-500 transition-colors" 
                  data-testid="text-author"
                  onClick={() => { console.log("[HOME][NAV] start from=profile"); navigate(`/profile/${sharedData.authorId}`); }}
                >
                  <User className="w-4 h-4" />
                  {sharedData.authorNickname}
                </button>
              )}
              
              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-purple-700 bg-white/80 border border-purple-300 rounded-lg hover:bg-white hover:border-purple-400 transition-colors"
                data-testid="button-share"
              >
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Share2 className="w-4 h-4" />}
                {copied ? pageT.copied : pageT.share}
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* V562: 고정 헤더 높이만큼 상단 여백 추가 */}
      <div className="h-16" />

      {/* 🎬 V165.6: 메인 콘텐츠 */}
      <div className={NOVEL_STYLE.container}>
          {/* V556: Scene 헤더 - 구분선만 (제목은 첫 메시지에서 표시) */}
          {isWebNovelFormat && (
            <div className={NOVEL_STYLE.sceneHeader}>
              <div className={NOVEL_STYLE.divider}>
                <div className={NOVEL_STYLE.dividerLine} />
                <span className={NOVEL_STYLE.dividerStar}>✦</span>
                <div className={NOVEL_STYLE.dividerLine} />
              </div>
            </div>
          )}
        
        {/* 일반 대화 제목 (웹소설이 아닌 경우) */}
        {!isWebNovelFormat && title && (
          <div className="text-center mb-8">
            <h2 className="text-xl font-bold text-white mb-2">{title}</h2>
            {/* V648.1: rawTitle 없으면 익명화 미적용 안내 (조용한 텍스트) */}
            {!sharedData.metadata?.rawTitle && !sharedData.metadata?.anonymizedTitle && (
              <p className="text-xs text-slate-500/70 mt-1">익명화가 적용되지 않을 수 있음</p>
            )}
            <div className={NOVEL_STYLE.divider}>
              <div className={NOVEL_STYLE.dividerLine} />
              <span className={NOVEL_STYLE.dividerStar}>✦</span>
              <div className={NOVEL_STYLE.dividerLine} />
            </div>
          </div>
        )}

        {/* 📖 V165.6: 전체 메시지 즉시 렌더링 (헤더/시스템 메시지 필터링) */}
        {/* 🛡️ V541.8: 메시지별 누적 대사 인덱스 계산 (색상 연속성 보장) */}
        {(() => {
          // 각 메시지의 시작 대사 인덱스를 미리 계산
          const cumulativeIndices: number[] = [];
          let runningTotal = 0;
          messages.forEach((msg) => {
            cumulativeIndices.push(runningTotal);
            runningTotal += countDialoguesInContent(msg.content || '');
          });
          
          return messages.map((message, idx) => {
            const startingDialogueIndex = cumulativeIndices[idx] || 0;
          let content = message.content?.trim() || '';
          
          // V556: 원본 제목만 필터링 (캐스팅된 제목은 첫 메시지에서 표시)
          if (originalTitle && content === originalTitle.trim()) return null;
          // V526: "대화" 패턴 - 모든 변형 필터링 (마크다운, 공백, 특수문자 포함)
          const normalizedContent = content.replace(/[#\s\u200B\u200C\u200D\uFEFF]/g, '');
          if (normalizedContent === '대화') return null;
          if (/^[#\s]*대화[#\s]*$/i.test(content)) return null;
          
          const speakerName = message.agentName || message.senderName || '발언자';
          const speakerColor = getSpeakerColor(speakerName);
          // 🛡️ V520.22.2: V520 패턴 [이름] "대사" 체크 - 콘텐츠 어디서든 감지 (^ 앵커 제거)
          // V520 패턴은 콘텐츠 중간에 있을 수 있음 (예: **NARRATOR**\n...[이름] "대사"...)
          const hasV520Pattern = /\[[^\]]{1,30}\]\s*["\u201C\u201D]/.test(content);
          const isNarration = message.metadata?.type === 'narration' || 
                             message.metadata?.type === 'stage_direction' ||
                             // 🛡️ V520.22: V520 패턴이 있으면 무조건 WebNovelContent로 렌더링
                             (!hasV520Pattern && (
                               message.content?.startsWith('[') ||
                               speakerName.includes('나레이터') ||
                               speakerName.includes('지문')
                             ));
          
          // 웹소설 포맷: 지문/내레이션 타입
          if (isWebNovelFormat && isNarration) {
            return (
              <div 
                key={message.id || idx}
                className={NOVEL_STYLE.narration}
                style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                data-testid={`share-narration-${idx}`}
              >
                {message.content}
              </div>
            );
          }
          
          // 웹소설 포맷: 대사 + 지문 혼합
          if (isWebNovelFormat) {
            return (
              <div 
                key={message.id || idx}
                className={NOVEL_STYLE.webNovelBlock}
                data-testid={`share-message-${idx}`}
              >
                <WebNovelContent 
                  content={message.content}
                  speakerColor={speakerColor}
                  narrationColor="#94a3b8"
                  startingDialogueIndex={startingDialogueIndex}
                />
              </div>
            );
          }
          
          // 일반 포맷: 기존 말풍선 스타일 + ReactMarkdown
          const isUser = !message.agentName && message.senderName;
          const isAnchor = message.agentName?.includes('앵커') || message.agentName?.includes('진행자') || message.agentName?.includes('Host');
          const isInferred = message.isGrounded === false || message.metadata?.type === 'inferred';
          const position = message.position || (isUser ? 'right' : 'left');
          
          return (
            <div 
              key={message.id || idx} 
              className={`flex ${position === 'right' ? 'justify-end' : 'justify-start'} mb-4`}
              data-testid={`share-message-${idx}`}
            >
              <div className={`max-w-[85%] ${position === 'right' ? 'items-end' : 'items-start'}`}>
                <div className={`rounded-xl p-4 border ${
                  isUser 
                    ? 'bg-cyan-900/30 border-cyan-700/50 rounded-tr-sm' 
                    : 'bg-slate-800/50 border-slate-700/50 rounded-tl-sm'
                }`}>
                  {/* 발화자 헤더 */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      isUser ? 'bg-cyan-600' : isAnchor ? 'bg-purple-600' : 'bg-slate-600'
                    }`}>
                      {speakerName.charAt(0)}
                    </div>
                    <div>
                      <span className="font-medium text-white">{speakerName}</span>
                      {isUser && (
                        <span className="ml-2 text-xs bg-cyan-500/20 text-cyan-400 px-1.5 py-0.5 rounded font-mono">
                          {t('sharePage.question')}
                        </span>
                      )}
                      {!isUser && isInferred && (
                        <span className="ml-2 text-xs bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-mono">
                          {t('sharePage.aiInference')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 메시지 내용 - ReactMarkdown 유지 */}
                  <div className="prose prose-invert prose-sm max-w-none text-slate-200">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {message.content}
                    </ReactMarkdown>
                  </div>

                  {/* 출처 */}
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-700/50">
                      <button
                        onClick={() => setExpandedSources(expandedSources === (message.id || idx) ? null : (message.id || idx))}
                        className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                        data-testid={`button-sources-${idx}`}
                      >
                        <ExternalLink className="w-3 h-3" />
                        {message.sources.length} {t('sharePage.sources')}
                      </button>
                      {expandedSources === (message.id || idx) && (
                        <div className="mt-2 space-y-1">
                          {message.sources.map((source, sourceIdx) => (
                            <a
                              key={sourceIdx}
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block text-xs text-slate-400 hover:text-cyan-400 truncate"
                            >
                              {source.title || source.url}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
          });
        })()}
        
        {/* 🚀 GA4: Story end marker for IntersectionObserver */}
        <div ref={storyEndRef} aria-hidden="true" />
        
        {/* 📜 V536.4: Legal Disclaimer - 접근성 개선: 폰트 크기 12px, 터치 영역 확대, 신고 버튼 강조 */}
        <div className="mt-8 pt-6 border-t border-slate-700/50 text-center" data-testid="legal-disclaimer-share">
          <p className="text-[12px] text-[#999] leading-relaxed max-w-lg mx-auto">
            {pageT.disclaimerText}
          </p>
          <div className="mt-4 flex items-center justify-center gap-6">
            <button
              onClick={() => setShowDisclaimerModal(true)}
              className="text-[12px] text-cyan-500 hover:text-cyan-400 underline transition-colors py-3 px-4 min-h-[44px] flex items-center"
              data-testid="link-disclaimer-terms"
            >
              {pageT.disclaimerTitle}
            </button>
            <span className="text-slate-600">|</span>
            <button
              onClick={() => setShowReportModal(true)}
              className="text-[12px] text-orange-400 hover:text-orange-300 transition-colors flex items-center gap-1.5 py-3 px-4 min-h-[44px]"
              data-testid="button-report-content"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {pageT.report}
            </button>
          </div>
        </div>
        
        {/* 🚨 Report Modal */}
        <ReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          sharedPageId={shareId || ''}
          snapshot={sharedData}
          language={userCountry}
        />

        {/* 📜 V530 + V577: Disclaimer & Terms Modal - 10개국어 지원 */}
        <Dialog open={showDisclaimerModal} onOpenChange={setShowDisclaimerModal}>
          <DialogContent className="bg-slate-900 border-slate-700 max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-cyan-400" />
                {disclaimerContent.title}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2 text-slate-300 text-sm leading-relaxed">
              {disclaimerContent.sections.map((section, index) => (
                <section key={index}>
                  <h3 className="text-white font-semibold mb-2">
                    {section.h}
                  </h3>
                  <div className="space-y-2">{section.p.map((paragraph, pIndex) => (<p key={pIndex} dangerouslySetInnerHTML={{ __html: paragraph }} />))}</div>
                </section>
              ))}
              <div className="pt-4 border-t border-slate-700 text-center">
                <p className="text-xs text-slate-500">{disclaimerContent.last_updated}</p>
              </div>
            </div>
                  </DialogContent>
        </Dialog>
        
        {/* 🔔 Toast 알림 - URL 복사 완료 */}
        {showToast && (
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="bg-slate-800 border border-cyan-500/50 text-white px-6 py-3 rounded-xl shadow-2xl animate-fade-in flex items-center gap-3">
              <Check className="w-5 h-5 text-green-400" />
              <span className="text-sm font-medium">{pageT.urlCopied}</span>
            </div>
          </div>
        )}

        {/* 하단 여백 */}
        <div className="h-20" />
      </div>
    </div>
  );
}
