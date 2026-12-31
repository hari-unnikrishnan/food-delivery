export function CardSkeleton() {
  return (
    <div className="bg-white rounded-3xl border border-neutral-100 overflow-hidden animate-pulse">
      <div className="h-44 bg-neutral-200" />
      <div className="p-4 space-y-2.5">
        <div className="h-4 bg-neutral-200 rounded w-3/4" />
        <div className="h-3 bg-neutral-100 rounded w-1/2" />
        <div className="flex justify-between pt-2">
          <div className="h-5 bg-neutral-200 rounded w-16" />
          <div className="h-7 bg-neutral-200 rounded-full w-16" />
        </div>
      </div>
    </div>
  );
}
