import { cn } from "@/lib/utils";

const chip = "type-caption rounded-full bg-bg px-3 py-1.5 text-ink tabular-nums";

/**
 * The mascot panel (handoff 7.1): a blob with two candlestick eyes watching two price chips cross.
 * Plain HTML with CSS animation (see `.mascot-*` in globals.css); decorative, so hidden from
 * assistive technology. The chip figures are static placeholders, not live prices.
 */
export function Mascot({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      data-testid="mascot"
      className={cn(
        "mascot-panel relative flex h-80 items-center justify-center overflow-hidden rounded-[24px] bg-fill desk:h-105",
        className,
      )}
    >
      <span className={cn(chip, "mascot-chip mascot-chip-top")}>AAPL 289.10 ▲ +0.40%</span>
      <span className={cn(chip, "mascot-chip mascot-chip-bottom")}>TSLA 412.35 ▼ -0.70%</span>
      <div className="mascot-stage">
        <div className="mascot-float">
          <div className="mascot-lean">
            <div className="mascot-body">
              <div className="mascot-eyes">
                <div className="mascot-eyes-track">
                  <span className="mascot-eye">
                    <span />
                  </span>
                  <span className="mascot-eye">
                    <span />
                  </span>
                </div>
              </div>
            </div>
            <span className="mascot-dot" />
          </div>
        </div>
        <span className="mascot-shadow" />
      </div>
    </div>
  );
}
