import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { CategoryRecord, Language, Product } from '../../types';
import { formatPrice } from '../../data/storeData';
import { apiRequest } from '../../lib/api';
import { SafeImage } from '../SafeImage';
import { ADMIN_TEXT } from './adminI18n';

interface ProductsViewProps {
  lang: Language;
  products: Product[];
  categories: CategoryRecord[];
  onRefresh: () => Promise<void>;
}

interface ProductFormState {
  id: string | null;
  category: string;
  price: string;
  image: string;
  inStock: boolean;
  active: boolean;
  featured: boolean;
  enName: string;
  enShort: string;
  enDetails: string;
  enMaterial: string;
  bnName: string;
  bnShort: string;
  bnDetails: string;
  bnMaterial: string;
}

const QUICK_IMAGES = [
  { label: 'Cream Vase', url: '/src/assets/images/prod_vase_sculpted_1798688182610.jpg' },
  { label: 'Amber Candle', url: '/src/assets/images/prod_candle_amber_1798688182889.jpg' },
  { label: 'Reed Diffuser', url: '/src/assets/images/prod_diffuser_reed_1798688183097.jpg' },
  { label: 'Coffee Set', url: '/src/assets/images/prod_coffee_set_1798688182932.jpg' },
  { label: 'Linen Throw', url: '/src/assets/images/prod_linen_throw_1798688183484.jpg' },
  { label: 'Burgundy Bowl', url: '/src/assets/images/prod_burgundy_bowl.jpg' },
];

export function ProductsView({ lang, products, categories, onRefresh }: ProductsViewProps) {
  const t = ADMIN_TEXT[lang];
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [form, setForm] = useState<ProductFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return `${p.en.name} ${p.bn.name} ${p.category} ${p.en.catLabel}`.toLowerCase().includes(q);
    });
  }, [products, search, catFilter]);

  const openCreate = () => {
    setError(null);
    setForm({
      id: null,
      category: categories[0]?.id ?? 'ceramics',
      price: '1200',
      image: QUICK_IMAGES[0].url,
      inStock: true,
      active: true,
      featured: true,
      enName: '',
      enShort: '',
      enDetails: '',
      enMaterial: '',
      bnName: '',
      bnShort: '',
      bnDetails: '',
      bnMaterial: '',
    });
  };

  const openEdit = (p: Product) => {
    setError(null);
    setForm({
      id: p.id,
      category: p.category,
      price: String(p.price),
      image: p.image,
      inStock: p.inStock,
      active: p.active,
      featured: p.featured,
      enName: p.en.name,
      enShort: p.en.short,
      enDetails: p.en.details,
      enMaterial: p.en.material,
      bnName: p.bn.name,
      bnShort: p.bn.short,
      bnDetails: p.bn.details,
      bnMaterial: p.bn.material,
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form || saving) return;
    setError(null);
    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === form.category);
      const payload = {
        category: form.category,
        price: Math.round(Number(form.price)),
        image: form.image.trim(),
        inStock: form.inStock,
        active: form.active,
        featured: form.featured,
        en: {
          name: form.enName.trim(),
          catLabel: cat?.en.name ?? form.category,
          short: form.enShort.trim(),
          details: form.enDetails.trim(),
          material: form.enMaterial.trim(),
        },
        bn: {
          name: form.bnName.trim() || form.enName.trim(),
          catLabel: cat?.bn.name ?? form.category,
          short: form.bnShort.trim() || form.enShort.trim(),
          details: form.bnDetails.trim() || form.enDetails.trim(),
          material: form.bnMaterial.trim() || form.enMaterial.trim(),
        },
      };

      if (form.id) {
        await apiRequest(`/api/admin/products/${encodeURIComponent(form.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (p: Product, field: 'inStock' | 'active') => {
    try {
      await apiRequest(`/api/admin/products/${encodeURIComponent(p.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ [field]: !p[field] }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await apiRequest(`/api/admin/products/${encodeURIComponent(p.id)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="flex items-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 sm:w-72 focus-within:border-light-primary">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchProducts}
              className="flex-1 min-w-0 bg-transparent outline-none font-body text-body-md text-light-on-surface"
            />
            <Search className="w-4 h-4 text-light-on-surface-variant ml-2" aria-hidden="true" />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-body text-label-lg text-light-on-surface focus:outline-none focus:border-light-primary cursor-pointer"
          >
            <option value="all">{t.allCategories}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c[lang].name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          <span>{t.addProduct}</span>
        </button>
      </div>

      {error && !form && (
        <p className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-2.5 font-body text-label-sm">
          {error}
        </p>
      )}

      {/* Table */}
      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm text-light-on-surface-variant">
                <th className="py-3 px-4 font-medium">{t.colProduct}</th>
                <th className="py-3 px-4 font-medium">{t.colCategory}</th>
                <th className="py-3 px-4 font-medium text-right">{t.colPrice}</th>
                <th className="py-3 px-4 font-medium">{t.colStock}</th>
                <th className="py-3 px-4 font-medium">{t.colVisibility}</th>
                <th className="py-3 px-4 font-medium text-right">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60 text-body-md">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-light-surface-container-low/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <SafeImage
                        src={p.image}
                        alt={p[lang].name}
                        className="w-11 h-11 rounded-sm object-cover shrink-0 bg-light-surface-container"
                      />
                      <div className="min-w-0">
                        <p className="font-body font-medium text-light-on-surface truncate">
                          {p.en.name}
                        </p>
                        <p className="font-body text-label-sm text-light-on-surface-variant truncate">
                          {p.bn.name}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-light-on-surface-variant whitespace-nowrap">
                    {p[lang].catLabel}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-light-primary whitespace-nowrap">
                    {formatPrice(p.price)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggle(p, 'inStock')}
                      className={`px-2.5 py-1 rounded-full text-label-sm cursor-pointer transition-colors ${
                        p.inStock
                          ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {p.inStock ? t.inStock : t.outOfStock}
                    </button>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggle(p, 'active')}
                      className={`px-2.5 py-1 rounded-full text-label-sm cursor-pointer transition-colors ${
                        p.active
                          ? 'bg-light-surface-container-high text-light-on-surface'
                          : 'border border-light-outline-variant text-light-on-surface-variant'
                      }`}
                    >
                      {p.active ? t.visible : t.hidden}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`${t.editProduct} ${p.en.name}`}
                        className="w-8 h-8 rounded-full hover:bg-light-surface-container text-light-on-surface inline-flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        aria-label={`${t.deleteProduct} ${p.en.name}`}
                        className="w-8 h-8 rounded-full hover:bg-light-error-container text-light-error inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No products match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Slide-Over Modal */}
      {form && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-light-on-surface/50 animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setForm(null)}
        >
          <div
            className="w-full max-w-xl h-full bg-light-surface-container-lowest border-l border-light-outline-variant flex flex-col animate-drawer-right"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-light-on-surface">
                {form.id ? t.editProduct : t.addProduct}
              </h3>
              <button
                type="button"
                onClick={() => setForm(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </header>

            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto p-6 flex flex-col gap-4"
            >
              {error && (
                <p className="rounded-md bg-light-error-container text-light-on-error-container px-3.5 py-2 text-label-sm">
                  {error}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  {t.colCategory}
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.en.name} / {c.bn.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  {t.colPrice} (BDT)
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface font-mono tabular-nums focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                Image URL
                <input
                  type="text"
                  required
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="/src/assets/images/... or https://..."
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_IMAGES.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setForm({ ...form, image: img.url })}
                    className={`px-2.5 py-1 rounded-full text-label-sm border cursor-pointer ${
                      form.image === img.url
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {img.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-light-outline-variant">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Name (English)
                  <input
                    type="text"
                    required
                    value={form.enName}
                    onChange={(e) => setForm({ ...form, enName: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Name (বাংলা)
                  <input
                    type="text"
                    value={form.bnName}
                    onChange={(e) => setForm({ ...form, bnName: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Short Description (EN)
                  <textarea
                    rows={2}
                    value={form.enShort}
                    onChange={(e) => setForm({ ...form, enShort: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Short Description (বাংলা)
                  <textarea
                    rows={2}
                    value={form.bnShort}
                    onChange={(e) => setForm({ ...form, bnShort: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Full Details (EN)
                  <textarea
                    rows={3}
                    value={form.enDetails}
                    onChange={(e) => setForm({ ...form, enDetails: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Full Details (বাংলা)
                  <textarea
                    rows={3}
                    value={form.bnDetails}
                    onChange={(e) => setForm({ ...form, bnDetails: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Material & Specs (EN)
                  <input
                    type="text"
                    value={form.enMaterial}
                    onChange={(e) => setForm({ ...form, enMaterial: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Material & Specs (বাংলা)
                  <input
                    type="text"
                    value={form.bnMaterial}
                    onChange={(e) => setForm({ ...form, bnMaterial: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-body-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                    className="accent-light-primary w-4 h-4"
                  />
                  <span>{t.inStock}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-body-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="accent-light-primary w-4 h-4"
                  />
                  <span>{t.visible}</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 mt-auto border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setForm(null)}
                  className="px-5 py-2.5 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg cursor-pointer"
                >
                  {saving ? t.processing : form.id ? t.saveChanges : t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
