<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Thresholds waiting for the register (Part A)

Part A's register of every threshold has not been built yet. Findings to enter when it is are recorded here. Recording one changes nothing in Valet: each is a finding, not a fix.

## The ankle step, 35 L* (found 2026-12-18, on 1.42)

- **Where:** `js/checks/lines.js:65`, `if (ds >= 35 && !bridge && shortLegs)`. `ds` is the difference in CIELAB lightness L* between the trousers and the shoes.
- **Status:** a bare number in the check. It is not in `PARAMS` (`js/rules.js`) and has no letter. Nothing in the code or on the page gives a source for it, so it is in effect **W**, a working value of Valet's own.
- **The rule:** `pankle` ("a strong step at the ankle", `js/rules.js:119`, kind `convention`). It is described under the "In the Dresser" passage of How it works (`r-lines` in `index.html`), whose badge is **B**: "A strong step from trousers to shoes makes them seem to end early." The page never names the number 35.
- **Related:** `PARAMS.ankleBridgeL` (15, W, `js/rules.js:57`) is the sock bridge in the same check. Socks within 15 L* of the trousers carry the line on to the shoe. It is a separate value.
- **Effect, measured on 1.42 (the demo's face and measurements, proportion on):** navy jacket, white shirt, burgundy tie, mid grey flannel trousers (L* 60.1).
  - With mid-brown loafers (L* 39.4) the step is 20.7, and there is no ankle note.
  - With chocolate loafers (L* 23.6) the step is 36.5, and the outfit gains the note "A strong step at the ankle, from the trousers to the shoes, ends the leg line early."
  - The essay *A theory of style* quotes these numbers (21 and about 36) and calls 35 the author's own working line.
- **If it moves into `PARAMS`:** it needs the letter **W**, and a sentence in How it works (`r-lines`) that names the value and says it is a working value. That move is a behaviour-neutral refactor, but the page text changes, so it goes with a release note.
