import { Menu, ShoppingBag } from 'lucide-react';
import { Language, StoreSettings, TRANSLATIONS } from '../data/storeData';

interface HeaderProps {
  lang: Language;
  settings: StoreSettings;
  cartCount: number;
  onLanguageChange: (lang: Language) => void;
  onOpenCart: () => void;
  onOpenMobileMenu: () => void;
}

export function Header({
  lang,
  settings,
  cartCount,
  onLanguageChange,
  onOpenCart,
  onOpenMobileMenu,
}: HeaderProps) {
  const t = TRANSLATIONS[lang];

  return (
    <header className="sticky top-0 z-30 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 h-16 md:h-20 flex items-center justify-between gap-4 md:gap-8">
        {/* Left: Mobile hamburger + brand wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-light-surface-container text-light-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <a
            href="#top"
            className="flex items-baseline gap-1.5 md:gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            <span className="font-headline text-title-md md:text-title-lg tracking-wider text-light-primary">
              {settings.brandName}
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant">
              {settings.brandNameBn}
            </span>
          </a>
        </div>

        {/* Center: Desktop Navigation Links */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-8">
          <a
            href="#top"
            className="font-body text-label-lg text-light-primary whitespace-nowrap shrink-0 hover:underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            {t.navHome}
          </a>
          <a
            href="#categories"
            className="font-body text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            {t.navCategories}
          </a>
          <a
            href="#catalog"
            className="font-body text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            {t.navShop}
          </a>
          <a
            href="#footer"
            className="font-body text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            {t.navAbout}
          </a>
        </nav>

        {/* Right: Language Switcher + Cart Button */}
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <div
            className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest p-0.5 md:p-1"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              aria-pressed={lang === 'en'}
              className={`px-2.5 md:px-3 py-1 rounded-full font-body text-label-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                lang === 'en'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('bn')}
              aria-pressed={lang === 'bn'}
              className={`px-2.5 md:px-3 py-1 rounded-full font-body text-label-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                lang === 'bn'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`${t.cartBtn} (${cartCount})`}
            className="relative inline-flex items-center justify-center gap-2 w-10 h-10 md:w-auto md:h-auto md:px-4 md:py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-light-primary"
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="hidden md:inline font-body text-label-lg">{t.cartBtn}</span>
            <span className="absolute -top-1 -right-1 md:static md:top-auto md:right-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant md:border-none font-mono text-mono-sm tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
