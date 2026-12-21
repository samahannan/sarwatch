import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchX } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("renders title, body and a link action", () => {
    render(
      <EmptyState
        icon={SearchX}
        title="Nothing here"
        body="Try something else."
        action={{ label: "Back to markets", href: "/markets" }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    expect(screen.getByText("Try something else.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to markets" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });

  it("renders a button action that fires its handler", async () => {
    const onClick = vi.fn();
    render(
      <EmptyState
        icon={SearchX}
        title="Oops"
        body="Broke."
        action={{ label: "Try again", onClick }}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
