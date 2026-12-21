import type { ComponentType } from "react";
import { BuyingSelling } from "./BuyingSelling";
import { IndicesStats } from "./IndicesStats";
import { MobileApp } from "./MobileApp";
import { Portfolio } from "./Portfolio";
import { PriceAlerts } from "./PriceAlerts";
import type { IllustrationProps } from "./types";

export { BuyingSelling, IndicesStats, MobileApp, Portfolio, PriceAlerts };

/** Keyed by the item ids in `copy.comingLater.items`. */
export const illustrations: Record<string, ComponentType<IllustrationProps>> = {
  "buying-selling": BuyingSelling,
  "price-alerts": PriceAlerts,
  portfolio: Portfolio,
  "indices-stats": IndicesStats,
  "mobile-app": MobileApp,
};
