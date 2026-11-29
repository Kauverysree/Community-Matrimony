import { describe, expect, it } from "vitest";

import { interestActionFor } from "@/lib/interests/actions";

describe("interestActionFor", () => {
  it.each([
    [undefined, undefined, "send", "Send Interest", false],
    ["none", null, "send", "Send Interest", false],
    ["declined", "sent", "send", "Send Interest", false],
    ["declined", "received", "send", "Send Interest", false],
    ["withdrawn", "sent", "send", "Send Interest", false],
    ["pending", "sent", "sent", "Interest Sent", true],
    ["pending", "received", "respond", "Respond", false],
    ["accepted", "sent", "connected", "Connected", false],
    ["accepted", "received", "connected", "Connected", false],
  ] as const)("%s / %s -> %s", (status, direction, kind, label, disabled) => {
    expect(interestActionFor(status, direction)).toEqual({ kind, label, disabled });
  });
});
