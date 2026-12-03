import { useState } from "react";
import { Calculator, Languages, Atom } from "lucide-react";
import QuickMathGame from "./QuickMathGame";
import QuizMiniGame from "./QuizMiniGame";

const VOCAB_QUESTIONS = [
  { tag: "Kosakata", prompt: 'Arti kata "Knowledge" adalah…', answer: "Pengetahuan", choices: ["Pengetahuan", "Keberanian", "Ketenangan", "Kebiasaan"] },
  { tag: "Kosakata", prompt: 'Arti kata "Achieve" adalah…', answer: "Mencapai", choices: ["Mencapai", "Menerima", "Menghindari", "Mengulang"] },
  { tag: "Kosakata", prompt: 'Arti kata "Diligent" adalah…', answer: "Rajin", choices: ["Rajin", "Ragu", "Ramah", "Ringan"] },
  { tag: "Kosakata", prompt: 'Arti kata "Environment" adalah…', answer: "Lingkungan", choices: ["Lingkungan", "Peralatan", "Pertemuan", "Pengalaman"] },
  { tag: "Kosakata", prompt: 'Arti kata "Curious" adalah…', answer: "Ingin tahu", choices: ["Ingin tahu", "Percaya diri", "Terburu-buru", "Sangat yakin"] },
  { tag: "Kosakata", prompt: 'Arti kata "Improve" adalah…', answer: "Meningkatkan", choices: ["Meningkatkan", "Menunda", "Memisahkan", "Menyembunyikan"] },
  { tag: "Kosakata", prompt: 'Arti kata "Solution" adalah…', answer: "Solusi", choices: ["Solusi", "Syarat", "Catatan", "Alasan"] },
  { tag: "Kosakata", prompt: 'Arti kata "Responsible" adalah…', answer: "Bertanggung jawab", choices: ["Bertanggung jawab", "Berpengalaman", "Berbeda pendapat", "Bersemangat"] },
  { tag: "Kosakata", prompt: 'Arti kata "Encourage" adalah…', answer: "Mendorong / Menyemangati", choices: ["Mendorong / Menyemangati", "Mengingat kembali", "Membandingkan", "Menjelaskan"] },
  { tag: "Kosakata", prompt: 'Arti kata "Accurate" adalah…', answer: "Akurat / Tepat", choices: ["Akurat / Tepat", "Sederhana", "Cukup luas", "Mudah diingat"] },
];

const SCIENCE_QUESTIONS = [
  { tag: "IPA", prompt: "Planet terdekat dengan Matahari adalah…", answer: "Merkurius", choices: ["Merkurius", "Venus", "Mars", "Jupiter"] },
  { tag: "Kimia", prompt: "Rumus kimia air adalah…", answer: "H₂O", choices: ["H₂O", "CO₂", "NaCl", "O₂"] },
  { tag: "Fisika", prompt: "Alat untuk mengukur kuat arus listrik disebut…", answer: "Amperemeter", choices: ["Amperemeter", "Voltmeter", "Barometer", "Termometer"] },
  { tag: "Biologi", prompt: "Proses tumbuhan membuat makanan dengan cahaya disebut…", answer: "Fotosintesis", choices: ["Fotosintesis", "Respirasi", "Transpirasi", "Fermentasi"] },
  { tag: "Geografi", prompt: "Gunung berapi aktif di Kabupaten Probolinggo adalah…", answer: "Gunung Bromo", choices: ["Gunung Bromo", "Gunung Merapi", "Gunung Rinjani", "Gunung Kerinci"] },
  { tag: "Fisika", prompt: "Satuan internasional (SI) untuk gaya adalah…", answer: "Newton", choices: ["Newton", "Joule", "Watt", "Pascal"] },
  { tag: "Biologi", prompt: "Bagian sel yang berfungsi sebagai pusat kendali adalah…", answer: "Nukleus", choices: ["Nukleus", "Ribosom", "Vakuola", "Membran"] },
  { tag: "Umum", prompt: "Tanggal diperingatinya Hari Pendidikan Nasional adalah…", answer: "2 Mei", choices: ["2 Mei", "20 Mei", "17 Agustus", "10 November"] },
  { tag: "IPA", prompt: "Gas terbanyak di atmosfer Bumi adalah…", answer: "Nitrogen", choices: ["Nitrogen", "Oksigen", "Karbon dioksida", "Argon"] },
  { tag: "Umum", prompt: "Sudut siku-siku memiliki besar…", answer: "90°", choices: ["90°", "45°", "120°", "180°"] },
];

const GAMES = [
  { id: "math", label: "Hitung Cepat", icon: Calculator },
  { id: "vocab", label: "Kosakata EN", icon: Languages },
  { id: "science", label: "Kuis IPA & Umum", icon: Atom },
];

export default function LoginMiniGames() {
  const [activeGame, setActiveGame] = useState("math");

  return (
    <div className="space-y-3">
      {/* Selector Jenis Game */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/[0.06] border border-white/15 p-1.5 backdrop-blur-md">
        {GAMES.map((g) => {
          const Icon = g.icon;
          const isActive = activeGame === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGame(g.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-brand-500 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{g.label}</span>
            </button>
          );
        })}
      </div>

      {/* Konten Game Aktif */}
      {activeGame === "math" ? (
        <QuickMathGame />
      ) : (
        <div className="rounded-3xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-6 shadow-2xl">
          {activeGame === "vocab" ? (
            <QuizMiniGame
              key="vocab"
              icon={Languages}
              badge="Mini-Game Bahasa"
              title="Tebak Kosakata Inggris"
              storageKey="bimbel_login_vocab_best"
              questions={VOCAB_QUESTIONS}
            />
          ) : (
            <QuizMiniGame
              key="science"
              icon={Atom}
              badge="Mini-Game Sains & Umum"
              title="Kuis IPA & Pengetahuan Umum"
              storageKey="bimbel_login_science_best"
              questions={SCIENCE_QUESTIONS}
            />
          )}
        </div>
      )}
    </div>
  );
}
