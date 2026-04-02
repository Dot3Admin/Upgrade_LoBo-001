import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle } from "lucide-react";
import type { OpeningBriefing } from "@/types/news";

interface OpeningBriefingCardProps {
  briefing: OpeningBriefing;
}

export function OpeningBriefingCard({ briefing }: OpeningBriefingCardProps) {
  const isUnverified = briefing.badge === "UNVERIFIED";
  
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="relative bg-gray-800/90 rounded-lg border-l-4 border-[#39ff14] p-4 mb-4 shadow-lg"
      data-testid="card-opening-briefing"
    >
      {/* Badge */}
      <div className="flex items-center gap-2 mb-2">
        {isUnverified ? (
          <span 
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
            data-testid="badge-unverified"
          >
            <AlertTriangle className="w-3 h-3" />
            커뮤발 · 미확인
          </span>
        ) : (
          <span 
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30"
            data-testid="badge-verified"
          >
            <CheckCircle className="w-3 h-3" />
            검증됨
          </span>
        )}
      </div>

      {/* Title - Hook with emoji */}
      <h3 
        className="text-lg font-bold text-white mb-2 leading-tight"
        data-testid="text-briefing-title"
      >
        {briefing.title}
      </h3>

      {/* Summary - Conversational 2-line context */}
      <p 
        className="text-gray-300 text-sm leading-relaxed mb-3 whitespace-pre-line"
        data-testid="text-briefing-summary"
      >
        {briefing.summary}
      </p>

      {/* Disclaimer for unverified */}
      {isUnverified && briefing.disclaimerShort && (
        <div 
          className="flex items-center gap-1.5 text-xs text-yellow-400/80 mb-3 bg-yellow-500/10 rounded px-2 py-1"
          data-testid="text-disclaimer"
        >
          <AlertTriangle className="w-3 h-3 flex-shrink-0" />
          <span>{briefing.disclaimerShort}</span>
        </div>
      )}

      {/* Debate trigger question */}
      <div 
        className="bg-[#39ff14]/10 border border-[#39ff14]/30 rounded-lg px-3 py-2"
        data-testid="card-debate-question"
      >
        <span className="text-[#39ff14] text-sm font-medium">
          💬 {briefing.question}
        </span>
      </div>
    </motion.div>
  );
}
