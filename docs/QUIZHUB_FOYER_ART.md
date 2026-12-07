# QuizHub: illustrated foyer

This is the first visual slice of the full 1.0 game, not a portfolio/demo mode. It covers the existing signed-out entry screen only.

- The foyer's original raster artwork uses three drawn cards (book, compass and question), warm brass linework and a plum/ink palette. Its source is `scripts/draw-quizhub-foyer.py`; run it with Python, Pillow and NumPy to rebuild the shipped 960×1160 WebP.
- No text, titles or controls are baked into the artwork. Copy remains localized for Russian and English. Mobile uses a compact crop above the original form.
- Existing sign-in, registration, password reset and theme controls are unchanged. Existing app icons and the signed-in game UI are outside this first art slice.
- The next visual slices are the mode lobby, question/answer screen, round result and the profile/reward collection. Keep consistent illustration and typography; don't create parallel screens or add mechanics under the visual work.

The first-session acceptance path is separate from visual acceptance: register, create a profile, complete Classic, verify the reward is recorded exactly once, then reload and verify that the same account and counters remain. Run this with the isolated `demo-quizhub` emulators. No production flags or Firebase deployments are needed for this work.
