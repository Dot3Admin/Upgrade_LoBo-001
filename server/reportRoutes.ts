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
    res.cookie('report_auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 2 * 60 * 60 * 1000
    });
    res.json({ success: true });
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
  const token = req.cookies?.report_auth_token;
  if (!token) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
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
