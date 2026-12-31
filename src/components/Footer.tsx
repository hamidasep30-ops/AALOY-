import { Lock } from 'lucide-react';
import { CategoryRecord, Language, StoreSettings, TRANSLATIONS } from '../data/storeData';

interface FooterProps {
  lang: Language;
  settings: StoreSettings;
  categories: CategoryRecord[];
  onSelectCategory: (cat: string) => void;
  onOpenAdmin: () => void;
}

export function Footer({
  lang,
  settings,
  categories,
  onSelectCategory,
  onOpenAdmin,
}: FooterProps) {
  const t = TRANSLATIONS[lang];

  return (
    <footer id="footer" className="bg-light-inverse-surface text-light-inverse-on-surface">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-10 md:py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 flex flex-col gap-3">
          <span className="font-headline text-title-md md:text-title-lg text-light-inverse-on-surface">
            {settings.brandName} — {settings.brandNameBn}
          </span>
          <p className="font-body text-body-md text-light-inverse-on-surface/80 max-w-prose">
            {lang === 'en' ? settings.footerDescEn : settings.footerDescBn}
          </p>
        </div>

        <div className="md:col-span-3 flex flex-col items-start gap-2">
          <span className="font-body text-label-lg text-light-inverse-on-surface mb-1">
            {t.footerShop}
          </span>
          {categories.slice(0, 5).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="font-body text-body-md text-light-inverse-on-surface/80 hover:text-light-inverse-on-surface hover:underline underline-offset-4 cursor-pointer transition-colors"
            >
              {cat[lang].name}
            </button>
          ))}
        </div>

        <div className="md:col-span-4 flex flex-col items-start gap-2">
          <span className="font-body text-label-lg text-light-inverse-on-surface mb-1">
            {t.footerSupport}
          </span>
          <span className="font-body text-body-md text-light-inverse-on-surface/80">
            {lang === 'en' ? settings.showroomHoursEn : settings.showroomHoursBn}
          </span>
          <a
            href={`mailto:${settings.contactEmail}`}
            className="font-mono text-mono-sm text-light-inverse-on-surface/80 hover:text-light-inverse-on-surface transition-colors"
          >
            {settings.contactEmail} · {settings.contactPhone}
          </a>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="mt-3 inline-flex items-center gap-1.5 font-body text-label-sm text-light-inverse-on-surface/80 hover:text-light-inverse-on-surface underline underline-offset-4 cursor-pointer transition-colors"
          >
            <Lock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{t.adminLink}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
