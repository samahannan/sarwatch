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

  it("uses an h1 title by default and h2 on request", () => {
    const action = { label: "Go", href: "/" };
    const { rerender } = render(<EmptyState icon={SearchX} title="T" body="b" action={action} />);
    expect(screen.getByRole("heading", { level: 1, name: "T" })).toBeInTheDocument();
    rerender(<EmptyState icon={SearchX} title="T" body="b" action={action} titleAs="h2" />);
    expect(screen.getByRole("heading", { level: 2, name: "T" })).toBeInTheDocument();
  });

  it("uses a neutral pill by default and a blue one for the primary variant", () => {
    const action = { label: "Go", href: "/" };
    const { rerender } = render(<EmptyState icon={SearchX} title="T" body="b" action={action} />);
    expect(screen.getByRole("link", { name: "Go" })).toHaveClass("bg-fill", "text-ink");
    expect(screen.getByRole("link", { name: "Go" })).not.toHaveClass("bg-blue");
    rerender(<EmptyState icon={SearchX} title="T" body="b" action={action} variant="primary" />);
    expect(screen.getByRole("link", { name: "Go" })).toHaveClass("bg-blue", "text-on-blue");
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
