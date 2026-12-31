import { Eye, Search, SearchX, Star } from 'lucide-react';
import {
  CategoryRecord,
  Language,
  Product,
  ReviewStats,
  SortOption,
  TRANSLATIONS,
  formatPrice,
} from '../data/storeData';
import { SafeImage } from './SafeImage';

interface ProductCatalogProps {
  lang: Language;
  categories: CategoryRecord[];
  products: Product[];
  reviewStats: Record<string, ReviewStats>;
  activeCategory: string;
  searchQuery: string;
  sortOption: SortOption;
  onSelectCategory: (cat: string) => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: SortOption) => void;
  onResetFilters: () => void;
  onOpenProduct: (product: Product, focusReviews?: boolean) => void;
  onAddToCart: (productId: string) => void;
}

export function ProductCatalog({
  lang,
  categories,
  products,
  reviewStats,
  activeCategory,
  searchQuery,
  sortOption,
  onSelectCategory,
  onSearchChange,
  onSortChange,
  onResetFilters,
  onOpenProduct,
  onAddToCart,
}: ProductCatalogProps) {
  const t = TRANSLATIONS[lang];

  return (
    <section
      id="catalog"
      className="max-w-[1280px] mx-auto px-4 md:px-8 pb-14 md:pb-16 scroll-mt-20"
    >
      <div className="flex flex-col gap-5 md:gap-6 mb-6 md:mb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 md:gap-6">
          <div>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              {t.catalogHeading}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {t.showing(products.length)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 md:gap-4">
            <form
              onSubmit={(e) => e.preventDefault()}
              role="search"
              className="flex items-center w-full sm:w-72 md:w-80 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 md:py-2 focus-within:border-light-primary transition-colors"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label={t.searchPlaceholder}
                placeholder={t.searchPlaceholder}
                className="flex-1 min-w-0 bg-transparent border-none outline-none font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant"
              />
              <Search
                className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0 ml-2"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </form>

            <select
              value={sortOption}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort products"
              className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 md:py-2 font-body text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="low">{t.sortLow}</option>
              <option value="high">{t.sortHigh}</option>
              <option value="under2000">{t.sortUnder}</option>
            </select>
          </div>
        </div>

        {/* Category Filter Buttons */}
        <div
          className="flex items-center gap-2 md:gap-3 overflow-x-auto md:flex-wrap pb-1 no-scrollbar"
          role="group"
          aria-label="Filter by category"
        >
          <button
            type="button"
            aria-pressed={activeCategory === 'all'}
            onClick={() => onSelectCategory('all')}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-body text-label-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
              activeCategory === 'all'
                ? 'bg-light-primary text-light-on-primary'
                : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            {t.chipAll}
          </button>

          {categories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCategory(cat.id)}
                className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-body text-label-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                {cat[lang].chipLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Grid or Empty State */}
      {products.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-10 md:p-12 text-center flex flex-col items-center gap-3">
          <SearchX
            className="w-9 h-9 text-light-on-surface-variant"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <p className="font-headline text-title-lg text-light-on-surface">{t.emptyTitle}</p>
          <p className="font-body text-body-md text-light-on-surface-variant">{t.emptyDesc}</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-light-primary"
          >
            {t.emptyBtn}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 items-stretch">
          {products.map((product, index) => {
            const locale = product[lang];
            const outOfStock = product.inStock === false;
            const stats = reviewStats[product.id];
            const hasReviews = stats && stats.count > 0;
            const staggerDelay = `${Math.min(index * 75, 450)}ms`;

            return (
              <article
                key={product.id}
                style={{ animationDelay: staggerDelay }}
                className="group animate-product-reveal rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3.5 md:p-4 flex flex-col justify-between gap-4 h-full transition-all duration-300 ease-out hover:-translate-y-1 hover:border-light-primary/35 hover:shadow-[0_14px_30px_-14px_rgba(94,30,36,0.2)]"
              >
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product, false)}
                    aria-label={locale.name}
                    className="product-img-frame block w-full rounded-md bg-light-surface-container aspect-square cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <SafeImage
                      src={product.image}
                      alt={locale.name}
                      className={`w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.09] ${
                        outOfStock ? 'opacity-70 grayscale-[20%]' : ''
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-light-primary/40 via-light-primary/5 to-transparent opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 z-[1]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-2.5 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 ease-out inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest/95 text-light-primary font-body text-label-sm shadow-sm whitespace-nowrap z-[3]"
                    >
                      <Eye className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>{t.detailsBtn}</span>
                    </span>
                  </button>

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-body text-label-sm text-light-on-surface-variant block">
                        {locale.catLabel}
                        {outOfStock && ` · ${t.outOfStock}`}
                      </span>
                      <h3 className="font-body text-title-md text-light-on-surface mt-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product, false)}
                          className="text-left hover:text-light-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
                        >
                          {locale.name}
                        </button>
                      </h3>
                    </div>
                    <span className="font-body text-title-md text-light-primary tabular-nums whitespace-nowrap shrink-0">
                      {formatPrice(product.price)}
                    </span>
                  </div>

                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {locale.short}
                  </p>

                  {/* Product Rating & Review Summary directly under each product */}
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product, true)}
                    className="self-start inline-flex items-center gap-1.5 font-body text-label-sm text-light-on-surface-variant hover:text-light-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
                  >
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            hasReviews && n <= Math.round(stats.average)
                              ? 'fill-light-primary text-light-primary'
                              : 'text-light-outline-variant'
                          }`}
                          strokeWidth={1.75}
                        />
                      ))}
                    </span>
                    {hasReviews ? (
                      <span className="tabular-nums">
                        {stats.average.toFixed(1)} · {t.reviewCount(stats.count)}
                      </span>
                    ) : (
                      <span>
                        {t.noReviewsYet} · {t.writeReview}
                      </span>
                    )}
                  </button>
                </div>

                <footer className="flex items-center gap-2 pt-3 border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product, false)}
                    className="px-4 py-2.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    {t.detailsBtn}
                  </button>
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => onAddToCart(product.id)}
                    className={`flex-1 py-2.5 px-4 rounded-full font-body text-label-lg whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-light-primary ${
                      outOfStock
                        ? 'bg-light-surface-container-high text-light-on-surface-variant cursor-not-allowed'
                        : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                    }`}
                  >
                    {outOfStock ? t.outOfStock : t.addToCart}
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
