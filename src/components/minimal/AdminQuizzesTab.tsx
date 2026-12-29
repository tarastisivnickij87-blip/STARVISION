import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { deleteQuiz, saveQuiz } from '../../lib/firestoreService';
import { FirestoreQuiz, QuizQuestion } from '../../lib/firestoreTypes';

const makeEmptyQuestion = (): QuizQuestion => ({
  text: '',
  options: ['', ''],
  correctIndex: 0,
  explanation: '',
});

export function AdminQuizzesTab() {
  const { user, quizzes } = useFirebase();
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [published, setPublished] = useState(true);
  const [questions, setQuestions] = useState<QuizQuestion[]>([makeEmptyQuestion()]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(undefined);
    setTitle('');
    setDescription('');
    setPublished(true);
    setQuestions([makeEmptyQuestion()]);
    setErrorMsg(null);
  };

  const startEdit = (quiz: FirestoreQuiz) => {
    setEditingId(quiz.id);
    setTitle(quiz.title);
    setDescription(quiz.description);
    setPublished(quiz.published);
    setQuestions(
      quiz.questions.length > 0
        ? quiz.questions.map((q) => ({ ...q, options: [...q.options] }))
        : [makeEmptyQuestion()]
    );
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const updateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx: number, oIdx: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[oIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const addOption = (qIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx || q.options.length >= 6) return q;
        return { ...q, options: [...q.options, ''] };
      })
    );
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx || q.options.length <= 2) return q;
        const nextOpts = q.options.filter((_, oi) => oi !== oIdx);
        const nextCorrect =
          q.correctIndex >= nextOpts.length
            ? nextOpts.length - 1
            : q.correctIndex > oIdx
              ? q.correctIndex - 1
              : q.correctIndex;
        return { ...q, options: nextOpts, correctIndex: nextCorrect };
      })
    );
  };

  const addQuestion = () => {
    if (questions.length >= 20) return;
    setQuestions((prev) => [...prev, makeEmptyQuestion()]);
  };

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!user) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Вкажіть назву вікторини.');
      return;
    }
    const validQuestions = questions
      .map((q) => ({
        text: q.text.trim(),
        options: q.options.map((o) => o.trim()).filter(Boolean),
        correctIndex: q.correctIndex,
        explanation: q.explanation.trim(),
      }))
      .filter((q) => q.text.length > 0);
    if (validQuestions.length === 0) {
      setErrorMsg('Заповніть текст хоча б одного запитання.');
      return;
    }
    if (validQuestions.some((q) => q.options.length < 2)) {
      setErrorMsg('Кожне питання повинно мати щонайменше 2 непорожні варіанти.');
      return;
    }

    setSaving(true);
    try {
      await saveQuiz({
        id: editingId,
        title: cleanTitle,
        description: description.trim(),
        questions: validQuestions,
        published,
        createdBy: user.uid,
      });
      setStatusMsg(editingId ? 'Вікторину оновлено!' : 'Нову вікторину створено!');
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Помилка збереження вікторини.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await deleteQuiz(id);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      setStatusMsg('Вікторину видалено.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не вдалося видалити вікторину.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quiz Editor Form */}
      <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold tracking-tight">
              {editingId ? 'Редагування вікторини' : 'Редактор вікторин'}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Створюйте авторські питання (до 20 у вікторині). Опубліковані одразу з’являються у вкладці «Інтерактив → Вікторини».
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Скасувати редагування
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">Назва вікторини *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="Напр. Історія фіналів Star Vision"
              className="sv-input w-full px-3 py-2 text-sm rounded-xl"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">Короткий опис</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
              placeholder="Перевір, як добре ти знаєш рекорди й пісні сезону!"
              className="sv-input w-full px-3 py-2 text-sm rounded-xl"
            />
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          Опублікувати для всіх відвідувачів
        </label>

        {/* Questions list */}
        <div className="space-y-4 pt-2">
          {questions.map((q, qIdx) => (
            <div
              key={qIdx}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  Питання #{qIdx + 1}
                </span>
                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIdx)}
                    className="text-xs text-[var(--danger)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Видалити
                  </button>
                )}
              </div>

              <input
                type="text"
                value={q.text}
                onChange={(e) => updateQuestion(qIdx, { text: e.target.value })}
                maxLength={260}
                placeholder="Введіть текст запитання..."
                className="sv-input w-full px-3 py-2 text-sm rounded-xl"
              />

              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  Варіанти відповіді (позначте правильний):
                </span>
                {q.options.map((opt, oIdx) => (
                  <div key={oIdx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct_${qIdx}`}
                      checked={q.correctIndex === oIdx}
                      onChange={() => updateQuestion(qIdx, { correctIndex: oIdx })}
                      aria-label={`Правильна відповідь ${oIdx + 1}`}
                      className="w-4 h-4 accent-[var(--ok)] shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                      maxLength={160}
                      placeholder={`Варіант ${oIdx + 1}`}
                      className="sv-input flex-1 px-3 py-1.5 text-sm rounded-xl"
                    />
                    {q.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(qIdx, oIdx)}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--ink-muted)] cursor-pointer"
                        title="Видалити варіант"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                {q.options.length < 6 && (
                  <button
                    type="button"
                    onClick={() => addOption(qIdx)}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Додати варіант
                  </button>
                )}
              </div>

              <input
                type="text"
                value={q.explanation}
                onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                maxLength={300}
                placeholder="Коротке пояснення після відповіді (необов’язково)"
                className="sv-input w-full px-3 py-1.5 text-xs rounded-xl"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={addQuestion}
            disabled={questions.length >= 20}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] text-sm font-semibold hover:bg-[var(--surface-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Додати питання ({questions.length}/20)
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Збереження...' : editingId ? 'Зберегти зміни' : 'Створити вікторину'}
          </button>
        </div>

        {statusMsg && (
          <div className="text-sm text-[var(--ok)] flex items-center gap-1.5 pt-1">
            <CheckCircle2 className="w-4 h-4" />
            {statusMsg}
          </div>
        )}
        {errorMsg && <div className="text-sm text-[var(--danger)] pt-1">{errorMsg}</div>}
      </div>

      {/* Existing Quizzes List */}
      <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-3">
        <h4 className="text-base font-bold">Створені вікторини ({quizzes.length})</h4>
        {quizzes.length === 0 ? (
          <p className="text-sm text-[var(--ink-secondary)]">
            Поки що немає жодної вікторини. Створіть першу у формі вище!
          </p>
        ) : (
          <div className="space-y-2.5">
            {quizzes.map((qz) => (
              <div
                key={qz.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[var(--ink)]">{qz.title}</span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        qz.published
                          ? 'bg-emerald-500/15 text-[var(--ok)]'
                          : 'bg-amber-500/15 text-[var(--warn)]'
                      }`}
                    >
                      {qz.published ? (
                        <>
                          <Eye className="w-3 h-3" /> Опубліковано
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" /> Чернетка
                        </>
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {qz.questions.length} пит. {qz.description ? `· ${qz.description}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(qz)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Редагувати
                  </button>
                  {confirmDeleteId === qz.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(qz.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold cursor-pointer"
                      >
                        Точно?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg border border-[var(--border)] text-xs cursor-pointer"
                      >
                        Ні
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(qz.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--danger-border)] text-[var(--danger)] text-xs font-medium hover:bg-[var(--danger-bg)] cursor-pointer"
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
