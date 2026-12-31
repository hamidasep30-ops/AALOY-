import { FormEvent, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { CategoryRecord, Language, Product } from '../../types';
import { apiRequest } from '../../lib/api';
import { SafeImage } from '../SafeImage';
import { ADMIN_TEXT } from './adminI18n';

interface CategoriesViewProps {
  lang: Language;
  categories: CategoryRecord[];
  products: Product[];
  onRefresh: () => Promise<void>;
}

interface CatForm {
  id: string | null;
  image: string;
  enName: string;
  enChip: string;
  bnName: string;
  bnChip: string;
}

export function CategoriesView({ lang, categories, products, onRefresh }: CategoriesViewProps) {
  const t = ADMIN_TEXT[lang];
  const [form, setForm] = useState<CatForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setError(null);
    setForm({
      id: null,
      image: '/src/assets/images/prod_vase_sculpted_1798688182610.jpg',
      enName: '',
      enChip: '',
      bnName: '',
      bnChip: '',
    });
  };

  const openEdit = (c: CategoryRecord) => {
    setError(null);
    setForm({
      id: c.id,
      image: c.image,
      enName: c.en.name,
      enChip: c.en.chipLabel,
      bnName: c.bn.name,
      bnChip: c.bn.chipLabel,
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form || saving) return;
    setError(null);
    setSaving(true);
    try {
      const payload = {
        image: form.image.trim(),
        en: {
          name: form.enName.trim(),
          chipLabel: form.enChip.trim() || form.enName.trim(),
        },
        bn: {
          name: form.bnName.trim() || form.enName.trim(),
          chipLabel: form.bnChip.trim() || form.bnName.trim() || form.enName.trim(),
        },
      };
      if (form.id) {
        await apiRequest(`/api/admin/categories/${encodeURIComponent(form.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: CategoryRecord) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/categories/${encodeURIComponent(c.id)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          <span>{t.addCategory}</span>
        </button>
      </div>

      {error && !form && (
        <p className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-2.5 font-body text-label-sm">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((c) => {
          const count = products.filter((p) => p.category === c.id).length;
          return (
            <div
              key={c.id}
              className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col gap-3"
            >
              <div className="w-full h-36 rounded-md overflow-hidden bg-light-surface-container">
                <SafeImage src={c.image} alt={c[lang].name} className="w-full h-full object-cover" />
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-body font-semibold text-title-md text-light-on-surface truncate">
                    {c.en.name}
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant truncate">
                    {c.bn.name}
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant mt-1 tabular-nums">
                    {c.id} · {count} {t.navProducts.toLowerCase()}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    aria-label={`${t.editCategory} ${c.en.name}`}
                    className="w-8 h-8 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    aria-label={`Delete ${c.en.name}`}
                    className="w-8 h-8 rounded-full hover:bg-light-error-container text-light-error inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {form && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/50 animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setForm(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4 animate-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant">
              <h3 className="font-headline text-title-lg text-light-on-surface">
                {form.id ? t.editCategory : t.addCategory}
              </h3>
              <button
                type="button"
                onClick={() => setForm(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {error && (
              <p className="rounded-md bg-light-error-container text-light-on-error-container px-3.5 py-2 text-label-sm">
                {error}
              </p>
            )}

            <form onSubmit={handleSave} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Name (EN)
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Filter Label (EN)
                  <input
                    type="text"
                    value={form.enChip}
                    onChange={(e) => setForm({ ...form, enChip: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                  Filter Label (বাংলা)
                  <input
                    type="text"
                    value={form.bnChip}
                    onChange={(e) => setForm({ ...form, bnChip: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                Thumbnail Image URL
                <input
                  type="text"
                  required
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setForm(null)}
                  className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg cursor-pointer"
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
