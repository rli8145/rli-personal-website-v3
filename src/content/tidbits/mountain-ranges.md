---
date: 2026-11-17
draft: true
---

How many mountain ranges can you draw with $n$ upstrokes and $n$ downstrokes, never dipping below sea level? For $n = 3$ there are five:

```text
                                      /\
          /\         /\     /\/\     /  \
/\/\/\   /  \/\   /\/  \   /    \   /    \
```

In general it's the Catalan number $C_n = \frac{1}{n+1}\binom{2n}{n}$, and there's a lovely proof. Add one extra upstroke at the start, then arrange all $2n+1$ strokes in a circle. Exactly one of the $2n+1$ places to cut the circle gives a range that stays strictly above its starting point, so

$$
C_n = \frac{1}{2n+1}\binom{2n+1}{n}.
$$

This is the [cycle lemma](https://en.wikipedia.org/wiki/Ballot_problem) of Dvoretzky and Motzkin.
