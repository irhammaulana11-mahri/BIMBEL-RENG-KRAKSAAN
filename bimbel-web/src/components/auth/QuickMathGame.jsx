import { useState, useEffect, useCallback } from "react";
import { Brain, Flame, RotateCcw, Trophy, Timer, Sparkles } from "lucide-react";

const BEST_SCORE_KEY = "bimbel_login_math_best";

const TOPICS = [
  { id: "mix", label: "Campuran" },
  { id: "addsub", label: "+ / −" },
  { id: "muldiv", label: "× / ÷" },
];

const DIFFICULTIES = [
  { id: "easy", label: "Mudah", basePoints: 10 },
  { id: "medium", label: "Sedang", basePoints: 12 },
  { id: "hard", label: "Sulit", basePoints: 15 },
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestion(topic, difficulty, level) {
  const ops =
    topic === "addsub"
      ? ["+", "-"]
      : topic === "muldiv"
        ? ["×", "÷"]
        : ["+", "-", "×", "÷"];
  const op = ops[randInt(0, ops.length - 1)];

  const addCap =
    difficulty === "easy"
      ? Math.min(15 + level * 2, 25)
      : difficulty === "medium"
        ? Math.min(35 + level * 4, 65)
        : Math.min(60 + level * 6, 120);
  const mulMin = difficulty === "easy" ? 2 : difficulty === "medium" ? 3 : 6;
  const mulCap =
    difficulty === "easy"
      ? 9
      : difficulty === "medium"
        ? Math.min(12 + Math.floor(level / 2), 15)
        : Math.min(16 + Math.floor(level / 2), 20);

  let prompt, answer;

  if (difficulty === "hard" && topic === "mix" && Math.random() < 0.35) {
    const x = randInt(3, 12);
    const y = randInt(2, 9);
    const z = randInt(4, 25);
    if (Math.random() < 0.5) {
      prompt = `${x} × ${y} + ${z}`;
      answer = x * y + z;
    } else {
      const base = x * y;
      const sub = randInt(2, Math.min(20, base - 1));
      prompt = `${x} × ${y} − ${sub}`;
      answer = base - sub;
    }
  } else if (op === "+") {
    const a = randInt(difficulty === "easy" ? 2 : 10, addCap);
    const b = randInt(difficulty === "easy" ? 2 : 8, addCap);
    prompt = `${a} + ${b}`;
    answer = a + b;
  } else if (op === "-") {
    const b = randInt(difficulty === "easy" ? 2 : 8, Math.max(12, Math.floor(addCap * 0.75)));
    const a = b + randInt(2, addCap);
    prompt = `${a} − ${b}`;
    answer = a - b;
  } else if (op === "×") {
    const a = randInt(mulMin, mulCap);
    const b = randInt(mulMin, mulCap);
    prompt = `${a} × ${b}`;
    answer = a * b;
  } else {
    const b = randInt(mulMin, mulCap);
    answer = randInt(mulMin, mulCap);
    const a = b * answer;
    prompt = `${a} ÷ ${b}`;
  }

  const spread = difficulty === "easy" ? 6 : difficulty === "medium" ? 10 : 16;
  const choices = new Set([answer]);
  while (choices.size < 4) {
    const offset = randInt(-spread, spread);
    const candidate = answer + (offset === 0 ? 1 : offset);
    if (candidate >= 0) choices.add(candidate);
  }

  const shuffled = Array.from(choices).sort(() => Math.random() - 0.5);
  return { prompt, answer, choices: shuffled };
}

export default function QuickMathGame() {
  const [topic, setTopic] = useState("mix");
  const [difficulty, setDifficulty] = useState("easy");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(
    () => Number(localStorage.getItem(BEST_SCORE_KEY)) || 0
  );
  const [question, setQuestion] = useState(() =>
    generateQuestion("mix", "easy", 0)
  );
  const [picked, setPicked] = useState(null);
  const [timedMode, setTimedMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [finished, setFinished] = useState(false);

  const nextQuestion = useCallback(
    (nextScore, nextTopic = topic, nextDiff = difficulty) => {
      setQuestion(
        generateQuestion(nextTopic, nextDiff, Math.floor(nextScore / 35))
      );
      setPicked(null);
    },
    [topic, difficulty]
  );

  useEffect(() => {
    if (!timedMode || finished) return;
    if (timeLeft <= 0) {
      setFinished(true);
      return;
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [timedMode, timeLeft, finished]);

  const handleRestart = (
    nextTopic = topic,
    nextDiff = difficulty,
    isTimed = timedMode
  ) => {
    setTopic(nextTopic);
    setDifficulty(nextDiff);
    setTimedMode(isTimed);
    setScore(0);
    setStreak(0);
    setTimeLeft(30);
    setFinished(false);
    setPicked(null);
    setQuestion(generateQuestion(nextTopic, nextDiff, 0));
  };

  const handleAnswer = (choice) => {
    if (picked !== null || finished) return;
    setPicked(choice);

    const correct = choice === question.answer;
    const nextStreak = correct ? streak + 1 : 0;
    const base =
      DIFFICULTIES.find((d) => d.id === difficulty)?.basePoints || 10;
    const points = correct ? base + Math.min(streak, 5) * 2 : 0;
    const nextScore = score + points;

    setStreak(nextStreak);
    setScore(nextScore);
    if (nextScore > best) {
      setBest(nextScore);
      localStorage.setItem(BEST_SCORE_KEY, String(nextScore));
    }

    setTimeout(() => {
      nextQuestion(nextScore);
    }, 480);
  };

  return (
    <div className="rounded-3xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-6 sm:p-7 shadow-2xl space-y-4">
      {/* Header Game */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-brand-500/25 border border-brand-400/40 flex items-center justify-center">
            <Brain className="w-5 h-5 text-blue-300" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Mini-Game Bimbel
            </p>
            <h3 className="text-base font-extrabold text-white leading-tight">
              Tantangan Hitung Cepat
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleRestart(topic, difficulty, !timedMode)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
            timedMode
              ? "bg-amber-400/20 border-amber-300/40 text-amber-200"
              : "bg-white/10 border-white/15 text-slate-300 hover:bg-white/15"
          }`}
          title="Ganti antara mode santai dan tantangan 30 detik"
        >
          <Timer className="w-3.5 h-3.5" />
          {timedMode ? `${timeLeft}d` : "Mode 30d"}
        </button>
      </div>

      {/* Topic + Difficulty + Scoreboard */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleRestart(t.id, difficulty, timedMode)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  topic === t.id
                    ? "bg-brand-500 text-white"
                    : "bg-white/10 text-slate-300 hover:bg-white/15"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs font-bold">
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

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-400 font-semibold mr-1">
            Level:
          </span>
          {DIFFICULTIES.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleRestart(topic, d.id, timedMode)}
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
      </div>

      {/* Arena Soal */}
      {finished ? (
        <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-6 text-center space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
            Waktu Habis!
          </p>
          <p className="text-3xl font-black text-white">Skor {score}</p>
          <p className="text-xs text-slate-300">
            Rekor terbaik Anda:{" "}
            <strong className="text-emerald-300">{best}</strong>
          </p>
          <button
            type="button"
            onClick={() => handleRestart(topic, difficulty, true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Main Lagi (30 Detik)
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 py-7 px-5 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Berapa hasilnya?
            </span>
            <p className="text-4xl font-black tracking-tight text-white mt-1.5">
              {question.prompt} = ?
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
                  className={`py-3.5 rounded-xl border text-lg font-extrabold transition-all cursor-pointer disabled:cursor-default ${btnStyle}`}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
