# Deferred knowledge-base review — December 13, 2026

Status: evidence-qualified, not yet integrated or published. No canonical IDs have been allocated and no historical archive has been changed.

- Existing collector proposal: `term-proposal:f-differential-privacy:2026-12-11`
- Batch: `atlas-daily-20261211-source-review-a`
- Staging path: `daily-queue/batches/2026-12-11-atlas-daily-20261211-source-review-a.json`
- Exact independently recomputed SHA-256: `2be7f5c5236ed75acf806d99cbce686ac5625f1b890a0707849c01be39897909`
- Existing receipt remains deferred. Published December 11 news is unaffected.

## f-differential privacy (f-DP)

**Canonical review:** The current 1,345-term catalog was scanned for the exact name and aliases f-DP, fDP and Gaussian differential privacy; no match was found. MLD-0310 Differential privacy is the parent concept, not an exact synonym. Candidate related records: MLD-0310, MLD-0943 (Privacy accounting), MLD-0412 (False negative rate), MLD-0414 (False positive rate). All four IDs already exist.

**Proposed definition:** A formulation of differential privacy that bounds the ability of statistical tests to distinguish mechanism outputs on neighboring datasets by a hypothesis-testing trade-off function. For any pair of adjacent datasets, the best achievable false-negative rate at a bounded false-positive rate must be at least the specified function. It describes a privacy guarantee, not a particular noise mechanism.

**Mechanism and use:** Define the protected unit and neighboring datasets; characterize the testing trade-off between the two induced output distributions. The formulation is useful for composition and analysis of randomized training mechanisms. Gaussian differential privacy is a particular family within f-DP, not a synonym for every f-DP guarantee.

**Illustrative example:** If a proposed guarantee requires false-negative probability of at least 0.7 at a false-positive budget of 0.1, a valid test achieving false-negative probability 0.3 under those same conditions would contradict that bound. These numbers are synthetic, not experimental results.

**Limits:** An empirical audit estimates what particular attacks can distinguish; a failure to find a stronger attack does not prove a universal privacy guarantee. Adjacency, sampling and confidence assumptions matter. Formal composition and a valid proof require separate review.

**Evidence opened by publisher:** Dong, Roth and Su, [Gaussian Differential Privacy (2019 preprint)](https://arxiv.org/abs/1905.02383), original formulation; Koskela, [f-Differential Privacy Auditing without Distributional Assumptions (December 8, 2026 preprint)](https://arxiv.org/abs/2612.15603), recent auditing application and confidence limitations. No results independently replicated.

## Integration blocker

The existing generator pinned first-paint rail support and the dictionary title/description to the original 1,345 terms, and a regression test prohibited any increase in the manifest length. The accompanying generator change preserves existing output while allowing newly generated references to use the common chrome. The regression suite must continue to verify every preserved ID and compare the manifest count to the published count. Further coordinated changes to canonical chunks, source IDs, manifest, generated pages, search, sitemap, offline fallback, count assertions and the receipt/edition are still required before claiming the proposed definition is live. This note does not consume or publish the deferred proposal.
