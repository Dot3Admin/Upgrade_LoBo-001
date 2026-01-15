import { Router, Request, Response } from 'express';
import { db } from './db';
import { contentReports } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';

const router = Router();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const JWT_SECRET = process.env.ADMIN_PASSWORD || 'report-admin-secret';

// 비밀번호 인증 API - JWT 토큰 발급
router.post('/api/reports/auth', (req: Request, res: Response) => {
  const { password } = req.body;
  
  if (!ADMIN_PASSWORD) {
    console.error('[🚨 REPORT] ADMIN_PASSWORD not configured');
    return res.status(500).json({ success: false, error: 'Server configuration error' });
  }
  
  if (password === ADMIN_PASSWORD) {
    const token = jwt.sign({ role: 'report_admin' }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ success: true, token });
  } else {
    res.status(401).json({ success: false, error: 'Invalid password' });
  }
});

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

const checkReportAuth = (req: Request, res: Response, next: Function) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const token = authHeader.substring(7);
  try {
    jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
};

// 🚨 신고 목록 조회 API (관리자용 - 비밀번호 인증)
router.get('/api/reports', checkReportAuth, async (req: Request, res: Response) => {
  try {
    const { status } = req.query;
    
    let reports;
    if (status && typeof status === 'string') {
      reports = await db.select()
        .from(contentReports)
        .where(eq(contentReports.status, status))
        .orderBy(contentReports.createdAt);
    } else {
      reports = await db.select()
        .from(contentReports)
        .orderBy(contentReports.createdAt);
    }
    
    res.json({
      success: true,
      reports: reports.reverse()
    });
  } catch (error: any) {
    console.error('[🚨 REPORT] Error fetching reports:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch reports' 
    });
  }
});

// 🚨 신고 상태 변경 API (관리자용 - 비밀번호 인증)
router.patch('/api/reports/:reportId', checkReportAuth, async (req: Request, res: Response) => {
  try {
    const { reportId } = req.params;
    const { status, adminNote } = req.body;

    if (!status || !['pending', 'reviewing', 'blocked', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid status. Must be one of: pending, reviewing, blocked, resolved, dismissed' 
      });
    }

    const updateData: any = { 
      status, 
      updatedAt: new Date() 
    };
    
    if (adminNote !== undefined) {
      updateData.adminNote = adminNote;
    }
    
    if (['blocked', 'resolved', 'dismissed'].includes(status)) {
      updateData.resolvedAt = new Date();
    }

    const [updated] = await db.update(contentReports)
      .set(updateData)
      .where(eq(contentReports.reportId, reportId))
      .returning();

    if (!updated) {
      return res.status(404).json({ 
        success: false, 
        error: 'Report not found' 
      });
    }

    console.log(`[🚨 REPORT] Status updated: ${reportId} -> ${status}`);

    res.json({
      success: true,
      report: updated
    });

  } catch (error: any) {
    console.error('[🚨 REPORT] Error updating report:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update report' 
    });
  }
});

// 🚨 공유 페이지 차단 상태 조회 API (작가용 - 보관함에서 사용)
router.get('/api/share/:shareId/block-status', async (req: Request, res: Response) => {
  try {
    const { shareId } = req.params;

    // 해당 공유 페이지에 대한 차단 신고가 있는지 확인
    const [blockedReport] = await db.select()
      .from(contentReports)
      .where(eq(contentReports.sharedPageId, shareId))
      .limit(1);

    const isBlocked = blockedReport?.status === 'blocked';
    const reportId = blockedReport?.reportId || null;
    const hasAppeal = !!blockedReport?.authorAppeal;

    res.json({
      success: true,
      isBlocked,
      reportId,
      hasAppeal,
      status: blockedReport?.status || null
    });

  } catch (error: any) {
    console.error('[🚨 REPORT] Error checking block status:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to check block status' 
    });
  }
});

// 🚨 작가 소명 API (차단된 작품에 대한 소명 제출)
router.post('/api/reports/:reportId/appeal', async (req: Request, res: Response) => {
  try {
    const { reportId } = req.params;
    const { appeal, authorInfo } = req.body;

    if (!appeal || appeal.trim().length < 10) {
      return res.status(400).json({ 
        success: false, 
        error: 'Appeal must be at least 10 characters' 
      });
    }

    // 해당 신고가 존재하고 blocked 상태인지 확인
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

    if (report.status !== 'blocked') {
      return res.status(400).json({ 
        success: false, 
        error: 'Appeal can only be submitted for blocked content' 
      });
    }

    // 이미 소명이 있는 경우
    if (report.authorAppeal) {
      return res.status(400).json({ 
        success: false, 
        error: 'Appeal has already been submitted' 
      });
    }

    // 소명 저장 및 상태를 reviewing으로 변경
    const [updated] = await db.update(contentReports)
      .set({ 
        authorAppeal: appeal.trim(),
        status: 'reviewing',
        updatedAt: new Date()
      })
      .where(eq(contentReports.reportId, reportId))
      .returning();

    console.log(`[🚨 REPORT] Appeal submitted for ${reportId}`);

    res.json({
      success: true,
      message: 'Appeal submitted successfully',
      report: {
        reportId: updated.reportId,
        status: updated.status
      }
    });

  } catch (error: any) {
    console.error('[🚨 REPORT] Error submitting appeal:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to submit appeal' 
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
