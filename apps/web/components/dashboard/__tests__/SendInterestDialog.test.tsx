import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { SendInterestDialog, resetDefaultMessageCache } from "@/components/dashboard/SendInterestDialog";

const DEFAULT = "Hi, I came across your profile and felt we could be a good match.";

const api = vi.hoisted(() => ({
  getDefaultInterestMessage: vi.fn(),
  sendInterest: vi.fn(),
}));
vi.mock("@/lib/api/profiles", () => api);

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const recipient = { id: "profile-groom-1", name: "Groom" };

function renderDialog(overrides: Partial<Parameters<typeof SendInterestDialog>[0]> = {}) {
  const props = { recipient, open: true, onOpenChange: vi.fn(), onSent: vi.fn(), ...overrides };
  render(<SendInterestDialog {...props} />);
  return props;
}

const textarea = () => screen.getByLabelText("Your message") as HTMLTextAreaElement;
const sendButton = () => screen.getByRole("button", { name: /send interest/i });

describe("SendInterestDialog", () => {
  beforeEach(() => {
    resetDefaultMessageCache();
    api.getDefaultInterestMessage.mockReset().mockResolvedValue({ message: DEFAULT, max_length: 500 });
    api.sendInterest.mockReset();
    toast.success.mockReset();
  });

  it("shows the recipient and pre-fills the server's default message", async () => {
    renderDialog();
    expect(screen.getByText("Groom")).toBeInTheDocument();
    await waitFor(() => expect(textarea().value).toBe(DEFAULT));
    expect(api.getDefaultInterestMessage).toHaveBeenCalledTimes(1);
  });

  it("counts characters against the server's max length", async () => {
    renderDialog();
    await waitFor(() => expect(textarea().value).toBe(DEFAULT));
    const counter = screen.getByTestId("interest-message-counter");
    expect(counter).toHaveTextContent(`${DEFAULT.length}/500`);
    fireEvent.change(textarea(), { target: { value: "Hello" } });
    expect(counter).toHaveTextContent("5/500");
    expect(textarea()).toHaveAttribute("maxLength", "500");
  });

  it("submits the edited, trimmed message for the right profile", async () => {
    api.sendInterest.mockResolvedValue({ id: "interest-1", receiver_profile_id: recipient.id, status: "pending" });
    const props = renderDialog();
    await waitFor(() => expect(textarea().value).toBe(DEFAULT));
    fireEvent.change(textarea(), { target: { value: "  Would love to connect!  " } });
    fireEvent.click(sendButton());

    await waitFor(() => expect(api.sendInterest).toHaveBeenCalledWith("profile-groom-1", "Would love to connect!"));
    await waitFor(() => expect(props.onSent).toHaveBeenCalledWith(expect.objectContaining({ id: "interest-1" })));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    expect(toast.success).toHaveBeenCalled();
  });

  it("an emptied message is sent as null (server stores its default)", async () => {
    api.sendInterest.mockResolvedValue({ id: "interest-2", receiver_profile_id: recipient.id, status: "pending" });
    renderDialog();
    await waitFor(() => expect(textarea().value).toBe(DEFAULT));
    fireEvent.change(textarea(), { target: { value: "   " } });
    fireEvent.click(sendButton());
    await waitFor(() => expect(api.sendInterest).toHaveBeenCalledWith("profile-groom-1", null));
  });

  it("disables Send while sending and shows the server's error", async () => {
    let reject!: (e: unknown) => void;
    api.sendInterest.mockReturnValue(new Promise((_, r) => (reject = r)));
    const props = renderDialog();
    await waitFor(() => expect(textarea().value).toBe(DEFAULT));
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByRole("button", { name: /sending/i })).toBeDisabled());

    reject(new Error("An interest between you is already pending"));
    expect(await screen.findByRole("alert")).toHaveTextContent("An interest between you is already pending");
    expect(props.onSent).not.toHaveBeenCalled();
    expect(sendButton()).not.toBeDisabled();
  });
});
