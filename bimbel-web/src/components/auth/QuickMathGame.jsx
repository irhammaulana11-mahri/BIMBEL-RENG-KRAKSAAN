import { useState, useEffect, useCallback } from "react";
import { Brain, Flame, RotateCcw, Trophy, Timer, Sparkles } from "lucide-react";

const BEST_SCORE_KEY = "bimbel_login_math_best";

const TOPICS = [
  { id: "mix", label: "Campuran" },
  { id: "addsub", label: "+ / −" },
  { id: "muldiv", label: "× / ÷" },
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestion(topic, level) {
  const ops =
    topic === "addsub"
      ? ["+", "-"]
      : topic === "muldiv"
        ? ["×", "÷"]
        : ["+", "-", "×", "÷"];
  const op = ops[randInt(0, ops.length - 1)];
  const maxBase = Math.min(12 + level * 4, 45);

  let a, b, answer;
  if (op === "+") {
    a = randInt(4, maxBase);
    b = randInt(3, maxBase);
    answer = a + b;
  } else if (op === "-") {
    b = randInt(3, Math.max(10, Math.floor(maxBase * 0.8)));
    a = b + randInt(2, maxBase);
    answer = a - b;
  } else if (op === "×") {
    const cap = Math.min(9 + Math.floor(level / 2), 15);
    a = randInt(2, cap);
    b = randInt(2, cap);
    answer = a * b;
  } else {
    const cap = Math.min(9 + Math.floor(level / 2), 14);
    b = randInt(2, cap);
    answer = randInt(2, cap);
    a = b * answer;
  }

  const choices = new Set([answer]);
  while (choices.size < 4) {
    const offset = randInt(-8, 8);
    const candidate = answer + (offset === 0 ? 1 : offset);
    if (candidate >= 0) choices.add(candidate);
  }

  const shuffled = Array.from(choices).sort(() => Math.random() - 0.5);
  return { prompt: `${a} ${op} ${b}`, answer, choices: shuffled };
}

export default function QuickMathGame() {
  const [topic, setTopic] = useState("mix");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(
    () => Number(localStorage.getItem(BEST_SCORE_KEY)) || 0
  );
  const [question, setQuestion] = useState(() => generateQuestion("mix", 0));
  const [picked, setPicked] = useState(null);
  const [timedMode, setTimedMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [finished, setFinished] = useState(false);

  const nextQuestion = useCallback(
    (nextScore, nextTopic = topic) => {
      setQuestion(generateQuestion(nextTopic, Math.floor(nextScore / 30)));
      setPicked(null);
    },
    [topic]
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

  const handleRestart = (nextTopic = topic, isTimed = timedMode) => {
    setTopic(nextTopic);
    setTimedMode(isTimed);
    setScore(0);
    setStreak(0);
    setTimeLeft(30);
    setFinished(false);
    setPicked(null);
    setQuestion(generateQuestion(nextTopic, 0));
  };

  const handleAnswer = (choice) => {
    if (picked !== null || finished) return;
    setPicked(choice);

    const correct = choice === question.answer;
    const nextStreak = correct ? streak + 1 : 0;
    const points = correct ? 10 + Math.min(streak, 5) * 2 : 0;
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
    <div className="rounded-3xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-6 shadow-2xl space-y-5">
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
          onClick={() => handleRestart(topic, !timedMode)}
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

      {/* Topic Pills + Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleRestart(t.id, timedMode)}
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

      {/* Arena Soal */}
      {finished ? (
        <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-6 text-center space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
            Waktu Habis!
          </p>
          <p className="text-3xl font-black text-white">Skor {score}</p>
          <p className="text-xs text-slate-300">
            Rekor terbaik Anda: <strong className="text-emerald-300">{best}</strong>
          </p>
          <button
            type="button"
            onClick={() => handleRestart(topic, true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Main Lagi (30 Detik)
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 py-6 px-4 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Berapa hasilnya?
            </span>
            <p className="text-3xl sm:text-4xl font-black tracking-tight text-white mt-1">
              {question.prompt} = ?
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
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
                  className={`py-3 rounded-xl border text-base font-extrabold transition-all cursor-pointer disabled:cursor-default ${btnStyle}`}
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
