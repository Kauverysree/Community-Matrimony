export function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-wed-blush px-3 py-2">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-wed-brown/50"
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  );
}
