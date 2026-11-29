export function AdminFooter() {
  return (
    <footer className="no-print mt-auto flex flex-col items-center justify-between gap-2 border-t border-admin-border px-6 py-4 text-xs text-zinc-400 sm:flex-row">
      <p>© {new Date().getFullYear()} Community Matrimony. All rights reserved.</p>
      <p>Admin Console v2.4.0 · Built with Next.js</p>
    </footer>
  );
}
