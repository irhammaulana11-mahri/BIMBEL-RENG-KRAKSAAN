<?php
// DB-001: ukur pencarian per kolom FK tanpa indeks pada tabel sementara berisi data dummy. Hanya di bimbel_test.
// Jalankan dari bimbel-api: DB_DATABASE=bimbel_test php artisan tinker --execute="$(sed 1d ../audit/backend/reports/06-fk-index-bench.php)"
if (DB::connection()->getDatabaseName() !== 'bimbel_test') { echo 'BUKAN DB UJI'; return; }
// Perkiraan sengaja longgar untuk +-5 tahun operasi bimbel kecil
$rows = ['academic.attendances'=>200000,'academic.attendance_corrections'=>5000,'academic.class_students'=>3000,'academic.class_subjects'=>600,'academic.classes'=>300,
 'academic.location_change_requests'=>2000,'academic.progress_report_notes'=>40000,'academic.progress_reports'=>20000,'academic.reschedule_requests'=>3000,'academic.schedule_students'=>5000,
 'exam.exams'=>3000,'finance.credit_applications'=>2000,'finance.credit_notes'=>2000,'finance.fee_rules'=>300,'finance.invoice_items'=>60000,'finance.invoices'=>30000,'finance.payment_reversals'=>1000,
 'finance.payments'=>35000,'finance.payroll_adjustments'=>1000,'finance.payroll_details'=>40000,'finance.payroll_exceptions'=>3000,'finance.payroll_transfers'=>3000,'finance.refunds'=>1000,
 'logs.activity_logs'=>500000,'master.parent_students'=>1500,'master.student_registration_requests'=>2000,'master.tentor_subjects'=>300,'master.users'=>2500,
 'website.activity_images'=>2000,'website.article_category_relations'=>1500,'website.articles'=>1000,'website.leads'=>5000];
// jumlah nilai berbeda = perkiraan baris tabel induk
$parents = ['schedule_sessions'=>30000,'students'=>1000,'schedules'=>400,'subjects'=>40,'tentors'=>50,'education_levels'=>12,'users'=>2500,'classes'=>300,'credit_notes'=>2000,'invoices'=>30000,
 'packages'=>20,'fee_rules'=>300,'payments'=>35000,'payroll_adjustments'=>1000,'payrolls'=>3000,'parents'=>800,'roles'=>5,'tentor_attendances'=>40000,'activities'=>200,'articles'=>1000,'article_categories'=>20];
$fks = DB::select("select n.nspname||'.'||t.relname tbl, a.attname col, ft.relname ref from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace join pg_class ft on ft.oid=c.confrelid join pg_attribute a on a.attrelid=t.oid and a.attnum=c.conkey[1] where c.contype='f' and not exists (select 1 from pg_index i where i.indrelid=c.conrelid and i.indkey[0]=c.conkey[1] and i.indpred is null) order by 1,2");
$ms = function ($t, $col, $v) {
  $r = [];
  for ($i=0;$i<5;$i++) { $p = json_decode(DB::selectOne("explain (analyze, format json) select * from $t where $col = $v")->{'QUERY PLAN'}, true)[0]; $r[] = $p['Execution Time']; }
  sort($r); return [$r[2], $p['Plan']['Node Type']];
};
foreach (collect($fks)->groupBy('tbl') as $tbl => $cols) {
  $n = $rows[$tbl] ?? null; if (!$n) { echo "TANPA PERKIRAAN $tbl\n"; continue; }
  $tmp = 'b_'.str_replace('.','_',$tbl);
  DB::statement("create temp table $tmp (like $tbl including indexes)");
  [$s,$name] = explode('.', $tbl);
  $refs = []; foreach (DB::select("select a.attname col, ft.relname ref from pg_constraint c join pg_class ft on ft.oid=c.confrelid join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where c.contype='f' and c.conrelid=?::regclass", [$tbl]) as $r) $refs[$r->col] = $parents[$r->ref] ?? 100;
  $names=[]; $vals=[];
  foreach (DB::select("select a.attname col, format_type(a.atttypid,null) typ, a.atttypmod m, t.typtype tt, a.atttypid::regtype::text rt from pg_attribute a join pg_type t on t.oid=a.atttypid where a.attrelid=?::regclass and a.attnum>0 and not a.attisdropped", [$tbl]) as $c) {
    $card = $refs[$c->col] ?? null;
    $int = in_array($c->typ, ['integer','bigint','smallint']);
    if ($card) $e = $int ? "(g % $card)" : "md5('{$c->col}'||floor(random()*$card)::int)::uuid";
    elseif ($c->tt === 'e') $e = "(enum_range(null::{$c->rt}))[1]";
    elseif ($c->typ === 'uuid') $e = "gen_random_uuid()";
    elseif ($c->typ === 'smallint') $e = '(g % 12 + 1)';
    elseif ($int) $e = 'g';
    elseif (str_starts_with($c->typ,'character')) $e = "left(md5(g::text||random()::text), ".($c->m > 4 ? min($c->m-4, 24) : 24).")";
    elseif ($c->typ === 'text') $e = "repeat(md5(g::text),3)";
    elseif (str_starts_with($c->typ,'numeric') || str_starts_with($c->typ,'double') || $c->typ==='real') $e = '(g % 90)';
    elseif ($c->typ === 'boolean') $e = '(g % 2 = 0)';
    elseif ($c->typ === 'date') $e = 'current_date - (g % 1800)';
    elseif (str_starts_with($c->typ,'timestamp')) $e = "now() - (g || ' minutes')::interval";
    elseif (str_starts_with($c->typ,'time')) $e = "time '08:00'";
    elseif (str_starts_with($c->typ,'json')) $e = "'{}'";
    else $e = 'null';
    $names[] = '"'.$c->col.'"'; $vals[] = $e;
  }
  DB::statement("insert into $tmp (".implode(',',$names).") select ".implode(',',$vals)." from generate_series(1,$n) g on conflict do nothing");
  DB::statement("analyze $tmp");
  foreach ($cols as $f) {
    $row = DB::selectOne("select quote_literal({$f->col}) v, count(*) over() c from $tmp where {$f->col} is not null limit 1");
    $match = DB::selectOne("select count(*) c from $tmp where {$f->col} = {$row->v}")->c;
    [$a,$pa] = $ms($tmp, $f->col, $row->v);
    DB::statement("create index ix_{$tmp}_{$f->col} on $tmp ({$f->col})"); DB::statement("analyze $tmp");
    [$b,$pb] = $ms($tmp, $f->col, $row->v);
    DB::statement("drop index ix_{$tmp}_{$f->col}");
    printf("%-38s %-20s n=%-7d cocok=%-6d tanpa=%8.2fms %-17s dengan=%7.2fms %s\n", $tbl, $f->col, DB::selectOne("select count(*) c from $tmp")->c, $match, $a, $pa, $b, $pb);
  }
  DB::statement("drop table $tmp");
}
