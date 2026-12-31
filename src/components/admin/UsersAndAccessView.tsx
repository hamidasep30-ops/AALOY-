import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, Plus, Trash2, X } from 'lucide-react';
import type {
  Language,
  PermissionKey,
  PublicUser,
  RolePermissionsMap,
  UserRole,
} from '../../types';
import { apiRequest } from '../../lib/api';
import { ADMIN_TEXT, getPermissionLabel, getRoleLabel } from './adminI18n';

const ROLES: UserRole[] = ['super_admin', 'manager', 'editor', 'customer'];
const EDITABLE_PERMS: PermissionKey[] = [
  'dashboard',
  'products',
  'categories',
  'orders',
  'reviews',
  'settings',
  'users',
];

interface UsersViewProps {
  lang: Language;
  currentUser: PublicUser;
  users: PublicUser[];
  onRefresh: () => Promise<void>;
}

export function UsersView({ lang, currentUser, users, onRefresh }: UsersViewProps) {
  const t = ADMIN_TEXT[lang];
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('editor');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin password reset modal state
  const [resetTarget, setResetTarget] = useState<PublicUser | null>(null);
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [resetCodeExpiry, setResetCodeExpiry] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const isSuper = currentUser.role === 'super_admin';

  const openResetModal = (u: PublicUser) => {
    setResetTarget(u);
    setResetCode(null);
    setResetCodeExpiry(null);
    setNewPassword('');
    setResetError(null);
    setResetNotice(null);
  };

  const closeResetModal = () => {
    setResetTarget(null);
    setResetCode(null);
    setResetCodeExpiry(null);
    setNewPassword('');
    setResetError(null);
    setResetNotice(null);
  };

  const handleGenerateResetCode = async () => {
    if (!resetTarget || resetBusy) return;
    setResetError(null);
    setResetNotice(null);
    setResetBusy(true);
    try {
      const res = await apiRequest<{ code: string; expiresAt: string }>(
        `/api/admin/users/${encodeURIComponent(resetTarget.id)}/reset-code`,
        { method: 'POST' }
      );
      setResetCode(res.code);
      setResetCodeExpiry(res.expiresAt);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to generate reset code.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!resetCode) return;
    try {
      await navigator.clipboard.writeText(resetCode);
      setResetNotice(lang === 'bn' ? 'কোড কপি করা হয়েছে।' : 'Code copied to clipboard.');
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetBusy) return;
    if (newPassword.length < 8) {
      setResetError(t.passwordShort);
      return;
    }
    setResetError(null);
    setResetNotice(null);
    setResetBusy(true);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(resetTarget.id)}/password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      setNewPassword('');
      setResetNotice(
        lang === 'bn'
          ? 'নতুন পাসওয়ার্ড সেট হয়েছে। ইউজারের আগের সেশন বাতিল করা হয়েছে।'
          : 'Password updated. Existing sessions for this user have been signed out.'
      );
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
      });
      await onRefresh();
      setModalOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setRole('editor');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create user.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId: string, nextRole: UserRole) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  const handleToggleActive = async (u: PublicUser) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !u.active }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDelete = async (u: PublicUser) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete user.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            setError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          <span>{t.addUser}</span>
        </button>
      </div>

      {error && !modalOpen && (
        <p className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-2.5 text-label-sm">
          {error}
        </p>
      )}

      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm text-light-on-surface-variant">
                <th className="py-3 px-4 font-medium">{t.fullName}</th>
                <th className="py-3 px-4 font-medium">{t.email}</th>
                <th className="py-3 px-4 font-medium">{t.role}</th>
                <th className="py-3 px-4 font-medium">{t.accountStatus}</th>
                <th className="py-3 px-4 font-medium">{t.lastLogin}</th>
                <th className="py-3 px-4 font-medium text-right">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60 text-body-md">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                const canModify = isSuper || u.role !== 'super_admin';
                return (
                  <tr key={u.id} className="hover:bg-light-surface-container-low/40">
                    <td className="py-3 px-4 font-medium text-light-on-surface whitespace-nowrap">
                      {u.name} {isSelf && <span className="text-label-sm text-light-primary">(You)</span>}
                    </td>
                    <td className="py-3 px-4 font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={u.role}
                        disabled={!canModify}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className="rounded-full border border-light-outline-variant bg-light-surface px-3 py-1 text-label-sm text-light-on-surface disabled:opacity-60 cursor-pointer focus:outline-none"
                      >
                        {ROLES.filter((r) => isSuper || r !== 'super_admin').map((r) => (
                          <option key={r} value={r}>
                            {getRoleLabel(r, lang)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!canModify || isSelf}
                        onClick={() => handleToggleActive(u)}
                        className={`px-2.5 py-1 rounded-full text-label-sm transition-colors disabled:opacity-60 ${
                          u.active
                            ? 'bg-light-tertiary-container text-light-on-tertiary-container cursor-pointer'
                            : 'bg-light-error-container text-light-on-error-container cursor-pointer'
                        }`}
                      >
                        {u.active ? t.active : t.suspended}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : t.never}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={!canModify}
                          onClick={() => openResetModal(u)}
                          title={t.resetPasswordUser}
                          aria-label={`${t.resetPasswordUser} ${u.email}`}
                          className="w-8 h-8 rounded-full hover:bg-light-surface-container text-light-on-surface-variant hover:text-light-primary disabled:opacity-30 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        >
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || !canModify}
                          onClick={() => handleDelete(u)}
                          aria-label={`Delete ${u.email}`}
                          className="w-8 h-8 rounded-full hover:bg-light-error-container text-light-error disabled:opacity-30 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/50 animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4 animate-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant">
              <h3 className="font-headline text-title-lg text-light-on-surface">{t.addUser}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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

            <form onSubmit={handleCreate} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                {t.fullName}
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                {t.email}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                {t.password} (min 8 chars)
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                {t.role}
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                >
                  {ROLES.filter((r) => isSuper || r !== 'super_admin').map((r) => (
                    <option key={r} value={r}>
                      {getRoleLabel(r, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg cursor-pointer"
                >
                  {saving ? t.processing : t.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/50 animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={closeResetModal}
        >
          <div
            className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4 animate-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant">
              <div className="min-w-0">
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  {t.resetPasswordUser}
                </h3>
                <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                  {resetTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                aria-label="Close"
                className="w-8 h-8 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {resetError && (
              <p className="rounded-md bg-light-error-container text-light-on-error-container px-3.5 py-2 text-label-sm">
                {resetError}
              </p>
            )}
            {resetNotice && (
              <p className="inline-flex items-center gap-2 rounded-md bg-light-tertiary-container text-light-on-tertiary-container px-3.5 py-2 text-label-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{resetNotice}</span>
              </p>
            )}

            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
              <button
                type="button"
                disabled={resetBusy}
                onClick={handleGenerateResetCode}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-primary text-light-primary hover:bg-light-primary hover:text-light-on-primary disabled:opacity-60 font-body text-label-lg transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{resetBusy ? t.processing : t.generateCodeBtn}</span>
              </button>

              {resetCode && (
                <div className="flex flex-col gap-2 pt-1">
                  <p className="font-body text-label-sm text-light-on-surface-variant">
                    {t.codeExpiresNote}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5">
                    <span className="font-mono text-title-lg tracking-[0.25em] text-light-primary select-all">
                      {resetCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      aria-label="Copy reset code"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-light-surface-container text-label-sm text-light-on-surface cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                    </button>
                  </div>
                  {resetCodeExpiry && (
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      {new Date(resetCodeExpiry).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={handleSetPassword}
              className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant"
            >
              <label className="flex flex-col gap-1 text-label-sm text-light-on-surface-variant">
                {t.newPasswordLabel} (min 8 chars)
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeResetModal}
                  className="px-4 py-2 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg cursor-pointer"
                >
                  {resetBusy ? t.processing : t.setPasswordBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface AccessControlViewProps {
  lang: Language;
  permissions: RolePermissionsMap;
  onSaved: (next: RolePermissionsMap) => void;
}

export function AccessControlView({ lang, permissions, onSaved }: AccessControlViewProps) {
  const t = ADMIN_TEXT[lang];
  const [draft, setDraft] = useState<RolePermissionsMap>(permissions);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(permissions);
  }, [permissions]);

  const toggle = (role: Exclude<UserRole, 'super_admin'>, perm: PermissionKey) => {
    setSavedFlag(false);
    setDraft((prev) => {
      const current = prev[role] ?? [];
      const exists = current.includes(perm);
      return {
        ...prev,
        [role]: exists ? current.filter((p) => p !== perm) : [...current, perm],
      };
    });
  };

  const handleSave = async () => {
    setError(null);
    setSavedFlag(false);
    setSaving(true);
    try {
      const updated = await apiRequest<RolePermissionsMap>('/api/admin/permissions', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      onSaved(updated);
      setSavedFlag(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save permissions.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-4xl">
      <p className="font-body text-body-md text-light-on-surface-variant">{t.accessSubtitle}</p>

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

      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low text-label-sm text-light-on-surface-variant">
                <th className="py-3 px-5 font-medium">{t.moduleCol}</th>
                {ROLES.map((r) => (
                  <th key={r} className="py-3 px-4 font-medium text-center whitespace-nowrap">
                    {getRoleLabel(r, lang)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60 text-body-md">
              {EDITABLE_PERMS.map((perm) => (
                <tr key={perm} className="hover:bg-light-surface-container-low/40">
                  <td className="py-3.5 px-5 font-medium text-light-on-surface whitespace-nowrap">
                    {getPermissionLabel(perm, lang)}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <input
                      type="checkbox"
                      checked
                      disabled
                      aria-label={`Super Admin ${perm}`}
                      className="accent-light-primary w-4 h-4 opacity-60"
                    />
                  </td>
                  {(['manager', 'editor', 'customer'] as const).map((role) => (
                    <td key={role} className="py-3.5 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={draft[role]?.includes(perm) ?? false}
                        onChange={() => toggle(role, perm)}
                        aria-label={`${role} ${perm}`}
                        className="accent-light-primary w-4 h-4 cursor-pointer"
                      />
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="py-3.5 px-5 font-medium text-light-on-surface whitespace-nowrap">
                  {getPermissionLabel('access', lang)}
                </td>
                <td className="py-3.5 px-4 text-center">
                  <input
                    type="checkbox"
                    checked
                    disabled
                    aria-label="Super Admin access"
                    className="accent-light-primary w-4 h-4 opacity-60"
                  />
                </td>
                <td colSpan={3} className="py-3.5 px-4 text-center text-label-sm text-light-on-surface-variant">
                  Super Admin only
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-7 py-3 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg cursor-pointer transition-colors"
        >
          {saving ? t.processing : t.savePermissions}
        </button>
      </div>
    </div>
  );
}
