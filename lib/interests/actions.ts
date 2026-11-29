import type { InterestStatus } from "@/lib/api/discovery";

// What a match card's interest button should be, given the viewer's
// interest with that member (MatchItem.interest_status / _direction).
export type InterestAction =
  | { kind: "send"; label: "Send Interest"; disabled: false }
  | { kind: "sent"; label: "Interest Sent"; disabled: true }
  | { kind: "respond"; label: "Respond"; disabled: false }
  | { kind: "connected"; label: "Connected"; disabled: false };

export function interestActionFor(
  status: InterestStatus | null | undefined,
  direction: "sent" | "received" | null | undefined,
): InterestAction {
  if (status === "accepted") return { kind: "connected", label: "Connected", disabled: false };
  if (status === "pending") {
    return direction === "received"
      ? { kind: "respond", label: "Respond", disabled: false }
      : { kind: "sent", label: "Interest Sent", disabled: true };
  }
  // none / declined / withdrawn - a closed interest can be sent again.
  return { kind: "send", label: "Send Interest", disabled: false };
}
