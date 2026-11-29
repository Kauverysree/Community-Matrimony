export function DiagonalBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-white" aria-hidden="true">
      <div
        className="absolute right-0 top-0 h-[70%] w-[55%] bg-gradient-to-br from-rose-100 to-rose-200"
        style={{ clipPath: "polygon(100% 0, 100% 100%, 30% 0)" }}
      />

      <div
        className="absolute bottom-0 left-0 h-[55%] w-[45%] opacity-70"
        style={{
          clipPath: "polygon(0 100%, 0 30%, 70% 100%)",
          backgroundImage:
            "repeating-linear-gradient(45deg, #fecdd3 0px, #fecdd3 2px, transparent 2px, transparent 14px)",
        }}
      />
    </div>
  );
}
