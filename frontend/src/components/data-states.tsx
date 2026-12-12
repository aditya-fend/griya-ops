"use client";

export function SkeletonRows({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="animate-pulse rounded-card bg-white px-5 py-4 shadow-sm"
          style={{
            display: "grid",
            gap: "1rem",
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            alignItems: "center",
          }}
        >
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <div
              key={columnIndex}
              className="h-3.5 rounded bg-[#E2E8F0]"
              style={{ width: columnIndex === 0 ? "60%" : "85%" }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-card bg-white px-6 py-12 text-center shadow-sm">
      <p className="text-base font-semibold text-[#0F172A]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-card bg-red-50 px-6 py-8 text-center">
      <p role="alert" className="text-sm font-medium text-red-800">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
      >
        Coba lagi
      </button>
    </div>
  );
}
