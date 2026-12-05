<?php

/*
| Template rekomendasi tumbuh kembang per kelompok usia, dipakai tombol "Isi dari template" pada
| rapor semester. Sumber: docs/PANDUAN-TUMBUH-KEMBANG.md bagian 3 (DRAF, perlu diperiksa psikolog
| anak atau guru BK). Admin tetap meninjau sebelum menyimpan dan menerbitkan.
*/

return [
    'TK' => [
        'learning_recommendations' => ['Gunakan permainan, gambar, dan benda nyata dalam kegiatan singkat.'],
        'parent_tips' => [
            'Bacakan cerita, lalu tanyakan isinya.',
            'Ajak menghitung benda di sekitar rumah.',
            'Menggambar, menempel, dan menggunting untuk melatih tangan.',
            'Berlatih sebentar saja dan berhenti sebelum Ananda jenuh.',
        ],
        'developmental_note' => 'Pada usia ini anak umumnya belajar lewat bermain, benda nyata, gambar, lagu, dan cerita, dengan fokus yang masih singkat dan rasa ingin tahu yang tinggi.',
    ],
    'SD_AWAL' => [
        'learning_recommendations' => ['Beri contoh konkret sebelum rumus.', 'Pecah tugas menjadi langkah-langkah kecil.'],
        'parent_tips' => [
            'Membaca bersama setiap hari.',
            'Pakai benda nyata saat berlatih berhitung.',
            'Buat jadwal belajar yang tetap dengan jeda istirahat.',
            'Minta Ananda menceritakan apa yang dipelajari.',
        ],
        'developmental_note' => 'Pada usia ini anak umumnya mulai berpikir logis tentang hal yang bisa dilihat dan dipegang, senang dipuji orang dewasa, dan sedang membangun dasar membaca, menulis, serta berhitung.',
    ],
    'SD_AKHIR' => [
        'learning_recommendations' => ['Beri keberhasilan kecil yang nyata sebelum soal yang sulit.'],
        'parent_tips' => [
            'Susun jadwal belajar bersama Ananda.',
            'Berlatih soal cerita dan minta Ananda menjelaskan langkahnya.',
            'Bahas kesalahan sebagai bahan belajar.',
            'Beri tanggung jawab menyiapkan perlengkapan sendiri.',
        ],
        'developmental_note' => 'Pada usia ini anak umumnya ingin merasa mampu dan berhasil, mulai membandingkan diri dengan teman, dan sudah bisa diajak merencanakan belajar.',
    ],
    'SMP' => [
        'learning_recommendations' => ['Jelaskan kegunaan materi yang dipelajari.', 'Beri ruang bertanya tanpa dipermalukan.'],
        'parent_tips' => [
            'Berdiskusi, bukan menginterogasi.',
            'Libatkan Ananda menentukan waktu dan cara belajar.',
            'Sepakati bersama kapan gawai disimpan.',
            'Jaga waktu tidur yang cukup.',
        ],
        'developmental_note' => 'Pada usia ini remaja umumnya mulai mampu berpikir abstrak, sangat memperhatikan pendapat teman, dan mencari kemandirian; suasana hati serta motivasinya bisa naik turun.',
    ],
    'SMA' => [
        'learning_recommendations' => ['Latih strategi mengerjakan soal.', 'Ajak mengevaluasi sendiri hasil latihannya.'],
        'parent_tips' => [
            'Bantu menetapkan tujuan yang jelas dan bertahap.',
            'Dengarkan lebih dulu sebelum memberi saran.',
            'Bagi persiapan ujian sejak jauh hari.',
            'Perhatikan waktu istirahat.',
        ],
        'developmental_note' => 'Pada usia ini remaja umumnya mulai memikirkan jati diri dan rencana setelah sekolah, sanggup mengatur diri dengan dukungan, dan bisa merasa tertekan menjelang ujian serta pemilihan jurusan.',
    ],
];
