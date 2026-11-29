import { MessageCirclePlus } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { ProfileBrowseSearchResult } from "@/lib/api/profiles";

export function NewChatSearchResults({
  results,
  loading,
  onSelect,
}: {
  results: ProfileBrowseSearchResult[];
  loading: boolean;
  onSelect: (result: ProfileBrowseSearchResult) => void;
}) {
  if (loading) {
    return <p className="px-4 py-3 text-xs text-zinc-400">Searching…</p>;
  }
  if (results.length === 0) {
    return <p className="px-4 py-3 text-xs text-zinc-400">No members found with that name.</p>;
  }

  return (
    <Card className="divide-y divide-wed-rose/15 border-wed-rose/30 p-0">
      {results.map((result) => (
        <button
          key={result.id}
          onClick={() => onSelect(result)}
          disabled={!result.user_id}
          className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-wed-blush/60 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-wed-blush to-wed-petal text-sm font-semibold text-wed-flamingo">
            {result.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-wed-brown">{result.name}</p>
            <p className="truncate text-xs capitalize text-zinc-500">{result.profile_type}</p>
          </div>
          <MessageCirclePlus className="h-4 w-4 shrink-0 text-wed-flamingo" />
        </button>
      ))}
    </Card>
  );
}
