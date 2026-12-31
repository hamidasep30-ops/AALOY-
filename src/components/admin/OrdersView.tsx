import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, Trash2 } from 'lucide-react';
import type { Language, OrderRecord, OrderStatus } from '../../types';
import { formatPrice } from '../../data/storeData';
import { apiRequest } from '../../lib/api';
import { ADMIN_TEXT, getStatusLabel, getStatusStyle } from './adminI18n';

interface OrdersViewProps {
  lang: Language;
  orders: OrderRecord[];
  onRefresh: () => Promise<void>;
}

const STATUS_OPTIONS: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

export function OrdersView({ lang, orders, onRefresh }: OrdersViewProps) {
  const t = ADMIN_TEXT[lang];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `${o.orderNumber} ${o.customerName} ${o.phone} ${o.address}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, search, statusFilter]);

  const handleStatusChange = async (orderNumber: string, status: OrderStatus) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/orders/${encodeURIComponent(orderNumber)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  };

  const handleDelete = async (orderNumber: string) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete order.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 md:w-80 focus-within:border-light-primary">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, name, phone..."
            className="flex-1 min-w-0 bg-transparent outline-none font-body text-body-md text-light-on-surface"
          />
          <Search className="w-4 h-4 text-light-on-surface-variant ml-2" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-light-primary text-light-on-primary'
                : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            {t.allOrders} ({orders.length})
          </button>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {getStatusLabel(st, lang)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-2.5 text-label-sm">
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-12 text-center font-body text-body-md text-light-on-surface-variant">
          {t.noOrdersYet}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((o) => {
            const isOpen = expanded === o.orderNumber;
            return (
              <div
                key={o.orderNumber}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden"
              >
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-[220px]">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : o.orderNumber)}
                      aria-expanded={isOpen}
                      className="w-8 h-8 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                    <div>
                      <p className="font-mono text-mono-sm text-light-primary">{o.orderNumber}</p>
                      <p className="font-body font-medium text-body-md text-light-on-surface">
                        {o.customerName} · <span className="font-mono text-mono-sm">{o.phone}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-body-md font-medium tabular-nums text-light-on-surface">
                      {formatPrice(o.total)}
                    </span>

                    <select
                      value={o.status}
                      onChange={(e) =>
                        handleStatusChange(o.orderNumber, e.target.value as OrderStatus)
                      }
                      aria-label={`Status for ${o.orderNumber}`}
                      className={`rounded-full px-3 py-1 text-label-sm font-medium border-none cursor-pointer focus:outline-none ${getStatusStyle(
                        o.status
                      )}`}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st} className="bg-white text-light-on-surface">
                          {getStatusLabel(st, lang)}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => handleDelete(o.orderNumber)}
                      aria-label={`Delete order ${o.orderNumber}`}
                      className="w-8 h-8 rounded-full hover:bg-light-error-container text-light-error inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-5 pb-5 pt-3 border-t border-light-outline-variant bg-light-surface-container-low/50 grid grid-cols-1 md:grid-cols-12 gap-5 text-body-md">
                    <div className="md:col-span-5 flex flex-col gap-1.5">
                      <span className="text-label-sm text-light-on-surface-variant">
                        Delivery Address
                      </span>
                      <p className="text-light-on-surface">{o.address}</p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1">
                        {o.paymentMethod.toUpperCase()} · {new Date(o.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="md:col-span-7 flex flex-col gap-1.5">
                      <span className="text-label-sm text-light-on-surface-variant">
                        {t.items}
                      </span>
                      {o.items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2 text-body-md">
                          <span>
                            {lang === 'en' ? item.nameEn : item.nameBn} × {item.qty}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatPrice(item.price * item.qty)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 mt-1 border-t border-light-outline-variant text-label-sm text-light-on-surface-variant">
                        <span>Delivery</span>
                        <span className="font-mono tabular-nums">{formatPrice(o.delivery)}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span>{t.total}</span>
                        <span className="font-mono tabular-nums text-light-primary">
                          {formatPrice(o.total)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
