import type { AdminOverview, Language, OrderStatus } from '../../types';
import { formatPrice } from '../../data/storeData';
import { ADMIN_TEXT, getStatusLabel, getStatusStyle } from './adminI18n';

interface AdminOverviewViewProps {
  lang: Language;
  overview: AdminOverview | null;
  loading: boolean;
  onNavigateOrders?: () => void;
}

const ORDER_STATUS_ORDER: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminOverviewView({
  lang,
  overview,
  loading,
  onNavigateOrders,
}: AdminOverviewViewProps) {
  const t = ADMIN_TEXT[lang];

  if (loading || !overview) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-lg border border-light-outline-variant bg-light-surface-container-low animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-lg border border-light-outline-variant bg-light-surface-container-low animate-pulse" />
      </div>
    );
  }

  const maxStatus = Math.max(1, ...ORDER_STATUS_ORDER.map((s) => overview.statusCounts[s] ?? 0));

  const kpis = [
    {
      label: t.kpiRevenue,
      value: formatPrice(overview.totalRevenue),
      meta: `${overview.totalOrders} ${t.navOrders.toLowerCase()}`,
    },
    {
      label: t.kpiOrders,
      value: String(overview.totalOrders),
      meta: `${overview.pendingOrders} ${t.pendingLabel}`,
    },
    {
      label: t.kpiProducts,
      value: `${overview.activeProducts} / ${overview.totalProducts}`,
      meta: `${overview.outOfStockProducts} ${t.outOfStockLabel}`,
    },
    {
      label: t.kpiUsers,
      value: String(overview.totalUsers),
      meta: `${overview.totalCategories} ${t.navCategories.toLowerCase()}`,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col gap-1.5"
          >
            <span className="font-body text-label-sm text-light-on-surface-variant">{kpi.label}</span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {kpi.value}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {kpi.meta}
            </span>
          </div>
        ))}
      </div>

      {/* Status Breakdown + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4">
          <h2 className="font-headline text-title-md text-light-on-surface">
            {t.orderStatusBreakdown}
          </h2>
          <div className="flex flex-col gap-3">
            {ORDER_STATUS_ORDER.map((status) => {
              const count = overview.statusCounts[status] ?? 0;
              const pct = overview.totalOrders > 0 ? Math.round((count / maxStatus) * 100) : 0;
              return (
                <div key={status} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-label-sm">
                    <span className="text-light-on-surface">{getStatusLabel(status, lang)}</span>
                    <span className="font-mono tabular-nums text-light-on-surface-variant">
                      {count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        status === 'cancelled'
                          ? 'bg-light-error'
                          : status === 'delivered' || status === 'confirmed'
                            ? 'bg-success'
                            : 'bg-light-primary-container'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
          <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between gap-4">
            <h2 className="font-headline text-title-md text-light-on-surface">{t.recentOrders}</h2>
            {onNavigateOrders && (
              <button
                type="button"
                onClick={onNavigateOrders}
                className="font-body text-label-sm text-light-primary hover:underline underline-offset-4 cursor-pointer"
              >
                {t.navOrders}
              </button>
            )}
          </div>

          {overview.recentOrders.length === 0 ? (
            <p className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant">
              {t.noOrdersYet}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm text-light-on-surface-variant">
                    <th className="py-2.5 px-4 font-medium">{t.orderNumber}</th>
                    <th className="py-2.5 px-4 font-medium">{t.customer}</th>
                    <th className="py-2.5 px-4 font-medium">{t.status}</th>
                    <th className="py-2.5 px-4 font-medium text-right">{t.total}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/60 text-body-md">
                  {overview.recentOrders.map((o) => (
                    <tr key={o.orderNumber} className="hover:bg-light-surface-container-low/50">
                      <td className="py-3 px-4 font-mono text-mono-sm text-light-primary whitespace-nowrap">
                        {o.orderNumber}
                      </td>
                      <td className="py-3 px-4 truncate max-w-[180px]">{o.customerName}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-label-sm ${getStatusStyle(
                            o.status
                          )}`}
                        >
                          {getStatusLabel(o.status, lang)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPrice(o.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
