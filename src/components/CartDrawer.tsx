import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CartItem,
  Language,
  OrderRecord,
  PaymentMethod,
  Product,
  TRANSLATIONS,
  formatPrice,
} from '../data/storeData';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  lang: Language;
  products: Product[];
  deliveryCharge: number;
  cart: CartItem[];
  lastOrder: OrderRecord | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onPlaceOrder: (order: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
  }) => Promise<OrderRecord>;
}

export function CartDrawer({
  open,
  lang,
  products,
  deliveryCharge,
  cart,
  lastOrder,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}: CartDrawerProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && cart.length > 0 && confirmedOrder) {
      setConfirmedOrder(null);
    }
  }, [open, cart.length, confirmedOrder]);

  if (!open) return null;

  const t = TRANSLATIONS[lang];

  const resolvedItems = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.id);
      if (!product) return null;
      return { item, product };
    })
    .filter((x): x is { item: CartItem; product: Product } => x !== null);

  const subtotal = resolvedItems.reduce((sum, { item, product }) => sum + product.price * item.qty, 0);
  const delivery = resolvedItems.length > 0 ? deliveryCharge : 0;
  const total = subtotal + delivery;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (resolvedItems.length === 0 || submitting) return;

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedAddress = address.trim();

    if (!trimmedName || !trimmedPhone || !trimmedAddress) {
      setFormError(t.validationError);
      return;
    }

    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setFormError(t.phoneError);
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const created = await onPlaceOrder({
        customerName: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
        paymentMethod,
      });
      setConfirmedOrder(created);
      setName('');
      setPhone('');
      setAddress('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const paymentLabel = (method: PaymentMethod) => {
    if (method === 'bkash') return t.payBkash;
    if (method === 'card') return t.payCard;
    return t.payCod;
  };

  const handleContinue = () => {
    setConfirmedOrder(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-light-on-surface/50 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-light-surface-container-lowest text-light-on-surface border-l border-light-outline-variant flex flex-col animate-drawer-right"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-5 md:px-6 py-4 md:py-5 border-b border-light-outline-variant flex items-center justify-between shrink-0">
          <h2 id="cart-drawer-title" className="font-headline text-title-md md:text-title-lg text-light-on-surface">
            {t.drawerTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-light-surface-container text-light-on-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 p-5 md:p-6 flex flex-col gap-6 overflow-y-auto">
          {confirmedOrder ? (
            <div className="rounded-lg bg-light-tertiary-container text-light-on-tertiary-container p-6 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-9 h-9 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-headline text-title-lg">{t.orderSuccessTitle}</h3>
              <p className="font-body text-body-md">
                {t.orderSuccessMsg(confirmedOrder.customerName, confirmedOrder.orderNumber)}
              </p>

              <div className="w-full mt-2 pt-3 border-t border-light-on-tertiary-container/20 text-left flex flex-col gap-2 font-body text-body-md">
                <div className="flex justify-between gap-2">
                  <span className="opacity-75">{t.orderIdLabel}</span>
                  <span className="font-mono text-mono-sm font-medium">
                    {confirmedOrder.orderNumber}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="opacity-75">{t.paymentLabel}</span>
                  <span>{paymentLabel(confirmedOrder.paymentMethod)}</span>
                </div>
                <div className="flex flex-col gap-1 pt-2 border-t border-light-on-tertiary-container/15">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2 text-label-sm">
                      <span className="truncate">
                        {lang === 'en' ? item.nameEn : item.nameBn} × {item.qty}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatPrice(item.price * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between gap-2 pt-2 border-t border-light-on-tertiary-container/20 font-semibold">
                  <span>{t.totalLabel}</span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleContinue}
                className="mt-3 px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg transition-colors cursor-pointer"
              >
                {t.continueBtn}
              </button>
            </div>
          ) : (
            <>
              {resolvedItems.length === 0 ? (
                <div className="py-8 text-center flex flex-col items-center gap-3">
                  <p className="font-body text-body-md text-light-on-surface-variant max-w-[260px]">
                    {t.cartEmpty}
                  </p>
                  <div className="flex flex-col items-center gap-2 mt-1">
                    <a
                      href="#catalog"
                      onClick={onClose}
                      className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg transition-colors"
                    >
                      {t.emptyCartCta}
                    </a>
                    {lastOrder && (
                      <button
                        type="button"
                        onClick={() => setConfirmedOrder(lastOrder)}
                        className="font-body text-label-sm text-light-primary underline underline-offset-4 hover:opacity-80 cursor-pointer mt-1"
                      >
                        {t.lastOrderBtn} ({lastOrder.orderNumber})
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {resolvedItems.map(({ item, product }) => {
                    const locale = product[lang];
                    return (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant"
                      >
                        <SafeImage
                          src={product.image}
                          alt={locale.name}
                          className="w-16 h-16 rounded-sm object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-body text-label-lg text-light-on-surface truncate">
                            {locale.name}
                          </p>
                          <p className="font-mono text-mono-sm text-light-primary tabular-nums mt-0.5">
                            {formatPrice(product.price)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, -1)}
                              aria-label="Decrease quantity"
                              className="w-7 h-7 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <span className="font-mono text-mono-sm tabular-nums w-5 text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, 1)}
                              aria-label="Increase quantity"
                              className="w-7 h-7 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            aria-label={`${t.removeItem} ${locale.name}`}
                            className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface-variant hover:text-light-error transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>{t.removeItem}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {resolvedItems.length > 0 && (
                <form
                  onSubmit={handleSubmit}
                  className="pt-4 border-t border-light-outline-variant flex flex-col gap-3.5"
                >
                  <div className="flex flex-col gap-1.5 font-body text-body-md">
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">{t.subtotalLabel}</span>
                      <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">
                        {formatPrice(subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">{t.deliveryLabel}</span>
                      <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">
                        {formatPrice(delivery)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-light-outline-variant font-body text-title-md">
                      <span>{t.totalLabel}</span>
                      <span className="tabular-nums text-light-primary">{formatPrice(total)}</span>
                    </div>
                  </div>

                  <h3 className="font-headline text-title-md text-light-on-surface pt-2">
                    {t.orderHeading}
                  </h3>

                  {formError && (
                    <p
                      role="alert"
                      className="rounded-md bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-label-sm"
                    >
                      {formError}
                    </p>
                  )}

                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.namePh}
                    aria-label={t.namePh}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.phonePh}
                    aria-label={t.phonePh}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t.addrPh}
                    aria-label={t.addrPh}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none resize-none"
                  />

                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    aria-label={t.paymentLabel}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
                  >
                    <option value="cod">{t.payCod}</option>
                    <option value="bkash">{t.payBkash}</option>
                    <option value="card">{t.payCard}</option>
                  </select>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-1 w-full py-3 px-6 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-light-primary"
                  >
                    {submitting ? t.placingOrder : t.placeOrderBtn}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
