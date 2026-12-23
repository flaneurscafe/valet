<!--
SPDX-FileCopyrightText: 2026 Budgie Perruche <https://flaneurs.cafe/contact/>
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# tests/flows.json, 1.31 to 1.47: every text change, by the release that made it

`tests/flows.json` was last made at 1.31 (`fde91af`) and re-made on 23 December 2026, on 1.47. All 170 steps differed. Before it was re-made, `tools/flows.py`'s walk was run on the page at each of the 17 commits from 1.31 to 1.47 that touched `js/`, `css/` or `index.html`, with every line kept in full, and each walk was compared with the one before.

- The 1.31 walk equals the old record, and the 1.47 walk equals the new one, on all 170 steps.
- Between them there are **71 distinct text changes, in 6 commits**. Applied in order they rebuild every step exactly: **nothing is left over**.
- No commit changed a control, the stored outfit, the garments or the saved outfits.
- 1.32, 1.33, 1.37, 1.40, 1.41, 1.43, 1.44, 1.47 and the two commits between versions (`0287548`, `b9c6782`) changed nothing the walk shows.

A change is a run of lines that became another run of lines; ⏎ marks a new line. "Added" and "removed" are often two halves of one thing: a colour that left one list and came into another. Steps are counted over both windows (85 each).

| Release | Commit | Distinct changes | Steps touched |
|---|---|---|---|
| 1.34–1.36: the legend's wording (badges W and B), and herringbone offered on shirts | `b69b9b1` | 7 | 170 |
| 1.38: the exact-skin check judges more points of the range, so more colours say they depend on it (the Palette) | `817771c` | 5 | 2 |
| 1.39: tier 4 only for vividness alone: the daylight comparison now says tier 3 (the Palette) | `d9e15d8` | 6 | 2 |
| 1.42: a photo's range widened from ΔE2000 7.6 to 10.2: colours that depend on the exact skin drop down the lists, and the face check says so | `60d9737` | 47 | 68 |
| 1.45: a summer estimate has the photo's doubt: the same, in summer | `d17b3db` | 2 | 2 |
| 1.46: the tan's new mean: stone, oatmeal, beige and apricot in summer | `6fffd68` | 4 | 2 |

## 1.34–1.36 (`b69b9b1`)

1. 2 steps, both windows.
   - Old: Reasoned from perception science and the menswear sources, with working values (B) where nothing is measured: a compass, not a verdict on your face. What is checked and what is still being verified.
   - New: Reasoned from perception science and the menswear sources, with working values (W) where nothing is measured: a compass, not a verdict on your face. What is checked and what is still being verified.
2. 168 steps, both windows.
   - Old: Each check says what it rests on: A measured, B agreed practice or a working value. What is checked and what is still being verified.
   - New: Each check says what it rests on: A measured, B convention, W a working value of Valet's own. What is checked and what is still being verified.
3. 48 steps, both windows.
   - Old: Shirt: its collar frames the face. Patterns the guide uses on it: pinstripe, bengal stripe, candy stripe, gingham, tattersall (up to small scale).
   - New: Shirt: its collar frames the face. Patterns the guide uses on it: pinstripe, bengal stripe, candy stripe, gingham, tattersall, herringbone (up to small scale).
4. 2 steps, both windows. Added:
   - Herringbone ⏎ not made in oxford cloth
5. 16 steps, both windows.
   - Old: The patterns the guide uses on a shirt, up to small scale. Typical use under each.
   - New: The patterns the guide uses on a shirt, up to small scale. Typical use under each; greyed out: not made in poplin. Choose another cloth above for those.
6. 16 steps, both windows. Added:
   - Herringbone ⏎ not made in poplin
7. 6 steps, both windows.
   - Old: jackets, coats, trousers
   - New: jackets, coats, trousers, shirts

## 1.38 (`817771c`)

8. 2 steps, both windows.
   - Old: . Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
   - New: . Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 2 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
9. 2 steps, both windows.
   - Old: , tier 1 (also mint: alike on cloth)
   - New: , tier 1 (also mint: alike on cloth). Tier 2 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on
10. 2 steps, both windows.
   - Old: , tier 1
   - New: , tier 1. Tier 2 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
11. 2 steps, both windows.
   - Old: , tier 1. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
   - New: , tier 1. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 2 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
12. 2 steps, both windows.
   - Old: , tier 2. Tier 3 for a skin a little different in colour than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: , tier 2. Tier 3 for a skin a little darker or different in colour than read: it depends on your exact skin, which no test at home settles, so try it on

## 1.39 (`d9e15d8`)

13. 2 steps, both windows.
   - Old: , tier 1. Against your cool lean from the eyes: tier 4 if a daylight comparison confirms it, so check it in daylight. Tier 2 if the vivid-against-greyed comparison shows you suit soft colour
   - New: , tier 1. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 2 if the vivid-against-greyed comparison shows you suit soft colour
14. 2 steps, both windows.
   - Old: , tier 2 (also rust: alike on cloth). Against your cool lean from the eyes: tier 4 if a daylight comparison confirms it, so check it in daylight
   - New: , tier 2 (also rust: alike on cloth). Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
15. 2 steps, both windows.
   - Old: , tier 2. Against your cool lean from the eyes: tier 4 if a daylight comparison confirms it, so check it in daylight. Tier 4 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: , tier 2. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
16. 2 steps, both windows.
   - Old: , tier 2 (also mustard: alike on cloth). Against your cool lean from the eyes: tier 4 if a daylight comparison confirms it, so check it in daylight
   - New: , tier 2 (also mustard: alike on cloth). Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
17. 2 steps, both windows.
   - Old: , tier 2. Against your cool lean from the eyes: tier 4 if a daylight comparison confirms it, so check it in daylight
   - New: , tier 2. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
18. 2 steps, both windows.
   - Old: Not at the face (too close to your skin, against your warm or cool lean, or too heavy for a muted face), but right for trousers, shoes and belts.
   - New: Not at the face (too close to your skin, against your warm or cool lean, too heavy for a muted face, or brings out redness in your skin), but right for trousers, shoes and belts.

## 1.42 (`60d9737`)

19. 2 steps, both windows. Removed:
   - Mid grey
20. 2 steps, both windows. Removed:
   - Taupe
21. 2 steps, both windows. Added:
   - Mid grey ⏎ ≈ ⏎ . Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on ⏎ White ⏎ ≈ ⏎ . Tier 3 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on
22. 2 steps, both windows.
   - Old: Light blue
   - New: Sky blue
23. 2 steps, both windows.
   - Old: Duck egg
   - New: Mint
24. 2 steps, both windows. Removed:
   - Heather
25. 2 steps, both windows. Added:
   - Moss
26. 2 steps, both windows. Added:
   - ≈ ⏎ . Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
27. 2 steps, both windows.
   - Old: . Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: . Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little darker or different in colour than read: it depends on your exact skin, which no test at home settles, so try it on
28. 2 steps, both windows.
   - Old: Of the 68 colours that suit you at the face, 42 are safe whatever the checks show. 18 depend on a test you can do; the warm-against-cool comparison settles 16, so do it first. 8 depend on your exact skin, which no test at home settles: try them on before buying. 2 more colours kept from the face could come to it after a test (the vivid-against-greyed comparison, 2). 14 of the 82 named colours belong below the belt or in small doses. Colours alike on cloth are shown as one.
   - New: Of the 68 colours that suit you at the face, 37 are safe whatever the checks show. 18 depend on a test you can do; the warm-against-cool comparison settles 16, so do it first. 13 depend on your exact skin, which no test at home settles: try them on before buying. 2 more colours kept from the face could come to it after a test (the vivid-against-greyed comparison, 2). 14 of the 82 named colours belong below the belt or in small doses. Colours alike on cloth are shown as one.
29. 2 steps, both windows. Removed:
   - Mid grey ⏎ , tier 1. Tier 2 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
30. 2 steps, both windows.
   - Old: Light blue +1 ⏎ , tier 1 (also sky blue: alike on cloth). Tier 2 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: Sky blue ⏎ , tier 1. Tier 2 for a skin a little different in colour than read: it depends on your exact skin, which no test at home settles, so try it on
31. 2 steps, both windows.
   - Old: Duck egg +1 ⏎ , tier 1 (also mint: alike on cloth). Tier 2 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: Mint ⏎ , tier 1
32. 2 steps, both windows. Removed:
   - Heather ⏎ , tier 1. Tier 2 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
33. 2 steps, both windows.
   - Old: , tier 1 ⏎ Taupe ⏎ , tier 1. Tier 2 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: , tier 1. Tier 2 for a skin a little darker or different in colour than read: it depends on your exact skin, which no test at home settles, so try it on
34. 2 steps, both windows.
   - Old: , tier 1. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: , tier 1. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little darker or different in colour than read: it depends on your exact skin, which no test at home settles, so try it on
35. 2 steps, both windows.
   - Old: Powder blue +1 ⏎ , tier 1 (also ice blue: alike on cloth). Tier 3 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on
   - New: Mid grey ⏎ , tier 1. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on ⏎ Powder blue +2 ⏎ , tier 1 (also light blue, ice blue: alike on cloth). Tier 3 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on ⏎ Duck egg ⏎ , tier 1. Tier 3 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on ⏎ Heather ⏎ , tier 1. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
36. 2 steps, both windows. Added:
   - Taupe ⏎ , tier 1. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
37. 2 steps, both windows.
   - Old: , tier 2. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
   - New: , tier 2. Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little lighter than read: it depends on your exact skin, which no test at home settles, so try it on
38. 2 steps, both windows.
   - Old: , tier 2 (also mustard: alike on cloth). Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight
   - New: , tier 2 (also mustard: alike on cloth). Against your cool lean from the eyes: tier 3 if a daylight comparison confirms it, so check it in daylight. Tier 3 for a skin a little darker than read: it depends on your exact skin, which no test at home settles, so try it on
39. 8 steps, both windows.
   - Old: ✓ ⏎ A/B Against your skin: everything near the face is tier 1 or 2 for you. Why
   - New: i ⏎ A/B Depends on a check: Light blue shirt (your exact skin). It suits your face as read; whichever way that goes, it would at most be a note here, so this is advice. Why
40. 2 steps, both windows.
   - Old: echoes your hair or eyes ⏎ Duck egg T1 ⏎ keeps every rule
   - New: suits your face
41. 2 steps, both windows.
   - Old: keeps every rule
   - New: suits your face
42. 2 steps, both windows.
   - Old: echoes your hair or eyes ⏎ Taupe T1 ⏎ a neutral; keeps every rule ⏎ Mid grey T1 ⏎ a neutral; keeps every rule
   - New: suits your face
43. 2 steps, both windows.
   - Old: keeps every rule
   - New: suits your face ⏎ Cornflower T2 ⏎ suits your face ⏎ Teal T2 ⏎ suits your face ⏎ Emerald T2 ⏎ suits your face
44. 12 steps, both windows. Removed:
   - Light blue T1 ⏎ keeps every rule ⏎ Duck egg T1 ⏎ keeps every rule
45. 18 steps, both windows. Removed:
   - Taupe T1 ⏎ a neutral; keeps every rule ⏎ Mid grey T1 ⏎ a neutral; keeps every rule
46. 6 steps, both windows. Added:
   - keeps every rule ⏎ Cornflower T2 ⏎ keeps every rule ⏎ Teal T2 ⏎ keeps every rule ⏎ Emerald T2 ⏎ keeps every rule ⏎ Raspberry T2
47. 16 steps, both windows. Removed:
   - Duck egg T1 ⏎ suits your face
48. 16 steps, both windows. Removed:
   - Taupe T1 ⏎ suits your face ⏎ Mid grey T1 ⏎ suits your face
49. 16 steps, both windows. Added:
   - suits your face ⏎ Cornflower T2 ⏎ suits your face ⏎ Teal T2 ⏎ suits your face ⏎ Emerald T2
50. 2 steps, both windows.
   - Old: ✓ ⏎ A/B Against your skin: everything near the face is tier 1 or 2 for you. Why
   - New: i ⏎ A/B Depends on a check: White shirt (your exact skin). It suits your face as read; whichever way that goes, it would at most be a note here, so this is advice. Why
51. 2 steps, both windows. Removed:
   - Duck egg T1 ⏎ keeps every rule
52. 2 steps, both windows. Removed:
   - Taupe T1 ⏎ suits your face
53. 2 steps, both windows. Added:
   - suits your face ⏎ Crimson T2 ⏎ suits your face ⏎ Oxblood T2
54. 6 steps, both windows. Added:
   - Anthracite T1 ⏎ a neutral; keeps every rule ⏎ Sage T1 ⏎ keeps every rule
55. 2 steps, both windows. Removed:
   - Taupe T1 ⏎ starts the legs at the waist
56. 2 steps, both windows. Added:
   - Charcoal T1 ⏎ a neutral; keeps every rule
57. 16 steps, both windows. Removed:
   - Taupe T1 ⏎ a neutral; keeps every rule
58. 16 steps, both windows. Added:
   - keeps every rule ⏎ Pine T1
59. 6 steps, both windows. Added:
   - keeps every rule ⏎ Cornflower T2 ⏎ keeps every rule ⏎ Teal T2 ⏎ keeps every rule ⏎ Olive T2 ⏎ keeps every rule ⏎ Emerald T2
60. 2 steps, both windows.
   - Old: Taupe tie T1
   - New: Charcoal tie T1
61. 2 steps, both windows.
   - Old: Charcoal tie T1
   - New: Black tie T1
62. 2 steps, both windows.
   - Old: Black tie T1
   - New: Navy tie T1
63. 2 steps, both windows.
   - Old: Navy tie T1
   - New: Anthracite tie T1
64. 2 steps, both windows.
   - Old: Anthracite tie T1
   - New: Ink tie T1
65. 2 steps, both windows.
   - Old: Ink tie T1
   - New: Midnight tie T1

## 1.45 (`d17b3db`)

66. 2 steps, both windows. Removed:
   - Taupe T1 ⏎ a neutral; keeps every rule ⏎ Mid grey T1 ⏎ a neutral; keeps every rule
67. 2 steps, both windows. Added:
   - keeps every rule ⏎ Forest T1 ⏎ keeps every rule ⏎ Pine T1

## 1.46 (`6fffd68`)

68. 2 steps, both windows.
   - Old: 38 of the 82 colours work here. Struck through would break a rule, "!" would bend one; hover for the reason.
   - New: 37 of the 82 colours work here. Struck through would break a rule, "!" would bend one; hover for the reason.
69. 2 steps, both windows. Removed:
   - T2 ⏎ Stone ⏎ T2 ⏎ Oatmeal ⏎ T2 ⏎ Beige
70. 2 steps, both windows.
   - Old: T1
   - New: T2
71. 2 steps, both windows. Removed:
   - T2 ⏎ Apricot
