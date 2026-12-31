import { useMemo, useState } from 'react';
import { Eye, EyeOff, Search, Star, Trash2 } from 'lucide-react';
import type { Language, Product, ReviewRecord } from '../../types';
import { apiRequest } from '../../lib/api';
import { ADMIN_TEXT } from './adminI18n';

interface ReviewsViewProps {
  lang: Language;
  reviews: ReviewRecord[];
  products: Product[];
  onRefresh: () => Promise<void>;
}

type StatusFilter = 'all' | 'approved' | 'hidden';

export function ReviewsView({ lang, reviews, products, onRefresh }: ReviewsViewProps) {
  const t = ADMIN_TEXT[lang];
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (productFilter !== 'all' && r.productId !== productFilter) return false;
      if (statusFilter === 'approved' && !r.approved) return false;
      if (statusFilter === 'hidden' && r.approved) return false;
      if (q) {
        const prod = productMap.get(r.productId);
        const hay =
          `${r.authorName} ${r.comment} ${prod?.en.name ?? ''} ${prod?.bn.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, productFilter, statusFilter, search, productMap]);

  const handleToggleApproved = async (review: ReviewRecord) => {
    setError(null);
    setBusyId(review.id);
    try {
      await apiRequest(`/api/admin/reviews/${encodeURIComponent(review.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ approved: !review.approved }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update review.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (review: ReviewRecord) => {
    setError(null);
    setBusyId(review.id);
    try {
      await apiRequest(`/api/admin/reviews/${encodeURIComponent(review.id)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete review.');
    } finally {
      setBusyId(null);
    }
  };

  const filterProducts = useMemo(() => {
    if (products.length > 0) return products;
    const seen = new Map<string, string>();
    for (const r of reviews) {
      if (!seen.has(r.productId)) seen.set(r.productId, r.productId);
    }
    return Array.from(seen.keys()).map((id) => ({ id, label: id }));
  }, [products, reviews]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'রিভিউ বা গ্রাহকের নাম খুঁজুন...' : 'Search reviews or authors...'}
            className="w-full rounded-full border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </div>

        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-body text-label-sm text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
        >
          <option value="all">{lang === 'bn' ? 'সব পণ্য' : 'All Products'}</option>
          {filterProducts.map((p) => {
            if ('en' in p) {
              return (
                <option key={p.id} value={p.id}>
                  {lang === 'bn' ? p.bn.name : p.en.name}
                </option>
              );
            }
            return (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            );
          })}
        </select>

        <div className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest p-0.5 self-start">
          {(['all', 'approved', 'hidden'] as const).map((status) => {
            const active = statusFilter === status;
            const label =
              status === 'all'
                ? lang === 'bn'
                  ? 'সব'
                  : 'All'
                : status === 'approved'
                  ? t.visible
                  : t.hidden;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-1.5 rounded-full font-body text-label-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-2.5 text-label-sm">
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest py-12 px-6 text-center">
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.noReviewsAdmin}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((review) => {
            const prod = productMap.get(review.productId);
            const productName = prod
              ? lang === 'bn'
                ? prod.bn.name
                : prod.en.name
              : review.productId;
            const isBusy = busyId === review.id;

            return (
              <article
                key={review.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col gap-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-headline text-title-sm text-light-on-surface">
                      {review.authorName}
                    </span>
                    <span className="text-light-outline">·</span>
                    <span className="font-body text-label-sm text-light-primary">
                      {productName}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-label-sm ${
                        review.approved
                          ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                          : 'bg-light-surface-container-high text-light-on-surface-variant'
                      }`}
                    >
                      {review.approved ? t.visible : t.hidden}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleApproved(review)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant hover:bg-light-surface-container text-label-sm text-light-on-surface disabled:opacity-50 cursor-pointer"
                    >
                      {review.approved ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.hide}</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.approve}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(review)}
                      aria-label={`${t.deleteProduct} ${review.authorName}`}
                      className="w-8 h-8 rounded-full hover:bg-light-error-container text-light-error disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= review.rating
                          ? 'fill-light-primary text-light-primary'
                          : 'text-light-outline-variant'
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ))}
                </div>

                <p className="font-body text-body-md text-light-on-surface leading-relaxed whitespace-pre-wrap">
                  {review.comment}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
