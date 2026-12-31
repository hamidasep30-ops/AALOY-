import { Leaf, Palette, Truck } from 'lucide-react';
import { Language, TRANSLATIONS } from '../data/storeData';

interface ValueStripProps {
  lang: Language;
}

export function ValueStrip({ lang }: ValueStripProps) {
  const t = TRANSLATIONS[lang];

  const pillars = [
    { icon: Palette, title: t.pillar1Title, desc: t.pillar1Desc },
    { icon: Leaf, title: t.pillar2Title, desc: t.pillar2Desc },
    { icon: Truck, title: t.pillar3Title, desc: t.pillar3Desc },
  ];

  return (
    <section className="hidden sm:block border-y border-light-outline-variant bg-light-surface-container-low">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        {pillars.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-center gap-4">
            <Icon
              className="w-6 h-6 text-light-primary shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="flex flex-col">
              <span className="font-body text-title-md text-light-on-surface">{title}</span>
              <span className="font-body text-body-md text-light-on-surface-variant">{desc}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
