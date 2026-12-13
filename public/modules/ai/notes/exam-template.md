# Exam Template

> [!info] Source
> [[COMP30030 ExamTemplate.pdf]]: the Autumn 2026/27 exam **template**, posted 27 Nov. Same layout as the real paper, with margin notes on what each part tests.
> Covers: [[AI L03 - Uninformed Search]], [[AI L05 - A-star Search]], [[AI L06 - Minimax]], [[AI L08 - Alpha-Beta Pruning]], [[AI L11 - Genetic Algorithms]], [[AI L14 - Introduction to Machine Learning]], [[AI L19 - Association Rule Learning]], [[AI L20 - Neural Networks and Computer Vision]]

> [!warning] These answers are not official
> Brightspace gives the template without solutions. The graph (Q1c) and game tree (Q2a) are figures, so work those from [[COMP30030 ExamTemplate.pdf#page=2|the PDF]].

## Layout

**120 minutes, answer all questions, 100 marks.** Non-programmable calculator allowed. 45% of the module.

| Question | Marks | Chapters | Shape |
|---|---:|---|---|
| 1 | 35 | 2: Search | Theory (5), algorithm depth (18), worked heuristic problem (12) |
| 2 | 30 | 3-4: Games, optimisation | Worked game tree (18), GA concepts (12) |
| 3 | 35 | 5-7: ML, neural networks | Theory (12), worked backprop (23) |

## Q1: Search (35)

a) Search cost vs solution cost. Why does lowering one raise the other? Give a real case where a high search cost is worth it for a cheap solution. (5)

> [!tip]- Answer (draft)
> **Search cost**: time/memory spent finding a solution. **Solution cost**: the cost of the path found. Cheap searches (greedy, DFS) commit early and may return poor paths; guaranteeing optimality (UCS, A\*) means exploring more. Example: planning a delivery fleet's routes overnight, where extra compute saves fuel every day.

b) Explain these worst-case complexities with illustrations, equations or examples (6 each, 18).

| Algorithm | Time | Space |
|---|---|---|
| BFS | $O(b^d)$ | $O(b^d)$ |
| DFS | $O(b^m)$ | $O(bm)$ |
| IDS | $O(b^d)$ | $O(bd)$ |

> [!tip]- Answer (draft)
> - **BFS:** expands level by level, $1+b+b^2+\dots+b^d=O(b^d)$ nodes, and keeps the whole frontier (the last level, $b^d$) in memory.
> - **DFS:** may go down to the max depth $m$ in every branch, so $O(b^m)$ time; but stores only the current path plus siblings at each level, $b\cdot m$.
> - **IDS:** depth-limited DFS with limits $0,1,\dots,d$. Level $i$ is regenerated $d-i+1$ times: $\sum (d-i+1)b^i=O(b^d)$, the shallow repeats are cheap. Memory is DFS's, with depth $d$: $O(bd)$.

c) A graph with heuristic values (figure). (i) Admissible? If not, which node and what value fixes it? (6) (ii) Consistent? Same. (6)

> [!tip]- How to answer (draft)
> **Admissible:** $h(n)\le h^*(n)$, the true cheapest cost to the goal, for every node. Find any node whose $h$ exceeds its real distance and lower it to at most that distance.
> **Consistent:** $h(n)\le c(n,n')+h(n')$ for every edge. Check each edge; a violating node needs $h$ lowered (or its successor's raised) until the inequality holds. Consistent implies admissible. See [[AI L05 - A-star Search]].

## Q2: Games and genetic algorithms (30)

a) Game tree with root A1 (MAX), B1-B3, C1-C6, leaves D1-D14 (figure). (i) Minimax value at every node (10). (ii) Which branches does alpha-beta prune? (8)

> [!tip]- How to answer (draft)
> Back up values bottom-up, MAX at A, MIN at B, MAX at C. For alpha-beta, go left to right tracking $\alpha$ (best for MAX) and $\beta$ (best for MIN); prune the rest of a node's children as soon as $\alpha\ge\beta$. Name pruned branches by their labels (e.g. c5). See [[AI L06 - Minimax]] and [[AI L08 - Alpha-Beta Pruning]].

b) Name and explain two each of (i) selection, (ii) crossover, (iii) mutation strategies (4 each).

> [!tip]- Answer (draft)
> - **Selection:** *roulette wheel* (probability proportional to fitness); *tournament* (pick $k$ at random, keep the fittest). Also rank, elitism.
> - **Crossover:** *single-point* (swap tails after one cut); *two-point* or *uniform* (each gene from either parent at random). Order crossover for permutations.
> - **Mutation:** *bit flip* (flip each bit with small probability); *swap* (exchange two genes, for permutations). Also random resetting, inversion.
> Check [[AI L11 - Genetic Algorithms]] for the exact names used in lectures.

## Q3: Machine learning (35)

a) (i) Supervised vs unsupervised, with real examples (3). (ii) Define support, confidence and lift with equations, and what each tells you (9).

> [!tip]- Answer (draft)
> (i) **Supervised**: learns from labelled examples to predict a label (spam filtering, house prices). **Unsupervised**: finds structure in unlabelled data (customer segmentation with k-means, market-basket rules).
> (ii) For a rule $X\Rightarrow Y$ over $N$ transactions:
> $$\text{supp}(X)=\frac{\text{count}(X)}{N}\qquad \text{conf}(X\Rightarrow Y)=\frac{\text{supp}(X\cup Y)}{\text{supp}(X)}\qquad \text{lift}(X\Rightarrow Y)=\frac{\text{conf}(X\Rightarrow Y)}{\text{supp}(Y)}$$
> Support: how common an itemset is. Confidence: how often $Y$ appears when $X$ does. Lift: whether they co-occur more than chance ($>1$ positive association, $=1$ independent, $<1$ negative).

b) Sigmoid network, no biases: inputs $x_1=0.2$, $x_2=0.5$; $w_{13}=0.5$, $w_{14}=0.2$, $w_{23}=0.4$, $w_{24}=0.8$, $w_{35}=0.6$, $w_{45}=0.7$. Target $y=0.6$, learning rate 1. Forward pass, backward pass, forward again and report the error. (23)

> [!tip]- Answer (draft, my arithmetic)
> Using the lecture's convention ([[AI L20 - Neural Networks and Computer Vision]]): error = target − output, $\delta_{out}=y(1-y)(t-y)$, $\delta_h=y_h(1-y_h)\,w\,\delta_{out}$, $w_{new}=w+\eta\,\delta_j\,O_i$.
>
> **Forward:** $y_3=\sigma(0.5\cdot0.2+0.4\cdot0.5)=\sigma(0.30)=0.5744$; $y_4=\sigma(0.2\cdot0.2+0.8\cdot0.5)=\sigma(0.44)=0.6083$; $y_5=\sigma(0.6\cdot0.5744+0.7\cdot0.6083)=\sigma(0.7705)=0.6836$. Error $0.6-0.6836=-0.0836$.
>
> **Deltas:** $\delta_5=0.6836(0.3164)(-0.0836)=-0.01809$; $\delta_3=0.5744(0.4256)(0.6)(-0.01809)=-0.00265$; $\delta_4=0.6083(0.3917)(0.7)(-0.01809)=-0.00302$.
>
> **New weights:** $w_{35}=0.6-0.01809\cdot0.5744=0.5896$; $w_{45}=0.7-0.01809\cdot0.6083=0.6890$; $w_{13}=0.5-0.00265\cdot0.2=0.4995$; $w_{23}=0.4-0.00265\cdot0.5=0.3987$; $w_{14}=0.2-0.00302\cdot0.2=0.1994$; $w_{24}=0.8-0.00302\cdot0.5=0.7985$.
>
> **Forward again:** $y_3=0.5743$, $y_4=0.6081$, $y_5=0.6808$. Error **−0.0808** (down from −0.0836).
