import { db } from '../db';
import { deviceFanficCounts } from '@shared/schema';
import { eq, sql } from 'drizzle-orm';

const KEYWORD_THRESHOLDS = [1, 5, 10, 20, 35];
const KEYWORD_REPEAT_INTERVAL = 50;
const KEYWORD_REPEAT_START = 85;
const FAV_UNLOCK_INTERVAL = 50;

export interface UnlockState {
  keywordSlots: number;
  nextKeywordUnlockAt: number | null;
  remainingToNextKeyword: number | null;
  favSlotsUnlocked: number;
  nextFavUnlockAt: number | null;
  remainingToNextFav: number | null;
}

export interface FanficCountResponse {
  ok: boolean;
  totalFanficCount: number;
  unlock: UnlockState;
}

export function calcKeywordSlots(total: number): number {
  let slots = 1;
  for (const t of KEYWORD_THRESHOLDS) {
    if (total >= t) slots++;
  }
  if (total >= KEYWORD_REPEAT_START) {
    slots += 1 + Math.floor((total - KEYWORD_REPEAT_START) / KEYWORD_REPEAT_INTERVAL);
  }
  return slots;
}

export function calcNextKeywordUnlockAt(total: number): number | null {
  for (const t of KEYWORD_THRESHOLDS) {
    if (total < t) return t;
  }
  if (total < KEYWORD_REPEAT_START) return KEYWORD_REPEAT_START;
  const passed = Math.floor((total - KEYWORD_REPEAT_START) / KEYWORD_REPEAT_INTERVAL);
  return KEYWORD_REPEAT_START + (passed + 1) * KEYWORD_REPEAT_INTERVAL;
}

export function calcFavSlotsUnlocked(total: number): number {
  if (total < FAV_UNLOCK_INTERVAL) return 0;
  return Math.floor(total / FAV_UNLOCK_INTERVAL);
}

export function calcNextFavUnlockAt(total: number): number | null {
  const next = (Math.floor(total / FAV_UNLOCK_INTERVAL) + 1) * FAV_UNLOCK_INTERVAL;
  return next;
}

export function buildUnlockState(total: number): UnlockState {
  const nextKeyword = calcNextKeywordUnlockAt(total);
  const nextFav = calcNextFavUnlockAt(total);
  return {
    keywordSlots: calcKeywordSlots(total),
    nextKeywordUnlockAt: nextKeyword,
    remainingToNextKeyword: nextKeyword !== null ? nextKeyword - total : null,
    favSlotsUnlocked: calcFavSlotsUnlocked(total),
    nextFavUnlockAt: nextFav,
    remainingToNextFav: nextFav !== null ? nextFav - total : null,
  };
}

export async function getDeviceFanficCount(deviceId: string): Promise<number> {
  const rows = await db.select().from(deviceFanficCounts).where(eq(deviceFanficCounts.deviceId, deviceId)).limit(1);
  return rows.length > 0 ? rows[0].totalFanficCount : 0;
}

export async function incrementDeviceFanficCount(deviceId: string, fanficId: string): Promise<FanficCountResponse & { alreadyProcessed?: boolean }> {
  const existing = await db.select().from(deviceFanficCounts).where(eq(deviceFanficCounts.deviceId, deviceId)).limit(1);
  
  let totalBefore: number;
  let totalAfter: number;
  
  if (existing.length === 0) {
    totalBefore = 0;
    totalAfter = 1;
    await db.insert(deviceFanficCounts).values({
      deviceId,
      totalFanficCount: 1,
      processedFanficIds: [fanficId],
      updatedAt: new Date(),
    });
  } else {
    totalBefore = existing[0].totalFanficCount;
    const processedIds = existing[0].processedFanficIds ?? [];
    
    if (processedIds.includes(fanficId)) {
      console.log(`[COUNT][SERVER] scenario_saved device=${deviceId} fanficId=${fanficId} totalBefore=${totalBefore} totalAfter=${totalBefore} (DUPLICATE - skipped)`);
      const unlock = buildUnlockState(totalBefore);
      return { ok: true, totalFanficCount: totalBefore, unlock, alreadyProcessed: true };
    }
    
    totalAfter = totalBefore + 1;
    const recentIds = processedIds.length >= 200 ? processedIds.slice(-199) : processedIds;
    await db.update(deviceFanficCounts)
      .set({ 
        totalFanficCount: totalAfter,
        processedFanficIds: [...recentIds, fanficId],
        updatedAt: new Date(),
      })
      .where(eq(deviceFanficCounts.deviceId, deviceId));
  }
  
  const unlock = buildUnlockState(totalAfter);
  
  console.log(`[COUNT][SERVER] scenario_saved device=${deviceId} fanficId=${fanficId} totalBefore=${totalBefore} totalAfter=${totalAfter}`);
  console.log(`[UNLOCK][SERVER] keywordSlots=${unlock.keywordSlots} nextKeywordAt=${unlock.nextKeywordUnlockAt} favSlots=${unlock.favSlotsUnlocked} nextFavAt=${unlock.nextFavUnlockAt}`);
  
  return {
    ok: true,
    totalFanficCount: totalAfter,
    unlock,
  };
}

export async function setDeviceFanficCount(deviceId: string, count: number): Promise<FanficCountResponse> {
  const existing = await db.select().from(deviceFanficCounts).where(eq(deviceFanficCounts.deviceId, deviceId)).limit(1);
  
  if (existing.length === 0) {
    await db.insert(deviceFanficCounts).values({
      deviceId,
      totalFanficCount: count,
      updatedAt: new Date(),
    });
  } else {
    await db.update(deviceFanficCounts)
      .set({ totalFanficCount: count, updatedAt: new Date() })
      .where(eq(deviceFanficCounts.deviceId, deviceId));
  }
  
  console.log(`[COUNT][SERVER] fanfic_count_set device=${deviceId} count=${count}`);
  return {
    ok: true,
    totalFanficCount: count,
    unlock: buildUnlockState(count),
  };
}

export async function getDeviceUnlockState(deviceId: string): Promise<FanficCountResponse> {
  const total = await getDeviceFanficCount(deviceId);
  return {
    ok: true,
    totalFanficCount: total,
    unlock: buildUnlockState(total),
  };
}
