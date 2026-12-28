# Delta — CR-0009

## IN SCOPE

- CNTR-001 to CNTR-012

## MODIFIED

### POOL-002 Estimate
- **Status:** approved · **Priority:** MVP · **Since:** CR-0007
- **Requirement:** THE SYSTEM SHALL calculate for each champion the win rate to expect as `(w + 100 × p) / (n + 100)`, where `w` and `n` are wins and games weighted by age (half after 90 days), and `p` is the player's average, weighted the same way, plus the general strength of the champion in its main role (CNTR), less `5 × 0.5^(g / 5)` points for `g` games ever played with the champion.
- **Rationale:** ADR-0005. Few games say little, so they are pulled towards the average. A champion that is strong for everybody starts higher.
- **Scenarios:**
  - **S1** Given an average of 52.0% and 7 wins in 10 games of today, then the estimate is 52.5% and the likely range (A-39) 46.4% to 58.5%.
  - **S2** Given a win of today and a loss 90 days ago, then they count as 1 win in 1.5 games.
  - **S3** Given an average of 52.0% and no game with a champion, then the estimate is 47.0%.
  - **S4** Given a row, then the range is drawn as a bar with the estimate as a point and the average as a dashed line, and a tooltip names the numbers.
  - **S5** Given an average of 52.0% and a champion that wins 51.2% for everybody in its main role and was never played, then the estimate is 48.2%.
  - **S6** Given no public number was loaded, then the general strength counts as 0.
- **Depends on:** STAT-002
