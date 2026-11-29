import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SmartImage } from "@/components/media/SmartImage";

const TOKEN = "eyJyIjoibWVkaWE6Ly9pbWFnZS9tZWRpYS9icmlkZS9hYmMiLCJlIjoxNzkwNzE1NjAwfQ.2c62ffd7615fd21a4215ebacf9256bbc";
const URL_MD = `http://localhost:8001/api/v1/media/v/${TOKEN}/md`;

describe("SmartImage", () => {
  it("renders the md rendition with an sm/md/lg srcSet", () => {
    render(<SmartImage src={URL_MD} alt="Priya" />);
    const img = screen.getByAltText("Priya") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(URL_MD);
    expect(img.getAttribute("srcset")).toContain("/lg 2560w");
  });

  it("shows a placeholder when there is no photo", () => {
    render(<SmartImage src={null} alt="Nobody" />);
    expect(screen.getByText("No photo")).toBeInTheDocument();
  });

  it("falls back and asks the parent to refresh an expired link - once", () => {
    const onExpired = vi.fn();
    const { rerender } = render(<SmartImage src={URL_MD} alt="Expired" onExpired={onExpired} />);
    fireEvent.error(screen.getByAltText("Expired"));
    expect(screen.getByText("Photo unavailable")).toBeInTheDocument();
    expect(onExpired).toHaveBeenCalledTimes(1);

    // A refreshed (different) URL renders again; a second failure doesn't re-trigger.
    const fresh = URL_MD.replace("2c62", "9d71");
    rerender(<SmartImage src={fresh} alt="Expired" onExpired={onExpired} />);
    fireEvent.error(screen.getByAltText("Expired"));
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it("opens the HD lightbox on click", () => {
    render(<SmartImage src={URL_MD} alt="Zoom me" />);
    fireEvent.click(screen.getByRole("button", { name: /view zoom me in full size/i }));
    const dialog = screen.getByRole("dialog", { name: "Zoom me" });
    const hd = Array.from(dialog.querySelectorAll("img")).find((el) => el.getAttribute("alt") === "Zoom me");
    expect(hd?.getAttribute("src")).toBe(URL_MD.replace(/\/md$/, "/lg"));
    fireEvent.keyDown(window, { key: "Escape" });
  });

  it("can be non-zoomable", () => {
    render(<SmartImage src={URL_MD} alt="Static" zoomable={false} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
