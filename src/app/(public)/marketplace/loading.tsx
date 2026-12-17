export default function MarketplaceLoading() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded bg-[#E2E8F0]" />
      <div className="h-28 animate-pulse rounded-xl bg-[#E2E8F0]" />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-52 animate-pulse rounded-xl bg-[#E2E8F0]" />
        ))}
      </div>
    </div>
  );
}
