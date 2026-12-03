import { useState, useCallback, useMemo } from "react";
import { Flame, RotateCcw, Trophy, Sparkles } from "lucide-react";

const DIFFICULTIES = [
  { id: "all", label: "Semua" },
  { id: "easy", label: "Mudah" },
  { id: "medium", label: "Sedang" },
  { id: "hard", label: "Sulit" },
];

const POINTS_BY_DIFF = { easy: 10, medium: 12, hard: 15 };

function pickRandomQuestion(questions, excludePrompt) {
  const pool =
    questions.length > 1
      ? questions.filter((q) => q.prompt !== excludePrompt)
      : questions;
  const item = pool[Math.floor(Math.random() * pool.length)];
  const choices = [...item.choices].sort(() => Math.random() - 0.5);
  return { ...item, choices };
}

export default function QuizMiniGame({
  icon: Icon,
  badge,
  title,
  storageKey,
  questions,
}) {
  const [difficulty, setDifficulty] = useState("all");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(
    () => Number(localStorage.getItem(storageKey)) || 0
  );

  const pool = useMemo(
    () =>
      difficulty === "all"
        ? questions
        : questions.filter((q) => q.level === difficulty),
    [questions, difficulty]
  );

  const [question, setQuestion] = useState(() =>
    pickRandomQuestion(questions, null)
  );
  const [picked, setPicked] = useState(null);

  const nextQuestion = useCallback(
    (currentPrompt, activePool = pool) => {
      setQuestion(pickRandomQuestion(activePool, currentPrompt));
      setPicked(null);
    },
    [pool]
  );

  const handleChangeDifficulty = (nextDiff) => {
    setDifficulty(nextDiff);
    const nextPool =
      nextDiff === "all"
        ? questions
        : questions.filter((q) => q.level === nextDiff);
    setPicked(null);
    setQuestion(pickRandomQuestion(nextPool, null));
  };

  const handleRestart = () => {
    setScore(0);
    setStreak(0);
    setPicked(null);
    setQuestion(pickRandomQuestion(pool, null));
  };

  const handleAnswer = (choice) => {
    if (picked !== null) return;
    setPicked(choice);

    const correct = choice === question.answer;
    const nextStreak = correct ? streak + 1 : 0;
    const base = POINTS_BY_DIFF[question.level] || 10;
    const points = correct ? base + Math.min(streak, 5) * 2 : 0;
    const nextScore = score + points;

    setStreak(nextStreak);
    setScore(nextScore);
    if (nextScore > best) {
      setBest(nextScore);
      localStorage.setItem(storageKey, String(nextScore));
    }

    setTimeout(() => {
      nextQuestion(question.prompt, pool);
    }, 520);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-brand-500/25 border border-brand-400/40 flex items-center justify-center">
            <Icon className="w-5 h-5 text-blue-300" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {badge}
            </p>
            <h3 className="text-base font-extrabold text-white leading-tight">
              {title}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRestart}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold bg-white/10 border border-white/15 text-slate-300 hover:bg-white/15 transition-colors cursor-pointer"
          title="Reset skor"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      {/* Filter Kesulitan & Skor */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex flex-wrap items-center gap-1.5">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleChangeDifficulty(d.id)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                difficulty === d.id
                  ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-200"
                  : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-200">Skor: {score}</span>
          {streak > 1 && (
            <span className="inline-flex items-center gap-0.5 text-amber-300">
              <Flame className="w-3.5 h-3.5" />x{streak}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Trophy className="w-3.5 h-3.5" />
            {best}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-900/70 border border-white/10 py-6 px-5 text-center space-y-2">
        <div className="flex items-center justify-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold uppercase tracking-wider text-blue-200">
            {question.tag || "Soal Acak"}
          </span>
          <span className="text-[10px] font-semibold text-slate-400">
            ({pool.length} soal)
          </span>
        </div>
        <p className="text-xl font-extrabold tracking-tight text-white leading-snug">
          {question.prompt}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {question.choices.map((choice) => {
          const isPicked = picked === choice;
          const isCorrect = choice === question.answer;
          let btnStyle =
            "bg-white/10 hover:bg-white/20 border-white/15 text-white";
          if (picked !== null) {
            if (isCorrect) {
              btnStyle =
                "bg-emerald-500/30 border-emerald-400 text-emerald-100";
            } else if (isPicked) {
              btnStyle = "bg-rose-500/30 border-rose-400 text-rose-100";
            } else {
              btnStyle = "bg-white/5 border-white/10 text-slate-400";
            }
          }

          return (
            <button
              key={choice}
              type="button"
              disabled={picked !== null}
              onClick={() => handleAnswer(choice)}
              className={`py-3 px-3.5 rounded-xl border text-sm font-bold transition-all cursor-pointer disabled:cursor-default ${btnStyle}`}
            >
              {choice}
            </button>
          );
        })}
      </div>
    </div>
  );
}
