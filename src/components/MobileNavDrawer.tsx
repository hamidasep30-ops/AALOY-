import { useEffect } from 'react';
import { Lock, X } from 'lucide-react';
import { Language, StoreSettings, TRANSLATIONS } from '../data/storeData';

interface MobileNavDrawerProps {
  open: boolean;
  lang: Language;
  settings: StoreSettings;
  onClose: () => void;
  onOpenAdmin: () => void;
}

export function MobileNavDrawer({
  open,
  lang,
  settings,
  onClose,
  onOpenAdmin,
}: MobileNavDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const t = TRANSLATIONS[lang];

  return (
    <div
      className="fixed inset-0 z-50 flex bg-light-on-surface/50 md:hidden animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
      onClick={onClose}
    >
      <div
        className="h-full w-72 bg-light-surface-container-lowest text-light-on-surface border-r border-light-outline-variant p-6 flex flex-col animate-drawer-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-light-outline-variant">
          <div className="flex items-baseline gap-2">
            <span className="font-headline text-title-lg text-light-primary tracking-wider">
              {settings.brandName}
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant">
              {settings.brandNameBn}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full hover:bg-light-surface-container flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex flex-col gap-5 pt-6">
          <a
            href="#top"
            onClick={onClose}
            className="font-body text-title-md text-light-on-surface hover:text-light-primary transition-colors"
          >
            {t.navHome}
          </a>
          <a
            href="#categories"
            onClick={onClose}
            className="font-body text-title-md text-light-on-surface hover:text-light-primary transition-colors"
          >
            {t.navCategories}
          </a>
          <a
            href="#catalog"
            onClick={onClose}
            className="font-body text-title-md text-light-on-surface hover:text-light-primary transition-colors"
          >
            {t.navShop}
          </a>
          <a
            href="#footer"
            onClick={onClose}
            className="font-body text-title-md text-light-on-surface hover:text-light-primary transition-colors"
          >
            {t.navAbout}
          </a>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-2 font-body text-title-md text-light-primary hover:underline underline-offset-4 text-left cursor-pointer"
          >
            <Lock className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{t.adminLink}</span>
          </button>
        </nav>

        <div className="mt-auto pt-6 border-t border-light-outline-variant flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            {lang === 'en' ? settings.showroomHoursEn : settings.showroomHoursBn}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            {settings.contactEmail}
          </span>
        </div>
      </div>
    </div>
  );
}
