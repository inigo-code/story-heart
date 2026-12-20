# Sudar's pictures

`masters/`: every layer at 2048 px (tails 2048 x 3072), lossless WebP: the eleven poses without a flame (sit, hug,
read, leap, listen, wave, run, proud, sad, sleep, giggle), the two streak-out poses with their smoke painted in (smoke,
smokesad), the eight head flames (calm, joy, love, proud, sad, surprised, curious, sleepy) and the two tails (A curved,
B upright). `python -I tools/sudar/make.py` makes the app's pictures and rig from them.

Made on 2026-12-18:

1. Painted with Canva's AI (Story Heart's Canva for Nonprofits account; Canva's terms give us the output), from
   Inigo's reference sheet, each pose and flame on its own, then cut out with Canva's background remover. They are
   in the Canva design `DAHeCgxEzbI` (pages 28 to 48; 49 is Canva's 4x enlargement of the sit pose).
2. Enlarged 4x with Real-ESRGAN (`realesrgan-ncnn-vulkan` 0.2.5.0, BSD-3-Clause, model `realesrgan-x4plus-anime`)
   from 1024 px copies, which kept the lines crisper than Canva's own upscaler; then halved to 2048 px here.
3. Credited in About, Credits ("Sudar").

A flat, outline-free redraw was tried and turned down (Inigo kept the painting). A wide, wing-like fan of tails was
turned down too: the tails rise from the hips and curl up (`RIG` in `tools/sudar/make.py`).

The flame stands on the tuft between the ears (`HEAD`), and every tail shows and joins the body where it can be seen
(Inigo, 2026-12-20). After a change, look at every pose with 1, 4 and 9 tails.
