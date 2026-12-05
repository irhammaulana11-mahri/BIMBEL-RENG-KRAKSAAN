/// Aturan tampilan rapor, sama dengan web (utils/report.js).
String percentText(dynamic value) => value == null ? '-' : '$value%';

bool hasRecommendation(dynamic recommendation) =>
    recommendation is Map && recommendation.values.any((v) => (v is String || v is List) && v.isNotEmpty);

String recommendationDisclaimer(bool fromAi) => fromAi
    ? 'Disusun dengan bantuan AI dan ditinjau pihak bimbel. Bukan diagnosis psikologis.'
    : 'Disusun oleh pihak bimbel. Bukan diagnosis psikologis.';
