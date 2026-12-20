---
status: accepted
---

# The Market is always open, with Trading Days starting at 00:00 UTC

The designs assume a US session (9:30 to 16:00) for the 1D chart and "Today" stats. A simulated session would leave prices flat for 17 hours a day and all weekend, which is the problem mocking was meant to solve. We model the Market like a 24/7 exchange instead: a Trading Day starts at 00:00 UTC, Previous Close is the price at that boundary, day open/high/low are measured from it, and the 1D chart axis runs 00:00 to 24:00 with the line stopping at the current time. Axis labels are shown in UTC so every client sees the same day boundary.

Consequence: "Today" means the current UTC day, and the README says so. A real US-market provider would need a session calendar here; the `PriceFeed` boundary is where that would land.
