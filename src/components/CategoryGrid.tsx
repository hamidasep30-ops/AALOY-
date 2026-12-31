import { CategoryRecord, Language, Product, TRANSLATIONS } from '../data/storeData';
import { SafeImage } from './SafeImage';

interface CategoryGridProps {
  lang: Language;
  categories: CategoryRecord[];
  products: Product[];
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
}

export function CategoryGrid({
  lang,
  categories,
  products,
  activeCategory,
  onSelectCategory,
}: CategoryGridProps) {
  const t = TRANSLATIONS[lang];

  return (
    <section
      id="categories"
      className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 md:py-12 scroll-mt-20"
    >
      <div className="flex items-end justify-between gap-4 mb-5 md:mb-8">
        <div>
          <span className="hidden md:inline-block font-body text-label-sm tracking-wider text-light-on-surface-variant">
            {t.catEyebrow}
          </span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface md:mt-1 text-balance">
            {t.catHeading}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className="font-body text-label-sm md:text-label-lg text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
        >
          {t.viewAllCat}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 items-stretch">
        {categories.map((cat, index) => {
          const isActive = activeCategory === cat.id;
          const count = products.filter((p) => p.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              style={{ animationDelay: `${Math.min(index * 70, 350)}ms` }}
              className={`group animate-product-reveal text-left rounded-lg p-3 md:p-4 flex flex-col gap-2.5 md:gap-3 h-full transition-all duration-300 ease-out hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                isActive
                  ? 'bg-light-surface-container-high ring-1 ring-light-primary/40'
                  : 'bg-light-surface-container hover:bg-light-surface-container-high'
              }`}
            >
              <div className="product-img-frame w-full h-24 sm:h-32 md:h-40 rounded-sm md:rounded-md bg-light-surface-container-high">
                <SafeImage
                  src={cat.image}
                  alt={cat[lang].name}
                  className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.09]"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <h3 className="font-body text-label-lg md:text-title-md text-light-on-surface">
                  {cat[lang].name}
                </h3>
                <p className="hidden md:block font-body text-label-sm text-light-on-surface-variant tabular-nums">
                  {t.piecesCount(count)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
