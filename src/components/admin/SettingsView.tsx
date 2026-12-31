import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { Language, StoreSettings } from '../../types';
import { apiRequest } from '../../lib/api';
import { ADMIN_TEXT } from './adminI18n';

interface SettingsViewProps {
  lang: Language;
  settings: StoreSettings;
  onSaved: (next: StoreSettings) => void;
}

export function SettingsView({ lang, settings, onSaved }: SettingsViewProps) {
  const t = ADMIN_TEXT[lang];
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSavedFlag(false);
    setSaving(true);
    try {
      const updated = await apiRequest<StoreSettings>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      onSaved(updated);
      setSavedFlag(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-4xl">
      <p className="font-body text-body-md text-light-on-surface-variant">{t.settingsSubtitle}</p>

      {error && (
        <p className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-2.5 text-label-sm">
          {error}
        </p>
      )}
      {savedFlag && (
        <p className="inline-flex items-center gap-2 self-start rounded-md bg-light-tertiary-container text-light-on-tertiary-container px-4 py-2 text-label-sm">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{t.saved}</span>
        </p>
      )}

      {/* Brand & Contact */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4">
        <h2 className="font-headline text-title-md text-light-on-surface">{t.sectionBrand}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Brand Name (EN)
            <input
              type="text"
              required
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Brand Name (বাংলা)
            <input
              type="text"
              value={draft.brandNameBn}
              onChange={(e) => setDraft({ ...draft, brandNameBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Contact Email
            <input
              type="email"
              value={draft.contactEmail}
              onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Contact Phone
            <input
              type="text"
              value={draft.contactPhone}
              onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface font-mono focus:border-light-primary focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Announcement Bar */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-headline text-title-md text-light-on-surface">
            {t.sectionAnnouncement}
          </h2>
          <label className="inline-flex items-center gap-2 text-label-sm cursor-pointer">
            <input
              type="checkbox"
              checked={draft.announcementEnabled}
              onChange={(e) => setDraft({ ...draft, announcementEnabled: e.target.checked })}
              className="accent-light-primary w-4 h-4"
            />
            <span>{t.announcementEnabled}</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Announcement (EN)
            <input
              type="text"
              value={draft.announcementEn}
              onChange={(e) => setDraft({ ...draft, announcementEn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Announcement (বাংলা)
            <input
              type="text"
              value={draft.announcementBn}
              onChange={(e) => setDraft({ ...draft, announcementBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Hero Banner */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4">
        <h2 className="font-headline text-title-md text-light-on-surface">{t.sectionHero}</h2>
        <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
          Hero Image URL
          <input
            type="text"
            required
            value={draft.heroImage}
            onChange={(e) => setDraft({ ...draft, heroImage: e.target.value })}
            className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Headline (EN)
            <input
              type="text"
              required
              value={draft.heroTitleEn}
              onChange={(e) => setDraft({ ...draft, heroTitleEn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Headline (বাংলা)
            <input
              type="text"
              required
              value={draft.heroTitleBn}
              onChange={(e) => setDraft({ ...draft, heroTitleBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Subtitle (EN)
            <textarea
              rows={2}
              value={draft.heroSubtitleEn}
              onChange={(e) => setDraft({ ...draft, heroSubtitleEn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Subtitle (বাংলা)
            <textarea
              rows={2}
              value={draft.heroSubtitleBn}
              onChange={(e) => setDraft({ ...draft, heroSubtitleBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Primary CTA (EN)
            <input
              type="text"
              value={draft.heroCtaEn}
              onChange={(e) => setDraft({ ...draft, heroCtaEn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Primary CTA (বাংলা)
            <input
              type="text"
              value={draft.heroCtaBn}
              onChange={(e) => setDraft({ ...draft, heroCtaBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Delivery & Showroom */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4">
        <h2 className="font-headline text-title-md text-light-on-surface">{t.sectionDelivery}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            {t.deliveryCharge}
            <input
              type="number"
              min={0}
              value={draft.deliveryCharge}
              onChange={(e) =>
                setDraft({ ...draft, deliveryCharge: Math.max(0, Number(e.target.value) || 0) })
              }
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface font-mono tabular-nums focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Showroom Hours (EN)
            <input
              type="text"
              value={draft.showroomHoursEn}
              onChange={(e) => setDraft({ ...draft, showroomHoursEn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Showroom Hours (বাংলা)
            <input
              type="text"
              value={draft.showroomHoursBn}
              onChange={(e) => setDraft({ ...draft, showroomHoursBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Footer Description (EN)
            <textarea
              rows={2}
              value={draft.footerDescEn}
              onChange={(e) => setDraft({ ...draft, footerDescEn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
            Footer Description (বাংলা)
            <textarea
              rows={2}
              value={draft.footerDescBn}
              onChange={(e) => setDraft({ ...draft, footerDescBn: e.target.value })}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
            />
          </label>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-7 py-3 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg cursor-pointer transition-colors"
        >
          {saving ? t.processing : t.saveChanges}
        </button>
      </div>
    </form>
  );
}
