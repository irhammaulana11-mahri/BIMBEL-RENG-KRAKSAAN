import 'dart:async';

import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../utils/answer_saver.dart';
import '../../utils/exam.dart';
import '../../widgets/common.dart';

/// Mulai / lanjutkan ujian lalu buka lembar ujian.
Future<void> startExam(BuildContext context, {required String examId, String? sessionActivityId}) async {
  try {
    final res = await api.post('/student/exams/$examId/start', {'session_activity_id': sessionActivityId});
    if (!context.mounted) return;
    await Navigator.push(context, MaterialPageRoute(builder: (_) => ExamAttemptScreen(res['data']['result_id'])));
  } catch (e) {
    if (context.mounted) showSnack(context, '$e', error: true);
  }
}

/*
|--------------------------------------------------------------------------
| DAFTAR UJIAN
|--------------------------------------------------------------------------
*/

class StudentExamsTab extends StatefulWidget {
  const StudentExamsTab({super.key});

  @override
  State<StudentExamsTab> createState() => _StudentExamsTabState();
}

class _StudentExamsTabState extends State<StudentExamsTab> {
  final _key = GlobalKey<AsyncViewState>();
  String? _selectedMonth;

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      key: _key,
      load: () async => (await api.get('/student/exams'))['data'],
      builder: (context, data, reload) {
        final available = data['available'] as List? ?? [];
        final upcoming = data['upcoming'] as List? ?? [];
        final history = data['history'] as List? ?? [];
        final counts = <String, int>{};
        for (final r in history) {
          final k = monthKeyFrom(r['submitted_at']);
          if (k != null) counts[k] = (counts[k] ?? 0) + 1;
        }
        final months = counts.keys.toList()..sort((a, b) => b.compareTo(a));
        final filteredHistory = _selectedMonth == null
            ? history
            : history.where((r) => monthKeyFrom(r['submitted_at']) == _selectedMonth).toList();
        return ListView(padding: const EdgeInsets.all(12), children: [
          const SectionTitle('Bisa dikerjakan sekarang'),
          if (available.isEmpty) const EmptyState('Tidak ada ujian yang sedang dibuka.', icon: Icons.assignment_outlined),
          for (final e in available)
            Card(
              child: ListTile(
                title: Text(text(e['title'])),
                subtitle: Text([
                  text(e['subject_name']),
                  '${e['total_questions']} soal • ${e['duration']} menit',
                  if (e['class_name'] != null) e['class_name'],
                  if (e['closes_at'] != null) 'Ditutup ${waktuUjian(e['closes_at'])}',
                ].join('\n')),
                isThreeLine: true,
                trailing: FilledButton(
                  onPressed: () async {
                    await startExam(context, examId: e['exam_id'], sessionActivityId: e['session_activity_id']);
                    reload();
                  },
                  child: Text(e['result_id'] != null ? 'Lanjut' : 'Mulai'),
                ),
              ),
            ),
          if (upcoming.isNotEmpty) ...[
            const SectionTitle('Akan datang'),
            for (final e in upcoming)
              Card(
                child: ListTile(
                  leading: const Icon(Icons.schedule),
                  title: Text(text(e['title'])),
                  subtitle: Text('${text(e['subject_name'])}\nDibuka ${waktuUjian(e['opens_at'])}'),
                  isThreeLine: true,
                ),
              ),
          ],
          SectionTitle(
            'Riwayat',
            trailing: months.isEmpty
                ? null
                : MonthFilterButton(
                    selected: _selectedMonth,
                    totalCount: history.length,
                    unitLabel: 'ujian',
                    accent: const Color(0xFF6D28D9),
                    options: [
                      for (final m in months) MonthOption(m, formatMonthKey(m), counts[m] ?? 0),
                    ],
                    onSelected: (v) => setState(() => _selectedMonth = v),
                  ),
          ),
          if (filteredHistory.isEmpty) const EmptyState('Belum ada ujian yang dikumpulkan.'),
          for (final r in filteredHistory)
            Card(
              child: ListTile(
                title: Text(text(r['exam_title']), style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${text(r['subject_name'])} • ${r['submitted_at'] != null ? tanggal(r['submitted_at']) : '-'}'),
                trailing: r['score'] != null
                    ? ScoreBadge(score: r['score'], total: r['total_score'])
                    : StatusChip(r['status']),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => StudentExamResultScreen(r['id']))),
              ),
            ),
        ]);
      },
    );
  }
}

/*
|--------------------------------------------------------------------------
| MENGERJAKAN UJIAN
|--------------------------------------------------------------------------
*/

class ExamAttemptScreen extends StatefulWidget {
  final String resultId;
  const ExamAttemptScreen(this.resultId, {super.key});

  @override
  State<ExamAttemptScreen> createState() => _ExamAttemptScreenState();
}

class _ExamAttemptScreenState extends State<ExamAttemptScreen> {
  static const _typingDelay = Duration(milliseconds: 800);
  static const _retryDelay = Duration(seconds: 5);
  // Server masih menerima jawaban 30 detik setelah waktu habis; sisakan jeda untuk pengiriman
  static const _lateSaveSeconds = 25;

  Map? _data;
  String? _error;
  final _answers = <String, String?>{};
  late final AnswerSaver _saver = AnswerSaver(
    save: (id, value) => api.put('$_base/answers', {'question_id': id, 'answer': value}),
    isClosed: examClosed,
    onClosed: (e) => _showResult('$e'),
    onError: (e) {
      if (mounted) showSnack(context, 'Gagal menyimpan jawaban: $e Akan dicoba lagi otomatis.', error: true);
    },
    onChange: () {
      if (mounted) setState(() {});
    },
    retry: _retryDelay,
  );
  Timer? _ticker;
  DateTime _deadline = DateTime.now();
  DateTime _nextAutoTry = DateTime.fromMillisecondsSinceEpoch(0);
  int _remaining = 0;
  bool _submitting = false;
  bool _finished = false;

  String get _base => '/student/exam-results/${widget.resultId}';
  bool get _locked => _submitting || _remaining <= 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _saver.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final data = (await api.get(_base))['data'] as Map;
      if (!mounted) return;
      if (data['mode_view'] != 'ATTEMPT') {
        // Sudah dikumpulkan / waktu habis: tampilkan hasil
        _showResult();
        return;
      }
      final saved = data['answers'];
      if (saved is Map) saved.forEach((k, v) => _answers['$k'] = v?.toString());
      _deadline = DateTime.now().add(Duration(seconds: data['remaining_seconds'] ?? 0));
      setState(() {
        _data = data;
        _remaining = secondsLeft(_deadline, DateTime.now());
      });
      _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted) return;
        final now = DateTime.now();
        setState(() => _remaining = secondsLeft(_deadline, now));
        if (_remaining <= 0 && !now.isBefore(_nextAutoTry)) _submit(auto: true);
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  // Dialog yang masih terbuka ditutup dulu agar yang diganti halaman ujiannya
  void _showResult([String? message]) {
    if (_finished || !mounted) return;
    _finished = true;
    _ticker?.cancel();
    if (message != null) showSnack(context, message);
    final route = ModalRoute.of(context);
    Navigator.of(context)
      ..popUntil((r) => r == route)
      ..pushReplacement(MaterialPageRoute(builder: (_) => StudentExamResultScreen(widget.resultId)));
  }

  void _setAnswer(String questionId, String? value, {bool debounce = false}) {
    if (_locked) return;
    setState(() => _answers[questionId] = value);
    _saver.set(questionId, value, delay: debounce ? _typingDelay : null);
  }

  Future<void> _submit({bool auto = false}) async {
    if (_submitting || _finished) return;
    if (!auto) {
      final questions = _data!['questions'] as List;
      final empty = questions.where((q) => (_answers[q['id']] ?? '').isEmpty).length;
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Kumpulkan ujian?'),
          content: Text(empty > 0
              ? 'Masih ada $empty soal yang belum dijawab. Jawaban tidak bisa diubah setelah dikumpulkan.'
              : 'Jawaban tidak bisa diubah setelah dikumpulkan.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Kumpulkan')),
          ],
        ),
      );
      if (ok != true || _submitting || _finished || !mounted) return;
    }
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _submitting = true);
    try {
      final unsaved = await _saver.flush();
      final secondsLate = DateTime.now().difference(_deadline).inSeconds;
      if (unsaved.isNotEmpty && (!auto || secondsLate < _lateSaveSeconds)) {
        throw ApiException('${unsaved.length} jawaban belum tersimpan. Periksa koneksi internet, lalu coba lagi.');
      }
      final res = await api.post('$_base/submit');
      _showResult(text(res['message'], 'Ujian dikumpulkan.'));
    } catch (e) {
      if (!mounted) return;
      if (examClosed(e)) {
        _showResult('$e');
        return;
      }
      // Gagal (mis. koneksi): boleh dicoba lagi; saat waktu habis dicoba lagi otomatis
      _nextAutoTry = DateTime.now().add(_retryDelay);
      setState(() => _submitting = false);
      showSnack(context, auto ? 'Waktu habis. Mencoba mengirim jawaban lagi, periksa koneksi internet.' : '$e',
          error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_data == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Ujian')),
        body: Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator()),
      );
    }
    final questions = _data!['questions'] as List;
    final answered = questions.where((q) => (_answers[q['id']] ?? '').isNotEmpty).length;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final leave = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Tinggalkan ujian?'),
            content: Text(_saver.hasUnsaved
                ? 'Ada jawaban yang belum tersimpan dan bisa hilang bila Anda keluar sekarang. Periksa koneksi internet.'
                : 'Jawaban sudah tersimpan otomatis. Waktu tetap berjalan, dan ujian bisa dilanjutkan nanti.'),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Tetap di sini')),
              TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Keluar')),
            ],
          ),
        );
        if (leave == true && context.mounted) Navigator.pop(context);
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(text(_data!['exam_title']), overflow: TextOverflow.ellipsis),
          actions: [
            Padding(
              padding: const EdgeInsets.only(right: 16),
              child: Center(
                child: Text(clockText(_remaining),
                    style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: _remaining < 300 ? Colors.red : null,
                        fontFeatures: const [FontFeature.tabularFigures()])),
              ),
            ),
          ],
        ),
        body: ListView.builder(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 96),
          itemCount: questions.length,
          itemBuilder: (context, i) => _QuestionCard(
            number: i + 1,
            question: questions[i],
            answer: _answers[questions[i]['id']],
            saving: _saver.saving(questions[i]['id']),
            failed: _saver.failed(questions[i]['id']),
            locked: _locked,
            onChanged: (v, {debounce = false}) => _setAnswer(questions[i]['id'], v, debounce: debounce),
          ),
        ),
        bottomNavigationBar: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              Expanded(child: Text('Terjawab $answered/${questions.length}')),
              FilledButton.icon(
                onPressed: _submitting ? null : () => _submit(),
                icon: const Icon(Icons.send),
                label: const Text('Kumpulkan'),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _QuestionCard extends StatefulWidget {
  final int number;
  final Map question;
  final String? answer;
  final bool saving;
  final bool failed;
  final bool locked;
  final void Function(String? value, {bool debounce}) onChanged;
  const _QuestionCard(
      {required this.number,
      required this.question,
      required this.answer,
      required this.saving,
      required this.failed,
      required this.locked,
      required this.onChanged});

  @override
  State<_QuestionCard> createState() => _QuestionCardState();
}

class _QuestionCardState extends State<_QuestionCard> {
  late final _controller = TextEditingController(text: widget.answer ?? '');

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = widget.question;
    final type = q['question_type'];
    final options = q['options'] as List? ?? [];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Text('Soal ${widget.number}', style: const TextStyle(fontWeight: FontWeight.bold)),
            const Spacer(),
            if (widget.saving)
              const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
            else if (widget.failed)
              const Icon(Icons.cloud_off, size: 16, color: Colors.red, semanticLabel: 'Gagal disimpan'),
            const SizedBox(width: 8),
            Text('${q['score']} poin', style: const TextStyle(color: Colors.grey, fontSize: 12)),
          ]),
          const SizedBox(height: 8),
          Text(text(q['question'])),
          const SizedBox(height: 8),
          if (type == 'MULTIPLE_CHOICE' || type == 'TRUE_FALSE')
            IgnorePointer(ignoring: widget.locked, child: RadioGroup<String>(
              groupValue: widget.answer,
              onChanged: (v) => widget.onChanged(v),
              child: Column(children: [
                for (final o in options)
                  RadioListTile<String>(
                    value: '${o['key']}',
                    contentPadding: EdgeInsets.zero,
                    title: Text(type == 'MULTIPLE_CHOICE' ? '${o['label'] ?? o['key']}. ${o['text']}' : '${o['text']}'),
                  ),
              ]),
            ))
          else
            TextField(
              controller: _controller,
              readOnly: widget.locked,
              minLines: type == 'ESSAY' ? 4 : 1,
              maxLines: type == 'ESSAY' ? 10 : 1,
              decoration: InputDecoration(hintText: type == 'ESSAY' ? 'Tulis jawaban essay...' : 'Jawaban singkat'),
              onChanged: (v) => widget.onChanged(v, debounce: true),
            ),
        ]),
      ),
    );
  }
}

/*
|--------------------------------------------------------------------------
| HASIL UJIAN
|--------------------------------------------------------------------------
*/

class StudentExamResultScreen extends StatelessWidget {
  final String resultId;
  const StudentExamResultScreen(this.resultId, {super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Hasil Ujian')),
      body: AsyncView<Map>(
        load: () async => (await api.get('/student/exam-results/$resultId'))['data'],
        builder: (context, r, _) => ExamResultView(r),
      ),
    );
  }
}

/// Ringkasan + pembahasan hasil ujian (dipakai juga oleh tentor).
class ExamResultView extends StatelessWidget {
  final Map result;
  final Widget Function(Map answer)? answerFooter;
  final List<Widget> header;
  const ExamResultView(this.result, {super.key, this.answerFooter, this.header = const []});

  @override
  Widget build(BuildContext context) {
    final r = result;
    final answers = r['answers'] as List? ?? [];
    final showReview = r['show_review'] == true;
    return ListView(padding: const EdgeInsets.all(12), children: [
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: [
            Text(text(r['exam_title']), style: Theme.of(context).textTheme.titleLarge, textAlign: TextAlign.center),
            Text(text(r['subject_name'])),
            const SizedBox(height: 12),
            if (r['score'] != null)
              Text('${r['score']} / ${r['total_score']}',
                  style: Theme.of(context).textTheme.displaySmall?.copyWith(fontWeight: FontWeight.bold))
            else
              const StatusChip('SUBMITTED'),
            if (r['total_correct'] != null)
              Text('Benar ${r['total_correct']} • Salah ${r['total_wrong']} • Kosong ${r['total_unanswered']}'),
            if (r['student_name'] != null) Text(text(r['student_name'])),
            Text('Dikumpulkan ${waktuUjian(r['submitted_at'])}', style: const TextStyle(color: Colors.grey)),
            if (r['feedback'] != null && '${r['feedback']}'.isNotEmpty) ...[
              const Divider(),
              Text('Catatan tentor: ${r['feedback']}'),
            ],
          ]),
        ),
      ),
      ...header,
      if (!showReview)
        EmptyState(reviewNotice(r), icon: Icons.hourglass_empty)
      else ...[
        const SectionTitle('Pembahasan'),
        for (final a in answers)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Text('Soal ${a['order_no']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                  const Spacer(),
                  if (a['is_correct'] == true) const Icon(Icons.check_circle, color: Colors.green, size: 20),
                  if (a['is_correct'] == false) const Icon(Icons.cancel, color: Colors.red, size: 20),
                  const SizedBox(width: 6),
                  Text('${a['score'] ?? 0}/${a['max_score']}'),
                ]),
                const SizedBox(height: 6),
                Text(text(a['question'])),
                const SizedBox(height: 8),
                InfoRow('Jawaban', _optionText(a, a['answer'])),
                if (a['correct_answer'] != null) InfoRow('Kunci', _optionText(a, a['correct_answer'])),
                if (a['essay_answer'] != null) InfoRow('Contoh jawaban', text(a['essay_answer'])),
                if (a['teacher_feedback'] != null) InfoRow('Catatan', text(a['teacher_feedback'])),
                if (answerFooter != null) answerFooter!(a),
              ]),
            ),
          ),
      ],
    ]);
  }

  static String _optionText(Map a, dynamic key) {
    if (key == null || '$key'.isEmpty) return '(kosong)';
    for (final o in a['options'] as List? ?? []) {
      if ('${o['key']}' == '$key') return a['question_type'] == 'MULTIPLE_CHOICE' ? '${o['label'] ?? key}. ${o['text']}' : '${o['text']}';
    }
    return '$key';
  }
}
