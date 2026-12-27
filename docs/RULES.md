# Metrason (متراسن) — Official Game Rules

> Deliverable for AI Course Project 3 — formal specification synthesizing the official Metrason PDF rules and project briefing session.

## 1. Overview

**Metrason** is a two-player, turn-based, deterministic (after randomized initial cap placement) zero-sum board game. Two players — **Orange** (Player 0) and **Rose** (Player 1) — take turns laying bricks on a shared horizontal ground line to construct a masonry pyramid while competing to claim **3 floating caps** suspended in the sky.

A player wins either by:
1. **Cap Dominance:** Owning all **3 caps** simultaneously (instant victory), or
2. **Peak Height:** Having the **only** bricks on the highest occupied row when the game ends due to no further legal brick placements.

---

## 2. Game Components

- **Ground:** A horizontal line holding up to `N` bricks side-by-side (default **`N = 15`** per the official specification; configurable from `5` to `19` in the Lab for exact vs. depth-limited search experiments).
- **Bricks:** Unlimited Orange bricks (Player 0) and Rose bricks (Player 1). Each brick occupies one grid cell `(row, col)` where:
  - `row ∈ {0, 1, ..., N - 1}` (bottom ground row is `row = 0`).
  - `col ∈ {0, 1, ..., N - row - 1}` (row `r` has `N - r` valid pyramid slots).
- **Caps (3 total):** At game start, all 3 caps are **free** (unowned) and placed at random coordinates in the sky. Each cap fits over **at most one** brick.

---

## 3. Initial State

- The pyramid is completely empty (no bricks placed).
- Three free caps float at random valid sky coordinates:
  - **Inside the potential pyramid** (`0 ≤ col < N - row`), or
  - **In the margin** outside the potential pyramid (`col < 0` or `col ≥ N - row`).
- Starting player is configurable: **Orange**, **Rose**, or **Random**.

---

## 4. Legal Move Types

On each turn, the active player executes **exactly one** of the following actions:

1. **Place a Brick (`PLACE_BRICK`):** Place one brick of the player's color into an unoccupied legal slot `(r, c)`.
2. **Pick Up Own Cap (`PICKUP_CAP`):** Remove one of the player's *own* caps currently resting on the wall and move it into the player's personal **reserve**. The brick beneath the cap remains on the wall.
3. **Place a Brick with Reserved Cap (`PLACE_BRICK_WITH_CAP`):** Place a new brick into an unoccupied legal slot `(r, c)` *and* immediately deploy one of the player's reserved caps on top of that brick.
   - To enforce the **at most one cap per brick** rule, a reserved cap may not be deployed onto a slot that simultaneously captures a free cap.
4. **End-Game Pass (`PASS`):** Available *only* when the player has no legal brick placements, is *not* currently winning, and has at least one own cap on the wall — allowing them to decline lifting a cap and conclude the match immediately.

---

## 5. Masonry Placement Rule (Half-Bond)

- **Ground Row (`row = 0`):** A brick may be placed at `(0, c)` if empty and not blocked by an adjacent cap.
- **Upper Rows (`row > 0`):** A brick at `(r, c)` must rest half on each of the two bricks directly beneath it — **both** `(r - 1, c)` and `(r - 1, c + 1)` must already be occupied.

---

## 6. Free Caps & Capture Rules

Free caps exist in two spatial zones:
- **Inside the potential pyramid** (`0 ≤ c < N - r`): Can only be captured by exact coordinate match.
- **In the margin** (`c < 0` or `c ≥ N - r`): Outside the geometric triangle; captured by matching row height `r`.

When a new brick is placed at `(r, c)`:
1. **Exact Match (Inside):** If a free inside cap sits at `(r, c)`, that cap is captured and placed on top of the new brick.
2. **Row Match (Margin):** Otherwise, if a free margin cap sits at row `r`, that cap is captured and placed on top of the new brick.
3. **Simultaneous Case (Priority Rule):** If placing at `(r, c)` simultaneously matches a free inside cap *and* shares a row with a free margin cap, **only** the exact-match inside cap is captured; the margin cap remains suspended.
4. **Capacity:** At most **1 cap** may rest on any single brick (fixing the prototype's multi-cap trigger bug).

*(Optional Research Variant: "Dual-Cap Instant Win" — disabled by default — allows simultaneously claiming an inside + margin cap on the same row as an instant victory, as discussed in the briefing session.)*

---

## 7. Effect of a Cap Resting on the Wall

While a cap rests on a brick at `(r, c)`:
- Placing a new brick in the **left adjacent** slot `(r, c - 1)` is **forbidden**.
- Placing a new brick in the **right adjacent** slot `(r, c + 1)` is **forbidden**.

Because upper bricks require both supports below them, a capped brick cannot serve as a foundation for row `r + 1` until its owner lifts the cap into reserve.

---

## 8. Game End & Winner Determination

1. **Three Caps Owned:** If either player owns all **3 caps** (counting both on-wall and reserved caps), the game ends immediately and that player wins.
2. **No Legal Brick Placements:** When the active player has no legal brick placement:
   - Check the **provisional winner** from the highest occupied row:
     - Only Orange bricks → **Orange wins**
     - Only Rose bricks → **Rose wins**
     - Bricks of both colors → **Draw**
   - If the active player is already the provisional winner, the game **ends immediately**.
   - Otherwise, if the active player owns at least one cap on the wall, they may either **lift a cap (`PICKUP_CAP`)** to reopen the wall and continue play, or **`PASS`** to terminate the game.
   - If they have no own caps on the wall, the game **ends immediately** with the provisional outcome.

---

## 9. Strategic Notes

- **Parity Without Caps:** A pyramid of base `N` contains $N(N+1)/2$ total bricks. Without caps, whoever places the final apex brick wins — which depends purely on the parity of $N(N+1)/2$ (for `N = 15`, `120` bricks is even, favoring Player 2; for `N = 13`, `91` bricks is odd, favoring Player 1).
- **Caps as Tempo & Denial:** Caps break strict parity by blocking adjacent slots, creating permanent or temporary "roofs" that freeze whole sub-pyramids, and letting owners burn a tempo (`PICKUP_CAP`) to flip turn parity at the end game!
