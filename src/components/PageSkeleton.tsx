export default function PageSkeleton() {
  return (
    <div className="p-4 md:p-8 space-y-4 animate-pulse">
      <div className="h-8 w-48 bg-slate-100 rounded-xl" />
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-white rounded-[2rem] h-32 border border-slate-100" />
      ))}
    </div>
  );
}
