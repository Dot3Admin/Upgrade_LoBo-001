/**
 * 🔄 Smart TTL 백필 마이그레이션
 * 
 * 기존 문서들에 기본 TTL 적용:
 * - web_search 문서: 생성일 + 7일 (기본값)
 * - 일반 문서: TTL 없음 (영구 보존)
 */

import { db } from '../db';
import { documents, agentDocumentChunks } from '@shared/schema';
import { eq, isNull, and } from 'drizzle-orm';

export async function backfillSmartTTL() {
  try {
    console.log('[🔄 Smart TTL 백필] 시작...');
    
    // 1. web_search 문서에 기본 TTL 적용 (생성일 + 7일)
    const webSearchDocs = await db
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.type, 'web_search'),
          isNull(documents.expiresAt)
        )
      );
    
    console.log(`[📄 Web Search 문서] ${webSearchDocs.length}개 발견 (TTL 없음)`);
    
    let updatedDocs = 0;
    for (const doc of webSearchDocs) {
      const createdAt = doc.createdAt || new Date();
      const expiresAt = new Date(createdAt);
      expiresAt.setDate(expiresAt.getDate() + 7); // 기본 7일
      
      await db
        .update(documents)
        .set({ expiresAt })
        .where(eq(documents.id, doc.id));
      
      console.log(`  - 문서 ${doc.id}: ${createdAt.toISOString()} → ${expiresAt.toISOString()}`);
      updatedDocs++;
    }
    
    console.log(`[✅ 문서 백필 완료] ${updatedDocs}개 업데이트`);
    
    // 2. web_search 청크에 부모 문서의 expiresAt 상속
    const webSearchChunks = await db
      .select({
        chunkId: agentDocumentChunks.id,
        documentId: agentDocumentChunks.documentId,
        docExpiresAt: documents.expiresAt
      })
      .from(agentDocumentChunks)
      .innerJoin(documents, eq(agentDocumentChunks.documentId, documents.id))
      .where(
        and(
          eq(documents.type, 'web_search'),
          isNull(agentDocumentChunks.expiresAt)
        )
      );
    
    console.log(`[📦 청크] ${webSearchChunks.length}개 발견 (TTL 없음)`);
    
    let updatedChunks = 0;
    for (const chunk of webSearchChunks) {
      if (!chunk.docExpiresAt) continue; // 부모에 TTL 없으면 스킵
      
      await db
        .update(agentDocumentChunks)
        .set({ expiresAt: chunk.docExpiresAt })
        .where(eq(agentDocumentChunks.id, chunk.chunkId));
      
      updatedChunks++;
    }
    
    console.log(`[✅ 청크 백필 완료] ${updatedChunks}개 업데이트`);
    console.log(`[🎉 Smart TTL 백필 완료] 문서: ${updatedDocs}, 청크: ${updatedChunks}`);
    
    return { updatedDocs, updatedChunks };
    
  } catch (error) {
    console.error('[❌ Smart TTL 백필 실패]', error);
    throw error;
  }
}
