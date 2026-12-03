import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  Shuffle,
  Lightbulb,
  Gem,
  ChevronLeft,
  ChevronRight,
  Delete,
  Check,
  Sparkles,
  Trophy,
} from "lucide-react";

const GEMS_KEY = "bimbel_wordconnect_gems";
const LEVEL_KEY = "bimbel_wordconnect_level";

const LEVELS = [
  {
    title: "Pemanasan (EN)",
    letters: ["C", "A", "T"],
    words: ["CAT", "ACT"],
    bonus: [],
  },
  {
    title: "Kosakata Dasar (ID)",
    letters: ["B", "U", "K", "A"],
    words: ["BUKA", "BAKU", "AKU", "KAU"],
    bonus: ["BUK", "UBA"],
  },
  {
    title: "Bintang Kelas (EN)",
    letters: ["S", "T", "A", "R"],
    words: ["STAR", "ARTS", "RATS", "ART", "TAR", "RAT"],
    bonus: ["SAT", "ARS"],
  },
  {
    title: "Kata & Makna (ID)",
    letters: ["K", "A", "T", "A"],
    words: ["KATA", "AKTA", "TAKA", "ATA"],
    bonus: ["TAK", "KAT"],
  },
  {
    title: "Belajar Aktif (EN)",
    letters: ["P", "L", "A", "Y", "S"],
    words: ["PLAYS", "PLAY", "SLAP", "LAPS", "PAY", "LAY", "SAY"],
    bonus: ["LAP", "SAP", "ALP", "SPA"],
  },
  {
    title: "Rumah Ilmu (ID)",
    letters: ["R", "U", "M", "A", "H"],
    words: ["RUMAH", "HARUM", "ARUM", "RUAM", "MARU", "MAU"],
    bonus: ["HAR", "RAM", "URA"],
  },
  {
    title: "Semangat Belajar (EN)",
    letters: ["S", "T", "U", "D", "Y"],
    words: ["STUDY", "DUSTY", "STUD", "DUST", "DUTY"],
    bonus: ["STD", "YDS"],
  },
  {
    title: "Catatan Rapi (EN)",
    letters: ["N", "O", "T", "E", "S"],
    words: ["NOTES", "STONE", "TONES", "NOTE", "TONE", "SENT", "NEST", "ONE", "TEN"],
    bonus: ["SET", "NET", "SON", "NOT", "TOE", "NOS"],
  },
  {
    title: "Cerdas Cermat (EN)",
    letters: ["S", "M", "A", "R", "T"],
    words: ["SMART", "TRAMS", "MARTS", "MARS", "TRAM", "ARTS", "STAR", "ART", "ARM"],
    bonus: ["MAT", "RAM", "RAT", "SAT", "TAR", "MAR"],
  },
  {
    title: "Kelas Juara (ID)",
    letters: ["K", "E", "L", "A", "S"],
    words: ["KELAS", "LEKAS", "SELAK", "ALAS", "LEKA", "ELAK", "KALA", "LAS"],
    bonus: ["KAS", "SEK", "LES", "ESA", "ELA"],
  },
];

function buildCrossword(wordList) {
  const sorted = [...wordList].sort((a, b) => b.length - a.length);
  const placed = [{ word: sorted[0], r: 0, c: 0, dir: "H" }];
  const grid = new Map();
  const put = (w, r, c, dir) => {
    for (let i = 0; i < w.length; i++) {
      grid.set(`${r + (dir === "V" ? i : 0)},${c + (dir === "H" ? i : 0)}`, w[i]);
    }
  };
  put(sorted[0], 0, 0, "H");

  for (let idx = 1; idx < sorted.length; idx++) {
    const w = sorted[idx];
    let best = null;
    for (const p of placed) {
      const dir = p.dir === "H" ? "V" : "H";
      for (let pi = 0; pi < p.word.length; pi++) {
        for (let wi = 0; wi < w.length; wi++) {
          if (p.word[pi] !== w[wi]) continue;
          const pr = p.r + (p.dir === "V" ? pi : 0);
          const pc = p.c + (p.dir === "H" ? pi : 0);
          const r = pr - (dir === "V" ? wi : 0);
          const c = pc - (dir === "H" ? wi : 0);

          let valid = true;
          for (let k = -1; k <= w.length; k++) {
            const cr = r + (dir === "V" ? k : 0);
            const cc = c + (dir === "H" ? k : 0);
            const key = `${cr},${cc}`;
            if (k === -1 || k === w.length) {
              if (grid.has(key)) {
                valid = false;
                break;
              }
            } else {
              const existing = grid.get(key);
              if (existing && existing !== w[k]) {
                valid = false;
                break;
              }
              if (!existing) {
                const n1 = `${cr + (dir === "H" ? 1 : 0)},${cc + (dir === "V" ? 1 : 0)}`;
                const n2 = `${cr - (dir === "H" ? 1 : 0)},${cc - (dir === "V" ? 1 : 0)}`;
                if (grid.has(n1) || grid.has(n2)) {
                  valid = false;
                  break;
                }
              }
            }
          }
          if (valid) {
            best = { word: w, r, c, dir };
            break;
          }
        }
        if (best) break;
      }
      if (best) break;
    }
    if (best) {
      placed.push(best);
      put(best.word, best.r, best.c, best.dir);
    }
  }

  const minR = Math.min(...placed.map((p) => p.r));
  const minC = Math.min(...placed.map((p) => p.c));
  const normalized = placed.map((p) => ({
    ...p,
    r: p.r - minR,
    c: p.c - minC,
  }));

  let rows = 0;
  let cols = 0;
  const cells = new Map();
  for (const p of normalized) {
    for (let i = 0; i < p.word.length; i++) {
      const r = p.r + (p.dir === "V" ? i : 0);
      const c = p.c + (p.dir === "H" ? i : 0);
      rows = Math.max(rows, r + 1);
      cols = Math.max(cols, c + 1);
      const key = `${r},${c}`;
      if (!cells.has(key)) {
        cells.set(key, { r, c, letter: p.word[i], words: [] });
      }
      cells.get(key).words.push(p.word);
    }
  }
  return {
    rows,
    cols,
    cells,
    placedWords: normalized.map((p) => p.word),
  };
}

export default function WordConnectGame() {
  const [levelIdx, setLevelIdx] = useState(() => {
    const saved = Number(localStorage.getItem(LEVEL_KEY));
    return Number.isFinite(saved) && saved >= 0 && saved < LEVELS.length ? saved : 0;
  });
  const [gems, setGems] = useState(() => {
    const saved = localStorage.getItem(GEMS_KEY);
    return saved !== null ? Number(saved) : 150;
  });
  const [wheelLetters, setWheelLetters] = useState(() => LEVELS[levelIdx].letters);
  const [solvedWords, setSolvedWords] = useState([]);
  const [bonusFound, setBonusFound] = useState([]);
  const [hintedCells, setHintedCells] = useState([]);
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [feedback, setFeedback] = useState(null); // { text, tone }
  const [isDragging, setIsDragging] = useState(false);
  const wheelRef = useRef(null);

  const level = LEVELS[levelIdx];
  const board = useMemo(() => buildCrossword(level.words), [level]);

  useEffect(() => {
    localStorage.setItem(GEMS_KEY, String(gems));
  }, [gems]);

  useEffect(() => {
    localStorage.setItem(LEVEL_KEY, String(levelIdx));
  }, [levelIdx]);

  const changeLevel = (nextIdx) => {
    const wrapped = (nextIdx + LEVELS.length) % LEVELS.length;
    setLevelIdx(wrapped);
    setWheelLetters(LEVELS[wrapped].letters);
    setSolvedWords([]);
    setBonusFound([]);
    setHintedCells([]);
    setSelectedIndices([]);
    setFeedback(null);
  };

  const showToastFeedback = (text, tone) => {
    setFeedback({ text, tone });
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 1400);
  };

  const currentGuess = selectedIndices.map((i) => wheelLetters[i]).join("");
  const levelCompleted =
    board.placedWords.length > 0 &&
    board.placedWords.every((w) => solvedWords.includes(w));

  const submitGuess = useCallback(
    (guess) => {
      if (guess.length < 2) {
        setSelectedIndices([]);
        return;
      }

      if (board.placedWords.includes(guess)) {
        if (solvedWords.includes(guess)) {
          showToastFeedback(`"${guess}" sudah ditemukan`, "amber");
        } else {
          const nextSolved = [...solvedWords, guess];
          setSolvedWords(nextSolved);
          const clearedAll = board.placedWords.every((w) => nextSolved.includes(w));
          const reward = clearedAll ? 35 : 10;
          setGems((g) => g + reward);
          showToastFeedback(
            clearedAll ? `Hebat! Level selesai (+${reward} 💎)` : `Benar! +${reward} 💎`,
            "emerald"
          );
        }
      } else if (level.bonus.includes(guess)) {
        if (bonusFound.includes(guess)) {
          showToastFeedback(`Kata bonus "${guess}" sudah tercatat`, "amber");
        } else {
          setBonusFound((b) => [...b, guess]);
          setGems((g) => g + 5);
          showToastFeedback(`Kata bonus! +5 💎`, "blue");
        }
      } else {
        showToastFeedback(`"${guess}" belum sesuai`, "rose");
      }

      setSelectedIndices([]);
    },
    [board.placedWords, solvedWords, level.bonus, bonusFound]
  );

  const handleShuffle = () => {
    setSelectedIndices([]);
    setWheelLetters((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  const handleHint = () => {
    const COST = 25;
    if (gems < COST) {
      showToastFeedback("Poin permata tidak cukup (butuh 25)", "rose");
      return;
    }
    const hiddenKeys = [];
    board.cells.forEach((cell, key) => {
      const revealedByWord = cell.words.some((w) => solvedWords.includes(w));
      if (!revealedByWord && !hintedCells.includes(key)) {
        hiddenKeys.push(key);
      }
    });
    if (hiddenKeys.length === 0) return;

    const pick = hiddenKeys[Math.floor(Math.random() * hiddenKeys.length)];
    setHintedCells((prev) => [...prev, pick]);
    setGems((g) => g - COST);
    showToastFeedback("1 huruf dibuka (-25 💎)", "blue");
  };

  // Pointer drag support across wheel buttons
  const handleWheelPointerMove = (e) => {
    if (!isDragging) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const btn = el?.closest?.("[data-wheel-idx]");
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-wheel-idx"));
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) {
        // Backtrack to previous letter if dragging back
        if (prev.length >= 2 && prev[prev.length - 2] === idx) {
          return prev.slice(0, -1);
        }
        return prev;
      }
      return [...prev, idx];
    });
  };

  const handleWheelPointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (selectedIndices.length >= 2) {
      submitGuess(currentGuess);
    }
  };

  // Compute wheel node positions (percentage / px in a 156x156 wheel)
  const wheelSize = 184;
  const radius = 63;
  const center = wheelSize / 2;
  const nodePositions = wheelLetters.map((_, i) => {
    const angle = (i / wheelLetters.length) * Math.PI * 2 - Math.PI / 2;
    return {
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius,
    };
  });

  // Dynamic cell size so larger grids stay compact inside max-w-[600px]
  const maxDim = Math.max(board.rows, board.cols, 4);
  const cellPx = maxDim <= 4 ? 42 : maxDim <= 6 ? 34 : 28;

  return (
    <div
      className="rounded-3xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-6 shadow-2xl space-y-4 select-none"
      onPointerUp={handleWheelPointerUp}
      onPointerLeave={handleWheelPointerUp}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => changeLevel(levelIdx - 1)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
            title="Level sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/10">
            <span className="text-[11px] font-extrabold text-white">
              Lv {levelIdx + 1}/{LEVELS.length}
            </span>
            <span className="text-[10px] text-blue-300 ml-1.5 font-semibold">
              {level.title}
            </span>
          </div>
          <button
            type="button"
            onClick={() => changeLevel(levelIdx + 1)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
            title="Level berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-1 text-xs font-extrabold text-emerald-200">
            <Gem className="w-3.5 h-3.5 text-emerald-300" />
            {gems}
          </span>
          <button
            type="button"
            onClick={handleHint}
            disabled={levelCompleted}
            className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 hover:bg-amber-400/30 disabled:opacity-40 border border-amber-300/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 cursor-pointer"
            title="Buka 1 huruf (25 permata)"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            25
          </button>
        </div>
      </div>

      {/* Arena: Crossword Left + Letter Wheel Right */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5 rounded-2xl bg-slate-900/70 border border-white/10 p-5">
        {/* Crossword Grid */}
        <div className="flex-1 flex flex-col items-center justify-center min-h-[196px]">
          <div
            className="grid gap-1"
            style={{
              gridTemplateColumns: `repeat(${board.cols}, ${cellPx}px)`,
            }}
          >
            {Array.from({ length: board.rows }).map((_, r) =>
              Array.from({ length: board.cols }).map((__, c) => {
                const key = `${r},${c}`;
                const cell = board.cells.get(key);
                if (!cell) {
                  return <div key={key} style={{ width: cellPx, height: cellPx }} />;
                }
                const isSolved = cell.words.some((w) => solvedWords.includes(w));
                const isHinted = hintedCells.includes(key);
                const visible = isSolved || isHinted;
                return (
                  <div
                    key={key}
                    style={{ width: cellPx, height: cellPx }}
                    className={`rounded-lg flex items-center justify-center font-black transition-all ${
                      cellPx <= 26 ? "text-xs" : "text-sm"
                    } ${
                      isSolved
                        ? "bg-brand-500 text-white border border-blue-300/60 shadow-sm"
                        : isHinted
                          ? "bg-amber-500/30 text-amber-200 border border-amber-400/60"
                          : "bg-white/10 text-transparent border border-white/20"
                    }`}
                  >
                    {visible ? cell.letter : ""}
                  </div>
                );
              })
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-2.5 font-semibold">
            Kata ditemukan: {solvedWords.length}/{board.placedWords.length}
            {bonusFound.length > 0 && ` • Bonus: ${bonusFound.length}`}
          </p>
        </div>

        {/* Circular Letter Wheel */}
        <div className="flex flex-col items-center gap-2.5 shrink-0">
          {/* Preview kata atau feedback */}
          <div className="h-7 flex items-center justify-center">
            {feedback ? (
              <span
                className={`px-3 py-0.5 rounded-full text-xs font-bold ${
                  feedback.tone === "emerald"
                    ? "bg-emerald-500/25 text-emerald-200"
                    : feedback.tone === "amber"
                      ? "bg-amber-500/25 text-amber-200"
                      : feedback.tone === "blue"
                        ? "bg-blue-500/25 text-blue-200"
                        : "bg-rose-500/25 text-rose-200"
                }`}
              >
                {feedback.text}
              </span>
            ) : currentGuess ? (
              <span className="px-3 py-0.5 rounded-full bg-brand-500 text-white text-xs font-black tracking-widest">
                {currentGuess}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-blue-300" />
                Seret atau ketuk huruf
              </span>
            )}
          </div>

          {levelCompleted ? (
            <div className="w-[184px] h-[184px] rounded-full bg-emerald-500/15 border border-emerald-400/40 flex flex-col items-center justify-center text-center p-4 space-y-2.5">
              <Trophy className="w-7 h-7 text-amber-300" />
              <p className="text-xs font-extrabold text-white">Level Selesai!</p>
              <button
                type="button"
                onClick={() => changeLevel(levelIdx + 1)}
                className="px-3 py-1.5 rounded-full bg-brand-500 hover:bg-brand-600 text-[11px] font-bold text-white cursor-pointer"
              >
                Level Berikutnya
              </button>
            </div>
          ) : (
            <div
              ref={wheelRef}
              onPointerMove={handleWheelPointerMove}
              style={{ width: wheelSize, height: wheelSize }}
              className="relative rounded-full bg-white/95 shadow-xl touch-none"
            >
              {/* Connecting SVG lines */}
              <svg
                width={wheelSize}
                height={wheelSize}
                className="absolute inset-0 pointer-events-none"
              >
                {selectedIndices.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#465FFF"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={selectedIndices
                      .map((idx) => `${nodePositions[idx].x},${nodePositions[idx].y}`)
                      .join(" ")}
                  />
                )}
              </svg>

              {/* Center Shuffle */}
              <button
                type="button"
                onClick={handleShuffle}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer z-10"
                title="Acak huruf"
              >
                <Shuffle className="w-4 h-4" />
              </button>

              {/* Letter Nodes */}
              {wheelLetters.map((letter, idx) => {
                const pos = nodePositions[idx];
                const isSelected = selectedIndices.includes(idx);
                return (
                  <button
                    key={`${idx}-${letter}`}
                    type="button"
                    data-wheel-idx={idx}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                      setSelectedIndices((prev) =>
                        prev.includes(idx) ? prev : [...prev, idx]
                      );
                    }}
                    style={{
                      left: pos.x - 22,
                      top: pos.y - 22,
                      width: 44,
                      height: 44,
                    }}
                    className={`absolute rounded-full font-black text-lg flex items-center justify-center transition-transform cursor-pointer z-10 ${
                      isSelected
                        ? "bg-brand-500 text-white scale-110 shadow-md"
                        : "bg-transparent text-slate-900 hover:bg-slate-200/70"
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          )}

          {/* Tap-mode controls (helpful if user taps letter by letter instead of dragging) */}
          {!levelCompleted && selectedIndices.length > 0 && !isDragging && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedIndices((prev) => prev.slice(0, -1))}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="Hapus huruf terakhir"
              >
                <Delete className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => submitGuess(currentGuess)}
                className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Cek
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
