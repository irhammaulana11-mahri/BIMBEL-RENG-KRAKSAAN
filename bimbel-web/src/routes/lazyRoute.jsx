import { lazy, Suspense } from "react";

const fallback = (
  <div className="min-h-[50vh] flex items-center justify-center p-8">
    <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-500">
      <span className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
      Memuat halaman...
    </div>
  </div>
);

export function lazyElement(importer) {
  const Component = lazy(importer);
  return (
    <Suspense fallback={fallback}>
      <Component />
    </Suspense>
  );
}
