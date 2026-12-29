import { useState } from 'react';
import { Award, CheckCircle2, HelpCircle, Play, RotateCcw, XCircle } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { FirestoreQuiz } from '../../lib/firestoreTypes';
import { getFreshnessBadge } from '../../lib/contestAwards';
import { useI18n } from '../../lib/i18n';

export function QuizzesPlayPanel() {
  const { quizzes } = useFirebase();
  const { t } = useI18n();

  const [activeQuiz, setActiveQuiz] = useState<FirestoreQuiz | null>(null);
  const [step, setStep] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const visibleQuizzes = quizzes.filter((q) => q.published && q.questions.length > 0);

  const startQuiz = (qz: FirestoreQuiz) => {
    setActiveQuiz(qz);
    setStep(0);
    setSelectedOpt(null);
    setCorrectCount(0);
    setFinished(false);
  };

  const handleSelect = (optIdx: number) => {
    if (!activeQuiz || selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    if (optIdx === activeQuiz.questions[step].correctIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    if (!activeQuiz) return;
    if (step + 1 >= activeQuiz.questions.length) {
      setFinished(true);
    } else {
      setStep((s) => s + 1);
      setSelectedOpt(null);
    }
  };

  if (activeQuiz) {
    const total = activeQuiz.questions.length;
    if (finished) {
      const pct = Math.round((correctCount / total) * 100);
      return (
        <div className="sv-glass rounded-2xl p-6 text-center space-y-4 sv-enter">
          <Award className="w-12 h-12 mx-auto text-[var(--accent)]" />
          <h3 className="text-2xl font-bold tracking-tight">{activeQuiz.title}</h3>
          <div className="text-4xl font-extrabold tabular-nums text-[var(--accent)]">
            {correctCount} / {total} ({pct}%)
          </div>
          <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto">
            {pct >= 80
              ? 'Неймовірний результат! Ти знаєш конкурс краще за більшість журі.'
              : pct >= 50
                ? 'Гідна гра! Ще трохи уважності до деталей — і буде максимум.'
                : 'Гарна спроба! Повертайся ще раз, щоб побити свій рекорд.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
            <button
              type="button"
              onClick={() => startQuiz(activeQuiz)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Пройти ще раз
            </button>
            <button
              type="button"
              onClick={() => setActiveQuiz(null)}
              className="px-4 py-2.5 rounded-xl border border-[var(--border-strong)] text-sm font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              До списку вікторин
            </button>
          </div>
        </div>
      );
    }

    const q = activeQuiz.questions[step];
    const progressPct = Math.round(((step + 1) / total) * 100);

    return (
      <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-5 sv-enter">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              {activeQuiz.title}
            </div>
            <div className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
              Питання {step + 1} із {total}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveQuiz(null)}
            className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            Вийти
          </button>
        </div>

        <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <h3 className="text-lg sm:text-xl font-bold leading-snug">{q.text}</h3>

        <div className="grid grid-cols-1 gap-2.5">
          {q.options.map((opt, idx) => {
            const answered = selectedOpt !== null;
            const isCorrect = idx === q.correctIndex;
            const isPicked = idx === selectedOpt;
            let cls =
              'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--border-strong)]';
            if (answered) {
              if (isCorrect) cls = 'border-emerald-500/70 bg-emerald-500/15 text-[var(--ok)]';
              else if (isPicked) cls = 'border-red-500/70 bg-red-500/15 text-[var(--danger)]';
              else cls = 'border-[var(--border)] bg-[var(--surface-muted)] opacity-60';
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(idx)}
                className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${cls}`}
              >
                <span>{opt}</span>
                {answered && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {answered && isPicked && !isCorrect && <XCircle className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {selectedOpt !== null && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 flex flex-wrap items-center justify-between gap-3 sv-pop">
            <div className="text-sm text-[var(--ink-secondary)] flex-1 min-w-[200px]">
              {selectedOpt === q.correctIndex ? 'Точно в ціль! ' : 'Не цього разу. '}
              {q.explanation}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              {step + 1 >= total ? 'Показати результат' : 'Наступне питання'}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-4 sv-enter">
      <div>
        <h3 className="text-lg font-bold tracking-tight flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[var(--accent)]" />
          {t('extras.quizzes')} конкурсу
        </h3>
        <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
          Вікторини створює організатор у вкладці «Адмін → Вікторини». Оберіть тему та перевірте свої знання!
        </p>
      </div>

      {visibleQuizzes.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--ink-secondary)]">
          Опублікованих вікторин поки що немає. Адміністратор може додати їх у своєму редакторі вікторин.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleQuizzes.map((qz) => {
            const fresh = getFreshnessBadge(qz.createdAt, qz.updatedAt);
            return (
              <div
                key={qz.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 flex flex-col justify-between gap-3 sv-card-hover"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-base text-[var(--ink)]">{qz.title}</span>
                    {fresh && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                        {fresh === 'new' ? t('badge.new') : t('badge.updated')}
                      </span>
                    )}
                  </div>
                  {qz.description && (
                    <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">
                      {qz.description}
                    </p>
                  )}
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {qz.questions.length} запитань
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startQuiz(qz)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-hover)] transition cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Почати вікторину
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
