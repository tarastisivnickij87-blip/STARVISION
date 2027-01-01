import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { deleteContestFact, saveContestFact } from '../../lib/firestoreService';
import { FirestoreContestFact } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';

interface AdminFactsTabProps {
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const EMPTY_FACT_DRAFT = {
  id: '',
  label: '',
  value: '',
  detail: '',
  public: true,
};

export function AdminFactsTab({ notify }: AdminFactsTabProps) {
  const { contestFacts } = useFirebase();

  const [draft, setDraft] = useState(EMPTY_FACT_DRAFT);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isEditing = Boolean(draft.id);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.label.trim()) {
      notify('validation', 'Вкажіть назву факту', 'Поле «Тема / заголовок факту» обов’язкове.');
      return;
    }
    setSaving(true);
    try {
      await saveContestFact({
        id: draft.id || undefined,
        label: draft.label.trim(),
        value: draft.value.trim() || 'ФАКТ',
        detail: draft.detail.trim(),
        public: draft.public,
      });
      notify(
        'success',
        isEditing ? 'Факт оновлено' : 'Факт додано',
        isEditing
          ? 'Зміни збережено та оновлено у блоці «Факти конкурсу».'
          : 'Новий факт з’явився у блоці «Факти конкурсу» на головній сторінці.'
      );
      setDraft(EMPTY_FACT_DRAFT);
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося зберегти факт конкурсу.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublic = async (fact: FirestoreContestFact) => {
    try {
      await saveContestFact({
        id: fact.id,
        label: fact.label,
        value: fact.value,
        detail: fact.detail,
        public: !fact.public,
      });
      notify(
        'info',
        !fact.public ? 'Опубліковано' : 'Приховано',
        !fact.public
          ? `Факт «${fact.label}» тепер бачать усі користувачі.`
          : `Факт «${fact.label}» тимчасово приховано з головної сторінки.`
      );
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося змінити видимість.'
      );
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 min-card p-5 space-y-4 border border-[var(--border)]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-display text-sm font-bold text-[var(--ink)]">
              {isEditing ? 'Редагувати факт конкурсу' : 'Додати факт конкурсу'}
            </h2>
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={() => setDraft(EMPTY_FACT_DRAFT)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Скасувати
            </button>
          )}
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--ink-secondary)]">
              Тема / заголовок факту *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              placeholder="Напр.: Найвищий бал від глядачів"
              className="min-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--ink-secondary)]">
              Коротке значення або акцент
            </label>
            <input
              type="text"
              maxLength={40}
              value={draft.value}
              onChange={(e) => setDraft({ ...draft, value: e.target.value })}
              placeholder="Напр.: 148 PTS або РЕКОРД"
              className="min-input w-full px-3 py-2 text-sm font-tabular"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--ink-secondary)]">
              Повний опис факту
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={draft.detail}
              onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
              placeholder="Коротко розкажіть історію або цікаву деталь для глядачів на головній..."
              className="min-input w-full px-3 py-2 text-sm resize-y"
            />
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[var(--ink)]">Показувати на головній</div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                Опубліковані факти одразу крутяться у картці «Факти конкурсу».
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.public}
              onChange={(e) => setDraft({ ...draft, public: e.target.checked })}
              className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          {isEditing ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{saving ? 'Збереження...' : isEditing ? 'Зберегти зміни' : 'Додати факт'}</span>
        </button>
      </form>

      <div className="lg:col-span-7 min-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[var(--ink)]">
              Власні факти конкурсу ({contestFacts.length})
            </h2>
            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
              Додатково до 70 вбудованих фактів та живої статистики сезону.
            </p>
          </div>
        </div>

        {contestFacts.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-[var(--accent)] mx-auto opacity-80" />
            <p className="text-sm font-semibold text-[var(--ink)]">
              Власних фактів ще не додано
            </p>
            <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto leading-relaxed">
              Створіть перший факт ліворуч — він з’явиться на початку блоку «Факти конкурсу» на головній сторінці.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {contestFacts.map((fact) => (
              <div
                key={fact.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface-hover)] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--ink)]">{fact.label}</span>
                    <span className="text-xs font-tabular font-extrabold px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                      {fact.value}
                    </span>
                    {!fact.public && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border border-[var(--border)] text-[var(--ink-muted)]">
                        Приховано
                      </span>
                    )}
                  </div>
                  {fact.detail && (
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      {fact.detail}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 text-xs">
                  <button
                    type="button"
                    onClick={() => handleTogglePublic(fact)}
                    title={fact.public ? 'Приховати' : 'Опублікувати'}
                    className="p-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    {fact.public ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        id: fact.id,
                        label: fact.label,
                        value: fact.value,
                        detail: fact.detail,
                        public: fact.public,
                      })
                    }
                    title="Редагувати"
                    className="p-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  {confirmDeleteId === fact.id ? (
                    <span className="inline-flex items-center gap-1.5 pl-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteContestFact(fact.id);
                            setConfirmDeleteId(null);
                            if (draft.id === fact.id) setDraft(EMPTY_FACT_DRAFT);
                            notify('success', 'Видалено', `Факт «${fact.label}» видалено.`);
                          } catch (err) {
                            notify(
                              'error',
                              'Помилка',
                              err instanceof Error ? err.message : 'Не вдалося видалити факт.'
                            );
                          }
                        }}
                        className="text-[var(--danger)] font-bold hover:underline cursor-pointer"
                      >
                        Точно?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[var(--ink-muted)] hover:underline cursor-pointer"
                      >
                        Ні
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(fact.id)}
                      title="Видалити"
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--danger-border)] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
