import { useState, useRef, useEffect } from 'react';
import { Info, Shield, FileText, Mail, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { getAnonymizationContent, getDisclaimerContent } from '@/lib/disclaimerTerms';
import { CountryCode } from '@/lib/countryConfig';

interface InfoDropdownButtonProps {
  countryCode: CountryCode;
  className?: string;
}

export function InfoDropdownButton({ 
  countryCode,
  className 
}: InfoDropdownButtonProps) {
  const { t, i18n } = useTranslation(['callnask', 'common']);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showAnonymizationModal, setShowAnonymizationModal] = useState(false);
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const isKorean = i18n.language?.startsWith('ko');
  
  const anonymizationContent = getAnonymizationContent(countryCode);
  const disclaimerContent = getDisclaimerContent(countryCode);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menuItems = [
    {
      id: 'anonymization',
      icon: Shield,
      label: isKorean ? '익명화 보호 시스템' : 'Anonymization Protection',
      onClick: () => {
        setShowDropdown(false);
        setShowAnonymizationModal(true);
      }
    },
    {
      id: 'disclaimer',
      icon: FileText,
      label: isKorean ? '면책 조항 및 이용 약관' : 'Disclaimer & Terms',
      onClick: () => {
        setShowDropdown(false);
        setShowDisclaimerModal(true);
      }
    },
    {
      id: 'report',
      icon: Mail,
      label: isKorean ? '오류 제보 및 제안하기' : 'Report Bugs & Suggest',
      onClick: () => {
        setShowDropdown(false);
        // 🚀 GA4: bug_report_click 추적
        if (typeof window !== 'undefined' && (window as any).gtag) {
          (window as any).gtag('event', 'bug_report_click', {
            'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
            'from_location': 'info_dropdown'
          });
          console.log('✅ [GA4] bug_report_click: from info_dropdown');
        }
        window.location.href = 'mailto:dev@dot3company.com?subject=[myDelu Feedback]';
      }
    }
  ];

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center",
            "bg-white/90 hover:bg-white border border-purple-300 hover:border-purple-400",
            "text-purple-600 hover:text-purple-700 transition-all duration-200",
            "shadow-sm hover:shadow",
            className
          )}
          data-testid="button-info-dropdown"
          aria-label="Information menu"
        >
          <Info size={16} />
        </button>

        {showDropdown && (
          <div 
            className={cn(
              "absolute left-0 top-full mt-2 z-50",
              "bg-white rounded-xl shadow-xl border border-slate-200",
              "min-w-[220px] py-2 overflow-hidden",
              "animate-in fade-in-0 zoom-in-95 duration-150"
            )}
          >
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={item.onClick}
                className={cn(
                  "w-full px-4 py-3 flex items-center gap-3 text-left",
                  "text-slate-700 hover:bg-purple-50 hover:text-purple-700",
                  "transition-colors duration-150"
                )}
                data-testid={`button-info-${item.id}`}
              >
                <item.icon size={18} className="text-purple-500 shrink-0" />
                <span className="text-sm font-medium flex-1">{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={showAnonymizationModal} onOpenChange={setShowAnonymizationModal}>
        <DialogContent className="bg-white border-purple-200 max-w-md rounded-2xl p-0 overflow-hidden">
          <div className="bg-gradient-to-r from-purple-500 to-indigo-500 p-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3 text-white text-xl font-bold">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                {anonymizationContent.title}
              </DialogTitle>
            </DialogHeader>
          </div>
          
          <div className="p-6 space-y-4">
            {anonymizationContent.p.map((paragraph, index) => (
              <div 
                key={index}
                className="flex gap-3 items-start"
              >
                <div className="w-2 h-2 rounded-full bg-purple-400 mt-2 shrink-0" />
                <p 
                  className="text-slate-700 text-base leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: paragraph }}
                />
              </div>
            ))}
            
            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={() => {
                  setShowAnonymizationModal(false);
                  setShowDisclaimerModal(true);
                }}
                className="text-purple-600 hover:text-purple-700 text-sm font-medium flex items-center gap-1 hover:underline"
                data-testid="link-view-full-disclaimer"
              >
                {anonymizationContent.footer_link}
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showDisclaimerModal} onOpenChange={setShowDisclaimerModal}>
        <DialogContent className="bg-white border-slate-200 max-w-2xl max-h-[80vh] overflow-y-auto rounded-2xl">
          <DialogHeader className="sticky top-0 bg-white pb-4 border-b border-slate-100">
            <DialogTitle className="flex items-center gap-2 text-slate-800 text-lg font-bold">
              <FileText className="w-5 h-5 text-purple-500" />
              {disclaimerContent.title}
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-1">{disclaimerContent.last_updated}</p>
          </DialogHeader>
          
          <div className="pt-4 space-y-6">
            {disclaimerContent.sections.map((section, index) => (
              <div key={index} className="space-y-2">
                <h3 className="font-semibold text-slate-800 text-sm">
                  {section.h}
                </h3>
                <div className="space-y-2">
                  {section.p.map((paragraph, pIndex) => (
                    <p 
                      key={pIndex} 
                      className="text-slate-600 text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: paragraph }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
