import { useState } from "react";
import { Calculator, Languages, Atom, Grid2x2 } from "lucide-react";
import QuickMathGame from "./QuickMathGame";
import QuizMiniGame from "./QuizMiniGame";
import WordConnectGame from "./WordConnectGame";

const VOCAB_QUESTIONS = [
  // Mudah (10)
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Knowledge" adalah…', answer: "Pengetahuan", choices: ["Pengetahuan", "Keberanian", "Ketenangan", "Kebiasaan"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Book" adalah…', answer: "Buku", choices: ["Buku", "Meja", "Pensil", "Tas"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Student" adalah…', answer: "Siswa", choices: ["Siswa", "Guru", "Kepala Sekolah", "Orang Tua"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Diligent" adalah…', answer: "Rajin", choices: ["Rajin", "Ragu", "Ramah", "Ringan"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Library" adalah…', answer: "Perpustakaan", choices: ["Perpustakaan", "Laboratorium", "Kantin", "Lapangan"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Homework" adalah…', answer: "Pekerjaan rumah", choices: ["Pekerjaan rumah", "Ujian harian", "Jam istirahat", "Papan tulis"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Answer" adalah…', answer: "Jawaban", choices: ["Jawaban", "Pertanyaan", "Catatan", "Judul"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Smart" adalah…', answer: "Cerdas", choices: ["Cerdas", "Cepat", "Tenang", "Lucu"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Practice" adalah…', answer: "Latihan", choices: ["Latihan", "Liburan", "Pelajaran", "Peraturan"] },
  { level: "easy", tag: "Dasar", prompt: 'Arti kata "Success" adalah…', answer: "Keberhasilan", choices: ["Keberhasilan", "Kesulitan", "Kesempatan", "Keputusan"] },

  // Sedang (10)
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Achieve" adalah…', answer: "Mencapai", choices: ["Mencapai", "Menerima", "Menghindari", "Mengulang"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Environment" adalah…', answer: "Lingkungan", choices: ["Lingkungan", "Peralatan", "Pertemuan", "Pengalaman"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Curious" adalah…', answer: "Ingin tahu", choices: ["Ingin tahu", "Percaya diri", "Terburu-buru", "Sangat yakin"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Improve" adalah…', answer: "Meningkatkan", choices: ["Meningkatkan", "Menunda", "Memisahkan", "Menyembunyikan"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Solution" adalah…', answer: "Solusi", choices: ["Solusi", "Syarat", "Catatan", "Alasan"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Responsible" adalah…', answer: "Bertanggung jawab", choices: ["Bertanggung jawab", "Berpengalaman", "Berbeda pendapat", "Bersemangat"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Encourage" adalah…', answer: "Menyemangati", choices: ["Menyemangati", "Mengingat kembali", "Membandingkan", "Menjelaskan"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Accurate" adalah…', answer: "Akurat / Tepat", choices: ["Akurat / Tepat", "Sederhana", "Cukup luas", "Mudah diingat"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Determine" adalah…', answer: "Menentukan", choices: ["Menentukan", "Menghapus", "Mengurangi", "Menyalin"] },
  { level: "medium", tag: "Menengah", prompt: 'Arti kata "Summarize" adalah…', answer: "Merangkum", choices: ["Merangkum", "Membaca", "Menggambar", "Menghafal"] },

  // Sulit / UTBK (10)
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Inevitable" adalah…', answer: "Tidak terelakkan", choices: ["Tidak terelakkan", "Tidak penting", "Sangat jarang", "Mudah diubah"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Ambiguous" adalah…', answer: "Bermakna ganda / Rancu", choices: ["Bermakna ganda / Rancu", "Sangat jelas", "Terlalu singkat", "Sudah pasti"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Perseverance" adalah…', answer: "Ketekunan", choices: ["Ketekunan", "Keraguan", "Kelelahan", "Keberuntungan"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Significant" adalah…', answer: "Penting / Bermakna", choices: ["Penting / Bermakna", "Sepele", "Sementara", "Terbatas"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Elaborate" (kata kerja) adalah…', answer: "Menjelaskan rinci", choices: ["Menjelaskan rinci", "Menyingkat", "Mengabaikan", "Membatalkan"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Fluctuate" adalah…', answer: "Naik turun", choices: ["Naik turun", "Tetap stabil", "Menghilang", "Bertambah terus"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Hypothesis" adalah…', answer: "Dugaan sementara", choices: ["Dugaan sementara", "Kesimpulan akhir", "Bukti nyata", "Daftar pustaka"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Resilient" adalah…', answer: "Tangguh / Cepat pulih", choices: ["Tangguh / Cepat pulih", "Mudah menyerah", "Kaku", "Terlambat"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Distinguish" adalah…', answer: "Membedakan", choices: ["Membedakan", "Menyamakan", "Menggabungkan", "Menyembunyikan"] },
  { level: "hard", tag: "UTBK", prompt: 'Arti kata "Consequence" adalah…', answer: "Akibat / Konsekuensi", choices: ["Akibat / Konsekuensi", "Penyebab awal", "Tujuan utama", "Syarat mutlak"] },
];

const SCIENCE_QUESTIONS = [
  // Mudah (10)
  { level: "easy", tag: "IPA", prompt: "Planet terdekat dengan Matahari adalah…", answer: "Merkurius", choices: ["Merkurius", "Venus", "Mars", "Jupiter"] },
  { level: "easy", tag: "Kimia", prompt: "Rumus kimia air adalah…", answer: "H₂O", choices: ["H₂O", "CO₂", "NaCl", "O₂"] },
  { level: "easy", tag: "Biologi", prompt: "Proses tumbuhan membuat makanan dengan cahaya disebut…", answer: "Fotosintesis", choices: ["Fotosintesis", "Respirasi", "Transpirasi", "Fermentasi"] },
  { level: "easy", tag: "Geografi", prompt: "Gunung berapi aktif di Kabupaten Probolinggo adalah…", answer: "Gunung Bromo", choices: ["Gunung Bromo", "Gunung Merapi", "Gunung Rinjani", "Gunung Kerinci"] },
  { level: "easy", tag: "Umum", prompt: "Tanggal diperingatinya Hari Pendidikan Nasional adalah…", answer: "2 Mei", choices: ["2 Mei", "20 Mei", "17 Agustus", "10 November"] },
  { level: "easy", tag: "Matematika", prompt: "Sudut siku-siku memiliki besar…", answer: "90°", choices: ["90°", "45°", "120°", "180°"] },
  { level: "easy", tag: "IPA", prompt: "Perubahan wujud benda dari cair menjadi gas disebut…", answer: "Menguap", choices: ["Menguap", "Membeku", "Menyublim", "Mengembun"] },
  { level: "easy", tag: "Biologi", prompt: "Hewan pemakan tumbuhan saja disebut…", answer: "Herbivora", choices: ["Herbivora", "Karnivora", "Omnivora", "Insektivora"] },
  { level: "easy", tag: "Umum", prompt: "Ibu kota Provinsi Jawa Timur adalah…", answer: "Surabaya", choices: ["Surabaya", "Malang", "Sidoarjo", "Kediri"] },
  { level: "easy", tag: "Fisika", prompt: "Sumber energi utama bagi kehidupan di Bumi adalah…", answer: "Matahari", choices: ["Matahari", "Bulan", "Angin", "Batu bara"] },

  // Sedang (10)
  { level: "medium", tag: "Fisika", prompt: "Alat untuk mengukur kuat arus listrik disebut…", answer: "Amperemeter", choices: ["Amperemeter", "Voltmeter", "Barometer", "Termometer"] },
  { level: "medium", tag: "Fisika", prompt: "Satuan internasional (SI) untuk gaya adalah…", answer: "Newton", choices: ["Newton", "Joule", "Watt", "Pascal"] },
  { level: "medium", tag: "Biologi", prompt: "Bagian sel yang berfungsi sebagai pusat kendali adalah…", answer: "Nukleus", choices: ["Nukleus", "Ribosom", "Vakuola", "Membran"] },
  { level: "medium", tag: "IPA", prompt: "Gas terbanyak di atmosfer Bumi adalah…", answer: "Nitrogen", choices: ["Nitrogen", "Oksigen", "Karbon dioksida", "Argon"] },
  { level: "medium", tag: "Fisika", prompt: "Alat untuk mengukur tekanan udara adalah…", answer: "Barometer", choices: ["Barometer", "Higrometer", "Anemometer", "Kalorimeter"] },
  { level: "medium", tag: "Kimia", prompt: "Lambang unsur kimia untuk Emas adalah…", answer: "Au", choices: ["Au", "Ag", "Fe", "Cu"] },
  { level: "medium", tag: "Biologi", prompt: "Pembuluh darah yang membawa darah keluar dari jantung disebut…", answer: "Arteri (Nadi)", choices: ["Arteri (Nadi)", "Vena (Balik)", "Kapiler", "Limfa"] },
  { level: "medium", tag: "Matematika", prompt: "Jumlah ketiga sudut pada segitiga selalu…", answer: "180°", choices: ["180°", "90°", "270°", "360°"] },
  { level: "medium", tag: "Geografi", prompt: "Garis khayal yang membagi Bumi menjadi belahan utara dan selatan adalah…", answer: "Khatulistiwa", choices: ["Khatulistiwa", "Bujur Barat", "Meridian Utama", "Balik Utara"] },
  { level: "medium", tag: "Biologi", prompt: "Vitamin yang larut dalam lemak antara lain…", answer: "Vitamin A, D, E, K", choices: ["Vitamin A, D, E, K", "Vitamin B dan C", "Vitamin C dan B12", "Vitamin B1 dan B6"] },

  // Sulit (10)
  { level: "hard", tag: "Fisika", prompt: "Hukum Newton II dirumuskan dengan persamaan…", answer: "F = m × a", choices: ["F = m × a", "W = F × s", "P = F / A", "V = I × R"] },
  { level: "hard", tag: "Kimia", prompt: "Nilai pH untuk larutan yang bersifat netral pada suhu 25°C adalah…", answer: "7", choices: ["7", "1", "5", "14"] },
  { level: "hard", tag: "Biologi", prompt: "Organel sel tempat berlangsungnya respirasi seluler (penghasil ATP) adalah…", answer: "Mitokondria", choices: ["Mitokondria", "Lisosom", "Badan Golgi", "Retikulum"] },
  { level: "hard", tag: "Fisika", prompt: "Kecepatan cahaya di ruang hampa mendekati…", answer: "3 × 10⁸ m/s", choices: ["3 × 10⁸ m/s", "3 × 10⁵ m/s", "340 m/s", "9,8 m/s²"] },
  { level: "hard", tag: "Kimia", prompt: "Ikatan kimia yang terjadi karena pemakaian bersama pasangan elektron disebut…", answer: "Ikatan Kovalen", choices: ["Ikatan Kovalen", "Ikatan Ion", "Ikatan Logam", "Ikatan Hidrogen"] },
  { level: "hard", tag: "Matematika", prompt: "Nilai dari 2⁵ + 3² adalah…", answer: "41", choices: ["41", "38", "35", "43"] },
  { level: "hard", tag: "Biologi", prompt: "Enzim di mulut yang mengubah amilum menjadi maltosa adalah…", answer: "Ptialin (Amilase)", choices: ["Ptialin (Amilase)", "Pepsin", "Lipase", "Tripsin"] },
  { level: "hard", tag: "Fisika", prompt: "Besar percepatan gravitasi Bumi standar adalah sekitar…", answer: "9,8 m/s²", choices: ["9,8 m/s²", "6,67 m/s²", "12,5 m/s²", "3,7 m/s²"] },
  { level: "hard", tag: "Kimia", prompt: "Partikel penyusun inti atom terdiri dari…", answer: "Proton dan Neutron", choices: ["Proton dan Neutron", "Proton dan Elektron", "Elektron dan Neutron", "Foton dan Elektron"] },
  { level: "hard", tag: "Umum", prompt: "Organisasi PBB yang bergerak di bidang pendidikan dan kebudayaan adalah…", answer: "UNESCO", choices: ["UNESCO", "UNICEF", "WHO", "UNDP"] },
];

const GAMES = [
  { id: "math", label: "Hitung Cepat", icon: Calculator },
  { id: "word", label: "Susun Kata", icon: Grid2x2 },
  { id: "vocab", label: "Kosakata EN", icon: Languages },
  { id: "science", label: "Kuis IPA", icon: Atom },
];

export default function LoginMiniGames() {
  const [activeGame, setActiveGame] = useState("math");

  return (
    <div className="space-y-3">
      {/* Selector Jenis Game */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl bg-white/[0.06] border border-white/15 p-1.5 backdrop-blur-md">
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
      ) : activeGame === "word" ? (
        <WordConnectGame />
      ) : (
        <div className="rounded-3xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-6 sm:p-7 shadow-2xl">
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
