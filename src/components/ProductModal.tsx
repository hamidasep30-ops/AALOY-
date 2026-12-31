import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Minus, Plus, Star, X, XCircle } from 'lucide-react';
import {
  Language,
  Product,
  ReviewRecord,
  ReviewStats,
  TRANSLATIONS,
  formatPrice,
} from '../data/storeData';
import { apiRequest } from '../lib/api';
import { SafeImage } from './SafeImage';

interface ProductModalProps {
  product: Product | null;
  lang: Language;
  focusReviews?: boolean;
  onClose: () => void;
  onAddToCart: (productId: string, qty: number) => void;
  onReviewSubmitted?: (productId: string, stats: ReviewStats) => void;
}

export function ProductModal({
  product,
  lang,
  focusReviews = false,
  onClose,
  onAddToCart,
  onReviewSubmitted,
}: ProductModalProps) {
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [stats, setStats] = useState<ReviewStats>({ average: 0, count: 0 });
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Review form state
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const reviewsSectionRef = useRef<HTMLDivElement | null>(null);

  const fetchReviews = useCallback(async (productId: string) => {
    setLoadingReviews(true);
    try {
      const data = await apiRequest<{ reviews: ReviewRecord[]; stats: ReviewStats }>(
        `/api/products/${encodeURIComponent(productId)}/reviews`
      );
      setReviews(data.reviews);
      setStats(data.stats);
    } catch {
      setReviews([]);
      setStats({ average: 0, count: 0 });
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    setQty(1);
    setReviewError(null);
    setReviewSuccess(false);
    setComment('');
    setRating(5);
    if (product?.id) {
      fetchReviews(product.id);
    }
  }, [product?.id, fetchReviews]);

  useEffect(() => {
    if (product && focusReviews && reviewsSectionRef.current) {
      const timer = setTimeout(() => {
        reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [product, focusReviews]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const t = TRANSLATIONS[lang];
  const locale = product[lang];
  const outOfStock = product.inStock === false;
  const activeStars = hoverRating || rating;

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setReviewError(null);
    setReviewSuccess(false);

    if (!authorName.trim() || !comment.trim() || rating < 1 || rating > 5) {
      setReviewError(t.reviewValidation);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ review: ReviewRecord; stats: ReviewStats }>(
        `/api/products/${encodeURIComponent(product.id)}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            authorName: authorName.trim(),
            rating,
            comment: comment.trim(),
          }),
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setStats(res.stats);
      setAuthorName('');
      setComment('');
      setRating(5);
      setReviewSuccess(true);
      onReviewSubmitted?.(product.id, res.stats);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/50 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Product Split */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-6 product-img-frame bg-light-surface-container aspect-square md:aspect-auto md:min-h-[380px] group">
            <SafeImage
              key={product.id}
              src={product.image}
              alt={locale.name}
              className="w-full h-full object-cover animate-modal-img-reveal transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
            />
          </div>

          <div className="md:col-span-6 p-6 md:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  {locale.catLabel}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close details"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-light-surface-container text-light-on-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <h3
                id="product-modal-title"
                className="font-headline text-headline-md text-light-on-surface"
              >
                {locale.name}
              </h3>

              <div className="flex items-center gap-3 flex-wrap">
                <p className="font-body text-title-lg text-light-primary tabular-nums">
                  {formatPrice(product.price)}
                </p>
                {stats.count > 0 && (
                  <span className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface-variant tabular-nums">
                    <Star
                      className="w-3.5 h-3.5 fill-light-primary text-light-primary"
                      aria-hidden="true"
                    />
                    {stats.average.toFixed(1)} · {t.reviewCount(stats.count)}
                  </span>
                )}
              </div>

              {outOfStock ? (
                <div className="inline-flex items-center gap-1.5 self-start text-light-on-error-container bg-light-error-container px-3 py-1 rounded-full font-body text-label-sm">
                  <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{t.outOfStock}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 self-start text-light-on-tertiary-container bg-light-tertiary-container px-3 py-1 rounded-full font-body text-label-sm">
                  <CheckCircle2
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{t.inStock}</span>
                </div>
              )}

              <p className="font-body text-body-md text-light-on-surface-variant pt-1 leading-relaxed">
                {locale.details}
              </p>

              <p className="font-mono text-mono-sm text-light-on-surface-variant pt-1 border-t border-light-outline-variant/60 mt-1">
                {locale.material}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {!outOfStock && (
                <div className="flex items-center justify-between">
                  <span className="font-body text-label-lg text-light-on-surface">
                    {t.quantityLabel}
                  </span>
                  <div className="inline-flex items-center gap-2 rounded-full border border-light-outline-variant bg-light-surface p-1">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-8 h-8 rounded-full bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span className="font-mono text-mono-sm tabular-nums w-6 text-center">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="w-8 h-8 rounded-full bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(product.id, qty);
                  onClose();
                }}
                className={`w-full py-3 px-6 rounded-full font-body text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-light-primary ${
                  outOfStock
                    ? 'bg-light-surface-container-high text-light-on-surface-variant cursor-not-allowed'
                    : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                }`}
              >
                {outOfStock ? t.outOfStock : `${t.addToCart} · ${formatPrice(product.price * qty)}`}
              </button>
            </div>
          </div>
        </div>

        {/* Customer Reviews Section directly below product details */}
        <div
          ref={reviewsSectionRef}
          className="border-t border-light-outline-variant bg-light-surface-container-low/50 p-6 md:p-8 flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-headline text-title-lg text-light-on-surface">
                {t.reviewsTitle}
              </h4>
              <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums mt-0.5">
                {stats.count > 0
                  ? `${stats.average.toFixed(1)} / 5 · ${t.reviewCount(stats.count)}`
                  : t.noReviewsYet}
              </p>
            </div>
          </div>

          {/* Write a Review Form */}
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col gap-4"
          >
            <h5 className="font-body font-semibold text-title-md text-light-on-surface">
              {t.writeReview}
            </h5>

            {reviewSuccess && (
              <div className="flex items-center gap-2 rounded-md bg-light-tertiary-container text-light-on-tertiary-container px-3.5 py-2 font-body text-label-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.reviewThanks}</span>
              </div>
            )}
            {reviewError && (
              <p
                role="alert"
                className="rounded-md bg-light-error-container text-light-on-error-container px-3.5 py-2 font-body text-label-sm"
              >
                {reviewError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  {t.yourRating}
                </span>
                <div className="flex items-center gap-1" role="group" aria-label={t.yourRating}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                      className="p-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= activeStars
                            ? 'fill-light-primary text-light-primary'
                            : 'text-light-outline-variant'
                        }`}
                        strokeWidth={1.6}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex-1 flex flex-col gap-1 font-body text-label-sm text-light-on-surface-variant">
                {t.reviewerName}
                <input
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 font-body text-label-sm text-light-on-surface-variant">
              {t.reviewComment}
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.reviewCommentPh}
                className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none resize-none"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg transition-colors cursor-pointer"
              >
                {submitting ? t.submittingReview : t.submitReview}
              </button>
            </div>
          </form>

          {/* Existing Reviews List */}
          {loadingReviews ? (
            <div className="h-20 rounded-lg bg-light-surface-container animate-pulse" />
          ) : reviews.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant text-center py-4">
              {t.beFirstReview}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-body font-semibold text-body-md text-light-on-surface">
                        {rev.authorName}
                      </span>
                      <span className="inline-flex items-center gap-0.5" aria-label={`${rev.rating} / 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= rev.rating
                                ? 'fill-light-primary text-light-primary'
                                : 'text-light-outline-variant'
                            }`}
                            strokeWidth={1.75}
                          />
                        ))}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
                    {rev.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
