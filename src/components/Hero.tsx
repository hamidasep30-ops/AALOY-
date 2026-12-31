import { ArrowRight } from 'lucide-react';
import { Language, StoreSettings } from '../data/storeData';
import { SafeImage } from './SafeImage';

interface HeroProps {
  lang: Language;
  settings: StoreSettings;
}

export function Hero({ lang, settings }: HeroProps) {
  const eyebrow = lang === 'en' ? settings.heroEyebrowEn : settings.heroEyebrowBn;
  const title = lang === 'en' ? settings.heroTitleEn : settings.heroTitleBn;
  const subtitle = lang === 'en' ? settings.heroSubtitleEn : settings.heroSubtitleBn;
  const cta = lang === 'en' ? settings.heroCtaEn : settings.heroCtaBn;
  const secondary = lang === 'en' ? settings.heroSecondaryEn : settings.heroSecondaryBn;

  return (
    <section className="max-w-[1280px] mx-auto px-4 md:px-8 pt-4 md:pt-8 pb-6 md:pb-12">
      <div className="rounded-xl overflow-hidden bg-light-primary-container text-light-on-primary-container flex flex-col-reverse md:grid md:grid-cols-12 items-stretch">
        <div className="md:col-span-6 p-6 md:p-12 flex flex-col items-start justify-center gap-4 md:gap-6">
          {eyebrow && (
            <span className="font-body text-label-sm tracking-widest text-light-on-primary-container/90">
              {eyebrow}
            </span>
          )}
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-primary-container text-balance">
            {title}
          </h1>
          {subtitle && (
            <p className="font-body text-body-md md:text-body-lg text-light-on-primary-container/95 max-w-prose text-pretty">
              {subtitle}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 pt-1 md:pt-2">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 px-5 py-2.5 md:px-6 md:py-3 rounded-full bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="font-body text-label-lg">{cta}</span>
              <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
            </a>
            {secondary && (
              <a
                href="#categories"
                className="hidden sm:inline-block font-body text-label-lg text-light-on-primary-container underline underline-offset-4 hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm"
              >
                {secondary}
              </a>
            )}
          </div>
        </div>

        <div className="md:col-span-6 h-56 sm:h-72 md:h-auto md:min-h-[440px] overflow-hidden">
          <SafeImage
            src={settings.heroImage}
            alt={title}
            className="w-full h-full object-cover object-center animate-hero-ken-burns"
          />
        </div>
      </div>
    </section>
  );
}
