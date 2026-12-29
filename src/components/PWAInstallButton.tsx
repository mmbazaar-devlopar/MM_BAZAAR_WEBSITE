import { useEffect } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
  className?: string;
}

export function PWAInstallButton({ variant = 'compact', className = '' }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, showIOSGuide, setShowIOSGuide, triggerInstall } = usePWAInstall();

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide, setShowIOSGuide]);

  if (isInstalled || !canInstall) return null;

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={triggerInstall}
          className={`w-full flex items-center justify-between gap-3 rounded-xl border border-[#D4C8B8] bg-white px-3.5 py-3 text-left hover:border-[#8A6934] transition-colors ${className}`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#2B221D] text-[#FAF8F4] flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-[#1F1915]">
                অ্যাপ ইনস্টল করুন
              </span>
              <span className="block text-[11px] text-[#6F6358] truncate">
                ফোনে সহজে কেনাকাটা করুন — সম্পূর্ণ ফ্রি
              </span>
            </span>
          </span>
          <Download className="w-4 h-4 text-[#8A6934] shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={triggerInstall}
          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#C5A46D]/60 bg-white/10 text-[#FAF8F4] text-xs font-semibold hover:bg-white/20 transition-colors whitespace-nowrap ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>অ্যাপ ইনস্টল করুন</span>
        </button>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#1F1915]/60 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mmb-ios-install-title"
            className="relative w-full max-w-sm rounded-2xl border border-[#E8E0D4] bg-white p-5 shadow-2xl space-y-4 text-[#1F1915]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="mmb-ios-install-title" className="text-base font-bold text-[#1F1915]">
                iPhone / iPad-এ অ্যাপ ইনস্টল
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-9 h-9 rounded-lg text-[#4A3F36] hover:bg-[#F3EFE8] flex items-center justify-center"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-sm text-[#4A3F36]">
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#8A6934]">১.</span>
                <span>
                  Safari ব্রাউজারের নিচে বা উপরে{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1F1915]">
                    <Share className="w-3.5 h-3.5" /> Share
                  </span>{' '}
                  বাটনে ট্যাপ করুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#8A6934]">২.</span>
                <span>
                  তালিকা থেকে <strong className="text-[#1F1915]">Add to Home Screen</strong> নির্বাচন করুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#8A6934]">৩.</span>
                <span>উপরের ডানদিকে <strong className="text-[#1F1915]">Add</strong> চাপলেই অ্যাপটি হোমস্ক্রিনে যুক্ত হবে।</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 min-h-[44px] rounded-xl bg-[#2B221D] text-[#FAF8F4] text-sm font-semibold hover:bg-[#3D3129] transition-colors"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}
