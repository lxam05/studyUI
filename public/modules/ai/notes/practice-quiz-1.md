# Practice Quiz 1 (L00-L14)

Closed book. Answers are folded under each question. This quiz deliberately avoids the reasoning already tested in [[In-class Quiz 1]].

---

## Q1. Turing Test variants (L01)

EUGENE (2014) convinced a third of judges it was a 13-year-old boy. Would that pass the **Kurzweil-Kapor Test**? Explain.

> [!answer]- Answer
> **No.** Kurzweil-Kapor needs a two-hour conversation in which **two of three** judges believe it's human. A third falls short.

## Q2. Farmer Jones (L02)

You're at `(S,S,N,S)` (F,W,G,C), having come from `(S,S,S,S)` via `(N,S,N,S)`. How many operators lead to a **safe** state that is **not** already on your path? Name them.

> [!answer]- Answer
> **2.** Takes-Wolf gives `(N,N,N,S)` and Takes-Cabbage gives `(N,S,N,N)`. Both are safe, and each leads to one of the two 7-crossing solutions.
> - Takes-Self gives `(N,S,N,S)`, which is safe but a repeat.
> - Takes-Goat isn't applicable, because the goat is on the other bank.

## Q3. Search cost vs solution cost (L02 + L03)

A bus company computes one route that it will drive every day for 10 years. A tourist needs a route once, right now, on a phone with very little memory. For each, say which cost matters more, and whether BFS or DFS fits better.

> [!answer]- Answer
> - **Bus company:** solution cost matters most. Accept a high search cost and use **BFS**, which is low solution cost and optimal when step costs are equal.
> - **Tourist:** search cost and memory matter most. Use **DFS**, which has low search cost and $O(bm)$ space, but may return a longer route.

## Q4. Iterative deepening cost (L03)

For $b = 3$, $d = 3$, how many nodes does iterative deepening generate (not counting the root)?

- A. 39
- B. 54
- C. 40
- D. 81

> [!answer]- Answer
> **B.** $N(\text{IDS}) = 3\cdot3 + 2\cdot9 + 1\cdot27 = 9 + 18 + 27 = 54$. Option A (39) is BFS.

## Q5. Spot the error (L03)

A student writes: *"BFS is always optimal, because it is complete and always finds the shallowest goal."* What's wrong with this?

> [!answer]- Answer
> Shallowest isn't the same as cheapest. BFS is only optimal when path cost is a **non-decreasing function of depth**, for example when all step costs are equal. If the step costs differ, a deeper goal can be cheaper. Being complete also says nothing about optimality.

## Q6. A* with a zero heuristic (L04/L05)

If $h(n) = 0$ for every node, A* behaves like:

- A. Greedy search
- B. Branch and Bound (with dynamic programming)
- C. Depth-first search
- D. Hill climbing

> [!answer]- Answer
> **B.** $f(n) = g(n)$, so the queue is sorted on path cost alone, which is Branch and Bound. Greedy would be $f = h$.

## Q7. A* graph search trace (L05)

```text
Directed edges: S→A 4, S→B 1, B→A 2, A→G 3, B→G 7
h: S = 5, A = 0, B = 4, G = 0
```

a) Is $h$ admissible? Show $h^*$ for each node.
b) Run A* **graph search**, which never re-opens a closed node. Which path is returned, at what cost?
c) What's the optimal path? Which arcs break consistency?

> [!answer]- Answer
> **a) Yes.** $h^*(S) = 6$, $h^*(A) = 3$, $h^*(B) = 5$. Then $5 \le 6$, $0 \le 3$ and $4 \le 5$.
>
> **b)**
>
> | Expand | Open after |
> |---|---|
> | S | A: 4+0=**4**, B: 1+4=5 |
> | A (g=4) | B:5, G: 7+0=7 |
> | B (g=1) | A via B (g=3) is ignored because A is closed. G via B has f=8, which is worse than 7 |
> | G | Returns **S-A-G, cost 7** |
>
> **c)** The optimal path is **S-B-A-G = 6**. The violations are:
> - S→A: $5 \le 4 + 0$ ✗
> - B→A: $4 \le 2 + 0$ ✗
>
> Admissible but not consistent, so graph search fails.

## Q8. Static evaluation function I (L07)

MAX is X. X is in the **top-left corner** and O is in the **centre**. Using $e(n)$ = lines still open to MAX − lines still open to MIN, compute $e(n)$.

> [!answer]- Answer
> - **Open to X:** top row, bottom row, left column, right column = **4**. Both diagonals pass through O.
> - **Open to O:** middle row, bottom row, middle column, right column, anti-diagonal = **5**.
> - $e(n) = 4 - 5 =$ **−1**.

## Q9. Horizon (L07)

A depth-4 chess program keeps making checks that push the capture of its queen to ply 5. It believes it has saved the queen, but it hasn't. Name the effect, and give **two** remedies from the lectures.

> [!answer]- Answer
> This is the **negative horizon effect**: the unavoidable damage is delayed beyond the search horizon. Two remedies:
> 1. **Search-until-quiescent:** extend the search past unstable positions, such as pending captures.
> 2. **Singular extension:** search a move that looks much better than the others a little deeper.

## Q10. Alpha-beta trace (L08)

The root is MAX, with three MIN children. The leaves are visited left to right.

```text
B: 5, 6, 7      C: 4, 9, 9      D: 8, 3, 10
```

Which leaves are pruned? What's the root value and the best move?

> [!answer]- Answer
> - B = 5, so α = 5.
> - C's first leaf is 4, which is below 5, so **prune C's 9 and 9**.
> - D: 8 gives β = 8, then 3 gives β = 3, which is below 5, so **prune 10**.
>
> 3 leaves are pruned. The **root value is 5**, so the best move is **B**.

## Q11. Alpha-beta depth and transposition tables (L08)

a) With perfect move ordering, in the time Minimax searches to depth 6, how deep can alpha-beta search?

b) Samuel's program searches 4 ply and reaches a stored position whose value came from an earlier 5-ply search. What's the effective lookahead, and why is this more than a speed-up?

> [!answer]- Answer
> **a) Depth 12.** The best case is $O(b^{d/2})$, so $b^{12/2} = b^6$.
>
> **b) 9 ply.** The stored value is itself the result of a lookahead search, so it's more accurate than that position's static evaluation. The table adds depth, not just speed.

## Q12. Hill climbing (L09)

a) Hill climbing stops on a region where every neighbour has the same value, but further along the ground rises again. What's this feature called, and what's the fix, including its caveat?

b) Each hill-climbing run succeeds with probability 0.25. What's the expected number of random restarts?

> [!answer]- Answer
> **a)** It's a **shoulder**, a plateau with an uphill exit. Allow **sideways moves**, but limit them, because on a flat local maximum they would loop forever. For 8-queens, allowing up to 100 sideways moves raised the success rate from 14% to 94%.
>
> **b)** $1/p = 1/0.25 =$ **4**.

## Q13. Simulated annealing: both forms (L10)

The current value is 30, the next value is 36, and $T = 12$.

a) What's the acceptance probability if we're **maximising**?
b) What's the acceptance probability if we're **minimising**?
c) Minimising again, but now $T = 3$. What's the probability, and what does the change tell you?

> [!answer]- Answer
> **a) 1.** $\Delta E = +6$, which is an improvement.
>
> **b)** $\Delta E = +6$ is worse, so $P = e^{-6/12} = e^{-0.5} \approx$ **0.61**.
>
> **c)** $e^{-6/3} = e^{-2} \approx$ **0.14**. Lower temperature means fewer bad moves are accepted, so the search becomes more like hill climbing as it cools.

## Q14. Local beam search (L10)

With $k = 3$, after a few iterations all three tracked states are successors of the same parent. What's this problem called, and what's the fix? Why is this not the same as 3 random restarts?

> [!answer]- Answer
> The problem is **lack of diversity**. The fix is **stochastic beam search**: choose $k$ successors with probability proportional to their quality. Unlike independent restarts, beam search **shares information** between threads, moving effort to the most promising ones. That sharing is also what causes the collapse.

## Q15. GA by hand (L12, exam-important)

Maximise $f(x) = x(16 - x)$ for integer $x \in [0, 15]$, using 4-bit chromosomes.

The population is `0011`, `1100`, `0110`, `1111`.

a) Find each fitness and the roulette share of the fittest.
b) Take the two fittest as parents and do 1-point crossover at point 2. Give the offspring and their fitness.
c) Replace the two least fit with the offspring. Give the old and new average fitness.
d) What's the global optimum? Which **single-bit mutation** of a current member reaches it?

> [!answer]- Answer
> **a)**
>
> | String | x | f |
> |---|---:|---:|
> | `0011` | 3 | 39 |
> | `1100` | 12 | 48 |
> | `0110` | 6 | 60 |
> | `1111` | 15 | 15 |
>
> The total is 162. The fittest is `0110` with $60/162 \approx$ **0.37**.
>
> **b)**
> - `01|10` + `11|00` gives `0100` = 4, so f = **48**.
> - It also gives `1110` = 14, so f = **28**.
>
> Crossover can produce a child **worse** than both parents.
>
> **c)** The old average is $162/4 =$ **40.5**. The new population is 48, 60, 48, 28, with a total of 184 and an average of **46**.
>
> **d)** The optimum is $x = 8$, `1000`, with f = 64. Flip the second bit of `1100` to get `1000`. No crossover of the current members reaches it in one step here, which is why mutation matters.

## Q16. GA design choices (L11)

a) Which selection strategy picks **all** parents with one spin?
b) Someone sets the mutation rate $p_m = 0.4$. What goes wrong?
c) Why can bit-flip mutation be a bad choice for an 8-queens chromosome like `16257483` that you require to be a permutation?

> [!answer]- Answer
> **a)** Stochastic Universal Sampling, which uses multiple fixed points.
>
> **b)** It becomes nearly **random search** and undermines selection bias. The typical $p_m$ is 0.001 to 0.01.
>
> **c)** Mutation must give **valid** chromosomes. Changing one gene alone can duplicate a value. **Swap** mutation keeps a valid permutation.

## Q17. STRIPS (L13)

Start in the lecture's Blocks World:

```text
On(A,C)  On(C,Table)  On(D,B)  On(B,Table)  Clear(A)  Clear(D)
```

a) Apply **Move A from C to Table** (Op 2). Write the new state.
b) Is **Move D from B to C** (Op 1) now applicable? If it is, which `Clear` facts hold afterwards?

> [!answer]- Answer
> **a)** The new state is:
>
> ```text
> On(A,Table) On(C,Table) On(D,B) On(B,Table) Clear(A) Clear(C) Clear(D)
> ```
>
> Op 2 deletes only `On(A,C)`. It adds `On(A,Table)` and `Clear(C)`.
>
> **b) Yes.** `On(D,B)`, `Clear(D)` and `Clear(C)` all hold. Afterwards **Clear(A), Clear(D) and Clear(B)** hold. `Clear(C)` is deleted, and `Clear(B)` is added.

## Q18. Threats and linearization (L13)

a) Op X establishes `Clear(B)` for Op Y. Op Z deletes `Clear(B)`. Where may Z go?

b) An ordering network has the before-links p→r, q→r, q→s, r→t and s→t. How many total order plans are there? List them.

> [!answer]- Answer
> **a)** **Before X or after Y.** It can never go between them. If both choices create a before cycle, the plan fails.
>
> **b) 5.**
> - p q r s t
> - p q s r t
> - q p r s t
> - q p s r t
> - q s p r t

## Q19. Machine learning categories (L14)

Classify each task as supervised (classification or regression), unsupervised (clustering or association), or reinforcement:

1. Predict tomorrow's maximum temperature from past readings.
2. Group shoppers by purchase history, with no labels.
3. Discover that "customers who buy pasta also buy parmesan".
4. A bot learns Go by playing itself millions of times.

Then: is kNN lazy or eager, and where is its cost paid?

> [!answer]- Answer
> 1. Supervised **regression**.
> 2. Unsupervised **clustering**.
> 3. Unsupervised **association**.
> 4. **Reinforcement**.
>
> kNN is **lazy**. Training is fast and needs little memory, but **prediction is slow and memory-heavy**, because it relies on the training data at prediction time.

---

## Coverage tracker

| Lecture | In-class Quiz 1 | Practice Quiz 1 |
|---|---|---|
| L00 | Standard model | |
| L01 | | Turing Test variants |
| L02 | Completeness | Safe states, search vs solution cost |
| L03 | | IDS cost, BFS optimality condition |
| L04 | Greedy vs B&B queue, Manhattan distance | A* with h = 0 |
| L05 | Consistency inequality, consistency check | Graph-search failure trace |
| L06 | Minimax ≈ DFS | |
| L07 | | Evaluation function I, horizon effect |
| L08 | Move ordering | Pruning trace, depth gain, transposition |
| L09 | Hill-climbing variant | Shoulder, restarts |
| L10 | SA maximising | SA both forms, beam diversity |
| L11 | | SUS, mutation rate, validity |
| L12 | | Full GA generation, mutation to optimum |
| L13 | | STRIPS apply, threats, topological sort |
| L14 | | Learning types, lazy vs eager |

**Not tested yet:** AI categories (weak, strong, super), EU requirements, AI Winter, b/d/m, Function IV/V, progressive deepening, Example functions II/III, landscape terms, ridge, crossover types, termination criteria, regression vs progression, least commitment, ADL/PDDL, Mitchell's T/E/P.
