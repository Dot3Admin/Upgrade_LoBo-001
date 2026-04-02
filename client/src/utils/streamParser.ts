import { SYSTEM_TAGS, SYSTEM_TAG_NAMES, createSpeakerBlockRegex } from '@/constants/summonConfig';

export interface ParsedSpeaker {
  name: string;
  content: string;
}

export interface ParsedStreamData {
  metadata?: {
    personas: Array<{ name: string; role: string; title?: string }>;
  };
  objectiveSummary?: string;
  speakers: ParsedSpeaker[];
}

function escapeRegex(str: string): string {
  return str.replace(/[[\]\\^$.|?*+(){}]/g, '\\$&');
}

export function cleanAgentName(rawName: string): string {
  if (!rawName) return '';
  
  return rawName
    .replace(/\[SPEAKER:([^\]]*)\]/g, '$1')
    .replace(/^SPEAKER:/i, '')
    .replace(/SPEAKER:/gi, '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.END_SPEAKER), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_START), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_END), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_START), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END), 'g'), '')
    .replace(/^\[|\]$/g, '')
    .trim();
}

export function isValidAgentName(name: string): boolean {
  if (!name || name.length < 2) return false;
  if (name.startsWith('[')) return false;
  if (SYSTEM_TAG_NAMES.some(tag => name.includes(tag))) return false;
  if (name.includes(SYSTEM_TAGS.SPEAKER_PREFIX)) return false;
  if (name.includes(SYSTEM_TAGS.END_SPEAKER)) return false;
  if (name.startsWith('SPEAKER:')) return false;
  return true;
}

export function cleanStreamContent(content: string): string {
  if (!content) return '';
  
  return content
    .replace(new RegExp(`${escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_START)}[\\s\\S]*?${escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_END)}`, 'g'), '')
    .replace(new RegExp(`${escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_START)}[\\s\\S]*?${escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END)}`, 'g'), '')
    .replace(/\[SPEAKER:[^\]]*\]/g, '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.END_SPEAKER), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_END), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END), 'g'), '')
    .replace(/^SPEAKER:\s*[^:]*:\s*/i, '')
    .replace(/^[A-Z][A-Za-z\s.\-']*:\s*/g, '')
    .trim();
}

export function extractSpeakerFromTag(tag: string): string {
  const match = tag.match(/\[SPEAKER:([^\]]+)\]/);
  return match ? match[1].trim() : '';
}

export function parseSpeakerBlocks(text: string): ParsedSpeaker[] {
  const regex = createSpeakerBlockRegex();
  const speakers: ParsedSpeaker[] = [];
  let match;
  
  while ((match = regex.exec(text)) !== null) {
    const name = match[1].trim();
    const content = match[2].trim();
    if (isValidAgentName(name) && content) {
      speakers.push({ name, content });
    }
  }
  
  return speakers;
}

export function extractObjectiveSummary(text: string): string | null {
  const startTag = SYSTEM_TAGS.OBJECTIVE_SUMMARY_START;
  const endTag = SYSTEM_TAGS.OBJECTIVE_SUMMARY_END;
  
  const startIdx = text.indexOf(startTag);
  const endIdx = text.indexOf(endTag);
  
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    return text.slice(startIdx + startTag.length, endIdx).trim();
  }
  
  return null;
}

export function extractMetadataPersonas(text: string): Array<{ name: string; role: string; title?: string }> | null {
  const startTag = SYSTEM_TAGS.METADATA_PERSONAS_START;
  const endTag = SYSTEM_TAGS.METADATA_PERSONAS_END;
  
  const startIdx = text.indexOf(startTag);
  const endIdx = text.indexOf(endTag);
  
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const metadataContent = text.slice(startIdx + startTag.length, endIdx).trim();
    
    try {
      const parsed = JSON.parse(metadataContent);
      if (Array.isArray(parsed)) {
        return parsed.map(p => ({
          name: String(p.name || ''),
          role: String(p.role || 'neutral'),
          title: p.title ? String(p.title) : undefined
        }));
      }
    } catch {
      const lines = metadataContent.split('\n').filter(l => l.trim());
      return lines.map(line => {
        const parts = line.split('::').map(p => p.trim());
        return {
          name: parts[0] || '',
          role: parts[1] || 'neutral',
          title: parts[2]
        };
      }).filter(p => p.name);
    }
  }
  
  return null;
}

export function isSystemTagMessage(agentName: string, content: string): boolean {
  const nameChecks = 
    agentName === 'METADATA_PERSONAS' ||
    agentName.includes('METADATA_PERSONAS') ||
    agentName === 'OBJECTIVE_SUMMARY' ||
    agentName.includes('OBJECTIVE_SUMMARY');
    
  const contentChecks =
    content.includes(SYSTEM_TAGS.METADATA_PERSONAS_START) ||
    content.includes(SYSTEM_TAGS.METADATA_PERSONAS_END) ||
    content.includes(SYSTEM_TAGS.OBJECTIVE_SUMMARY_START) ||
    content.includes(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END);
    
  return nameChecks || contentChecks;
}

export function isSpeakerTagOnly(agentName: string): boolean {
  return (
    agentName.startsWith('SPEAKER:') ||
    agentName.includes(SYSTEM_TAGS.SPEAKER_PREFIX) ||
    agentName.includes(SYSTEM_TAGS.END_SPEAKER)
  );
}

export interface SanitizedPayload {
  agentName: string;
  content: string;
  isValid: boolean;
}

export function sanitizeStreamPayload(rawAgentName: string, rawContent: string): SanitizedPayload {
  const agentName = cleanAgentName(rawAgentName);
  const content = cleanStreamContent(rawContent);
  const isValid = isValidAgentName(agentName) && content.length > 0;
  
  return { agentName, content, isValid };
}

export function sanitizeMessageContent(content: string): string {
  if (!content) return '';
  
  let cleaned = content
    .replace(new RegExp(`${escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_START)}[\\s\\S]*?${escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_END)}`, 'g'), '')
    .replace(new RegExp(`${escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_START)}[\\s\\S]*?${escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END)}`, 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.METADATA_PERSONAS_END), 'g'), '')
    .replace(new RegExp(escapeRegex(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END), 'g'), '');
  
  const endSpeakerTag = SYSTEM_TAGS.END_SPEAKER;
  const blocks = cleaned.split(endSpeakerTag);
  
  const sanitizedBlocks = blocks.map(block => {
    const hadSpeakerTag = /\[SPEAKER:[^\]]*\]|SPEAKER:/i.test(block);
    let result = block
      .replace(/\[SPEAKER:[^\]]*\]/g, '')
      .replace(/SPEAKER:/gi, '');
    
    if (hadSpeakerTag) {
      result = result.replace(/^[A-Z][A-Za-z\s.\-']{1,30}:\s*/, '');
    }
    
    return result.trim();
  });
  
  return sanitizedBlocks.filter(b => b.length > 0).join(' ');
}
