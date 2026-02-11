import { db } from "../server/db";
import { shareSnapshots } from "../shared/schema";
import { eq, and, sql } from "drizzle-orm";

const BATCH_SIZE = 200;
const KO_THRESHOLD = 30;
const KO_RATIO = 0.01;
const JA_THRESHOLD = 30;
const JA_RATIO = 0.01;
const TEXT_LIMIT = 40_000;

function countKo(text: string): number {
  const m = text.match(/[\uAC00-\uD7A3]/g);
  return m ? m.length : 0;
}

function countJa(text: string): number {
  const m = text.match(/[\u3040-\u309F\u30A0-\u30FF]/g);
  return m ? m.length : 0;
}

function detectLang(text: string): "ko" | "ja" | "en" {
  const sample = text.slice(0, TEXT_LIMIT);
  const total = sample.length;
  if (total === 0) return "en";

  const ko = countKo(sample);
  const ja = countJa(sample);
  const koRatio = ko / total;
  const jaRatio = ja / total;

  const koPass = ko >= KO_THRESHOLD || koRatio >= KO_RATIO;
  const jaPass = ja >= JA_THRESHOLD || jaRatio >= JA_RATIO;

  if (koPass && jaPass) return ko >= ja ? "ko" : "ja";
  if (koPass) return "ko";
  if (jaPass) return "ja";
  return "en";
}

function extractText(row: any): string {
  const meta = row.metadata;
  if (meta?.scenarioContext?.plot) {
    return String(meta.scenarioContext.plot);
  }

  const msgs = row.messages;
  if (msgs) {
    const raw = typeof msgs === "string" ? msgs : JSON.stringify(msgs);
    return raw.slice(0, TEXT_LIMIT);
  }

  if (meta?.anonymizedTitle) {
    return String(meta.anonymizedTitle);
  }

  return "";
}

async function main() {
  console.log("=== content_lang backfill (heuristic) ===");

  const distBefore = await db
    .select({
      lang: shareSnapshots.contentLang,
      cnt: sql<number>`count(*)::int`,
    })
    .from(shareSnapshots)
    .where(eq(shareSnapshots.isPublic, true))
    .groupBy(shareSnapshots.contentLang);
  console.log("[BEFORE]", distBefore);

  const targets = await db
    .select({
      shareId: shareSnapshots.shareId,
      metadata: shareSnapshots.metadata,
      messages: shareSnapshots.messages,
    })
    .from(shareSnapshots)
    .where(
      and(
        eq(shareSnapshots.isPublic, true),
        eq(shareSnapshots.contentLang, "en"),
      ),
    );

  console.log(`[TARGET] ${targets.length} rows with content_lang='en' & is_public=true`);

  let updatedKo = 0;
  let updatedJa = 0;
  let keptEn = 0;
  const samples: { shareId: string; detected: string; koCount: number; jaCount: number }[] = [];

  const updates: { shareId: string; lang: "ko" | "ja" }[] = [];

  for (const row of targets) {
    const text = extractText(row);
    const detected = detectLang(text);

    if (detected === "ko") {
      updatedKo++;
      updates.push({ shareId: row.shareId, lang: "ko" });
    } else if (detected === "ja") {
      updatedJa++;
      updates.push({ shareId: row.shareId, lang: "ja" });
    } else {
      keptEn++;
    }

    if (samples.length < 5 && detected !== "en") {
      const sample = text.slice(0, TEXT_LIMIT);
      samples.push({
        shareId: row.shareId,
        detected,
        koCount: countKo(sample),
        jaCount: countJa(sample),
      });
    }
  }

  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const batch = updates.slice(i, i + BATCH_SIZE);
    for (const u of batch) {
      await db
        .update(shareSnapshots)
        .set({ contentLang: u.lang })
        .where(eq(shareSnapshots.shareId, u.shareId));
    }
    console.log(`[BATCH] updated ${Math.min(i + BATCH_SIZE, updates.length)}/${updates.length}`);
  }

  console.log(`\n[RESULT] updatedKo=${updatedKo} updatedJa=${updatedJa} keptEn=${keptEn}`);
  console.log("[SAMPLES]", JSON.stringify(samples, null, 2));

  const distAfter = await db
    .select({
      lang: shareSnapshots.contentLang,
      cnt: sql<number>`count(*)::int`,
    })
    .from(shareSnapshots)
    .where(eq(shareSnapshots.isPublic, true))
    .groupBy(shareSnapshots.contentLang);
  console.log("[AFTER]", distAfter);

  console.log("=== backfill complete ===");
  process.exit(0);
}

main().catch((e) => {
  console.error("Backfill error:", e);
  process.exit(1);
});
