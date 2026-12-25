export default function Loading() {
  return (
    <div className="wrap py-9" role="status">
      <span className="sr-only">Loading page…</span>
      <div className="h-8 w-48 bg-surface-muted rounded-md mb-6" />
      <div className="panel h-72 animate-pulse" />
    </div>
  );
}
