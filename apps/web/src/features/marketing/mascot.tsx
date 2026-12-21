import { cn } from "@/lib/utils";
import { MascotChip } from "./mascot-chip";

/**
 * The mascot panel (handoff 7.1): a blob with two candlestick eyes watching two price chips cross.
 * Plain HTML with CSS animation (see `.mascot-*` in globals.css); decorative, so hidden from
 * assistive technology. The two chips show live prices (see `MascotChip`).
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
      <MascotChip symbol="AAPL" className="mascot-chip mascot-chip-top" />
      <MascotChip symbol="TSLA" className="mascot-chip mascot-chip-bottom" />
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
