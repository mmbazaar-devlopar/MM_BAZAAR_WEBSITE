import { Phone, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { StoreSettings } from '../types/store';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  settings: StoreSettings;
  onOpenTrack: () => void;
  onOpenAccount: () => void;
}

export function Footer({ settings, onOpenTrack, onOpenAccount }: FooterProps) {
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (!policyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPolicyModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [policyModal]);

  const phone = settings.phone || '01617659717';
  const whatsapp = (settings.whatsapp || phone).replace(/\D/g, '');
  const waUrl = `https://wa.me/${whatsapp.startsWith('88') ? whatsapp : `88${whatsapp}`}`;

  const tagline =
    settings.tagline?.trim() || settings.store_tagline?.trim() || 'অনলাইনে পছন্দের পণ্য খুঁজুন';
  const activePayLabels = [
    settings.cod_on !== false ? 'ক্যাশ অন ডেলিভারি' : null,
    settings.bkash_on && settings.bkash?.trim() ? 'বিকাশ' : null,
    settings.nagad_on && settings.nagad?.trim() ? 'নগদ' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <footer className="mmb-premium-footer mt-auto pb-16 md:pb-0">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="mmb-footer-brand md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                  alt={settings.store_name || 'MM BAZAAR'}
                  className="mmb-footer-logo w-11 h-11 object-contain shrink-0 rounded-lg bg-white p-1"
                />
                <div className="flex flex-col">
                  <span className="mmb-footer-title text-xl font-extrabold leading-none tracking-[0.06em] text-[#FAF8F4]">
                    {settings.store_name || 'MM BAZAAR'}
                  </span>
                  <span className="text-xs font-medium text-[#D4C8B8] mt-1">
                    {tagline}
                  </span>
                </div>
              </div>
              <p className="text-sm leading-7 text-[#D4C8B8] max-w-md">
                {settings.seo_desc ||
                  'MM BAZAAR-এ বিভিন্ন ক্যাটাগরির পণ্য দেখুন এবং পণ্যের বিবরণ জেনে সহজেই অনলাইনে অর্ডার করুন।'}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-[#FAF8F4]">
                <a
                  href={`tel:${phone.replace(/\D/g, '')}`}
                  className="inline-flex items-center gap-1.5 hover:text-[#C5A46D] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#C5A46D]" />
                  <span className="tabular-nums">{phone}</span>
                </a>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#C5A46D] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#C5A46D]" />
                  <span>WhatsApp</span>
                </a>
                <PWAInstallButton variant="compact" />
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C5A46D]">
                গ্রাহক সেবা
              </h3>
              <ul className="space-y-2.5 text-sm text-[#E8E0D4]">
                <li>
                  <button type="button" onClick={onOpenTrack} className="hover:text-white transition-colors">
                    অর্ডার ট্র্যাক করুন
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenAccount} className="hover:text-white transition-colors">
                    আমার অ্যাকাউন্ট
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyModal({
                        title: 'রিটার্ন ও রিফান্ড পলিসি',
                        body: settings.policy_return || 'রিটার্নের যোগ্যতা ও প্রক্রিয়া জানতে আমাদের সাথে যোগাযোগ করুন।',
                      })
                    }
                    className="hover:text-white transition-colors"
                  >
                    রিটার্ন পলিসি
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C5A46D]">
                তথ্য ও যোগাযোগ
              </h3>
              <ul className="space-y-2.5 text-sm text-[#E8E0D4]">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyModal({
                        title: 'আমাদের সম্পর্কে',
                        body: settings.policy_about || 'MM BAZAAR-এ বিভিন্ন ক্যাটাগরির পণ্য দেখুন এবং পণ্যের বিবরণ জেনে অনলাইনে অর্ডার করুন।',
                      })
                    }
                    className="hover:text-white transition-colors"
                  >
                    আমাদের সম্পর্কে
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyModal({
                        title: 'প্রাইভেসি পলিসি',
                        body: settings.policy_privacy || 'আমরা গ্রাহকদের তথ্যের গোপনীয়তাকে সর্বোচ্চ গুরুত্ব দিই।',
                      })
                    }
                    className="hover:text-white transition-colors"
                  >
                    প্রাইভেসি পলিসি
                  </button>
                </li>
                <li className="flex flex-wrap items-center gap-4 pt-1">
                  <a
                    href="https://www.facebook.com/profile.php?id=61596001466743"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#C5A46D] transition-colors"
                  >
                    Facebook
                  </a>
                  <a
                    href="https://www.youtube.com/@mm-bazaar"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#C5A46D] transition-colors"
                  >
                    YouTube
                  </a>
                  <a
                    href="https://www.tiktok.com/@mmbazaar2026"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#C5A46D] transition-colors"
                  >
                    TikTok
                  </a>
                  <a
                    href="https://share.google/5HJY8f60n2tOjSrXX"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#C5A46D] transition-colors"
                  >
                    Google Business
                  </a>
                </li>
                <li>
                  <a href="/about.html" className="text-xs font-medium underline underline-offset-4 hover:text-[#C5A46D] transition-colors">
                    MM BAZAAR সম্পর্কে বিস্তারিত
                  </a>
                </li>
                <li>
                  <a href="/policies.html" className="text-xs font-medium underline underline-offset-4 hover:text-[#C5A46D] transition-colors">
                    ডেলিভারি, পেমেন্ট ও রিটার্ন পলিসি
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mmb-footer-legal mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#D4C8B8]">
            <p>© {new Date().getFullYear()} {settings.store_name || 'MM BAZAAR'}. সর্বস্বত্ব সংরক্ষিত।</p>
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
              <span>পেমেন্ট পদ্ধতি: {activePayLabels || 'চেকআউটে দেখুন'}</span>
            </p>
          </div>
        </div>
      </footer>

      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#1F1915]/60 backdrop-blur-xs"
            onClick={() => setPolicyModal(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mmb-policy-modal-title"
            className="relative w-full max-w-lg max-h-[80vh] bg-white rounded-2xl border border-[#E8E0D4] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E0D4]">
              <h3 id="mmb-policy-modal-title" className="text-lg font-bold text-[#1F1915]">
                {policyModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="w-10 h-10 rounded-lg text-[#4A3F36] hover:bg-[#F3EFE8] flex items-center justify-center transition-colors"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-sm leading-relaxed text-[#4A3F36] whitespace-pre-line">
              {policyModal.body}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
