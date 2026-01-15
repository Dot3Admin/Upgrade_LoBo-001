import { Router, Request, Response } from 'express';
import { db } from './db';
import { contentReports } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

const router = Router();

// 🚨 신고 접수 API
router.post('/api/reports', async (req: Request, res: Response) => {
  try {
    const { sharedPageId, reason, reasonDetail, snapshot, reporterInfo } = req.body;

    // 필수 필드 검증
    if (!sharedPageId || !reason) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: sharedPageId and reason are required' 
      });
    }

    // UUID 생성
    const reportId = randomUUID();

    // 신고 데이터 저장
    const [newReport] = await db.insert(contentReports).values({
      reportId,
      sharedPageId,
      reason: reasonDetail ? `${reason}: ${reasonDetail}` : reason,
      snapshot: snapshot || null,
      status: 'pending',
      reporterInfo: reporterInfo || null,
    }).returning();

    console.log(`[🚨 REPORT] New report submitted: ${reportId} for page ${sharedPageId}, reason: ${reason}`);

    res.json({
      success: true,
      reportId,
      message: 'Report submitted successfully'
    });

  } catch (error: any) {
    console.error('[🚨 REPORT] Error submitting report:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to submit report' 
    });
  }
});

// 🚨 신고 상태 조회 API (optional - for future use)
router.get('/api/reports/:reportId', async (req: Request, res: Response) => {
  try {
    const { reportId } = req.params;

    const [report] = await db.select()
      .from(contentReports)
      .where(eq(contentReports.reportId, reportId))
      .limit(1);

    if (!report) {
      return res.status(404).json({ 
        success: false, 
        error: 'Report not found' 
      });
    }

    res.json({
      success: true,
      report: {
        reportId: report.reportId,
        status: report.status,
        createdAt: report.createdAt,
      }
    });

  } catch (error: any) {
    console.error('[🚨 REPORT] Error fetching report:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch report' 
    });
  }
});

export default router;
