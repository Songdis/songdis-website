export default function AuthLoading() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#140C0C]">
      <div
        role="status"
        aria-label="Loading"
        className="h-9 w-9 rounded-full border-2 border-white/15 border-t-[#C30100] animate-spin"
      />
    </div>
  );
}
