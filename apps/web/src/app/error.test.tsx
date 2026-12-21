import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "./error";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

afterEach(() => vi.restoreAllMocks());

describe("error page", () => {
  it("refreshes the route, then resets the boundary, when Try again is pressed", async () => {
    const calls: string[] = [];
    refresh.mockImplementation(() => calls.push("refresh"));
    const reset = vi.fn(() => calls.push("reset"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorPage error={Object.assign(new Error("boom"), { digest: "abc123" })} reset={reset} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(calls).toEqual(["refresh", "reset"]);
  });

  it("logs the error digest", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorPage error={Object.assign(new Error("boom"), { digest: "abc123" })} reset={vi.fn()} />,
    );
    expect(log).toHaveBeenCalledWith(expect.any(String), "abc123");
  });
});
