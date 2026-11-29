# In-class Quiz 1

22 October 2026 · Attempt 1 of 1

[Brightspace results](https://brightspace.ucd.ie/d2l/lms/quizzing/user/quiz_submissions_attempt.d2l?isprv=&qi=129704&ai=4617726&isInPopup=0&cfql=0&fromQB=0&fromSubmissionsList=1&ou=397691)

The results page displays 10 questions. The original question numbers and answer order are preserved.

## Question 1

As a performance measure for strategies, completeness means that

- A. The strategy will find the complete set of solutions.
- B. The strategy will expand all the nodes in the search space.
- C. The strategy will find a solution provided one exists
- D. The strategy will expand all the children of every node that it visits.

## Question 3

Artificial intelligence has four definitions. Which of the four definitions is considered as the standard model of AI?

- A. Machines that think rationally.
- B. Machines that think humanly.
- C. Machines that act humanly.
- D. Machines that act rationally.

## Question 11

Consider the graph search shown below. Which node violates consistency?

```text
Heuristic values: S = 4, A = 1, B = 3, G = 0

Directed edges and costs:
S -> A   3
S -> B   1
B -> A   1
A -> G   2
B -> G   4
```

- A. Node S
- B. Node A
- C. Node A and Node B
- D. Node B

## Question 15

Consider the 8-tile puzzle with initial state and goal state. Compute the heuristic value of the initial state when the heuristic is defined as the Manhattan distance for each tile.

```text
Initial State   Goal State
4 1 3           1 2 3
5 - 2           4 5 6
8 7 6           7 8 -
```

- A. h(n) = 9
- B. h(n) = 6
- C. h(n) = 8
- D. h(n) = 7

## Question 17

For a heuristic h(n) to be consistent, what inequality must hold for every node n, action a, successor node n', and step cost c(n, a, n')?

- A. h(n) ≥ h(n') + c(n, a, n')
- B. h(n) ≥ h(n') − c(n, a, n')
- C. h(n) ≤ h(n') + c(n, a, n')
- D. h(n) ≥ h(n') − c(n, a, n')

## Question 18

What is the primary difference between Greedy Search and Branch and Bound Search?

- A. Greedy search sorts the entire queue after insertion, whereas branch and bound sorts newly generated paths before insertion.
- B. Greedy search orders paths based on h(n), whereas branch and bound orders paths based on h(n) and g(n).
- C. Greedy search orders paths based on g(n), whereas branch and bound orders paths based on h(n).
- D. Greedy search sorts newly generated paths before insertion, whereas branch and bound sorts the entire queue after insertion.

## Question 22

Which of these search algorithms is most similar to MINIMAX search?

- A. Breadth-First Search
- B. A* Search
- C. Depth-First Search
- D. Greedy Search

## Question 25

How should the child nodes on a maximizing level be arranged to improve the efficiency of alpha-beta pruning?

- A. The last node should be the best move for MAX.
- B. The first node should be the worst move for MAX.
- C. Their evaluation functions should be sorted in increasing order
- D. Their evaluation functions should be sorted in decreasing order

## Question 28

Starting from the initial state, four neighboring states are available. The algorithm randomly generates 3 neighboring states, and selects the state that has the best objective value. Which algorithm is implemented?

- A. Random-Restart Hill-Climbing
- B. Steepest Ascent Hill-Climbing
- C. Stochastic Hill-Climbing
- D. First-Choice Climbing

## Question 29

Suppose we want to maximize the objective function of a state space. The current state value is 10. Suppose the next state has value equal to 5. What is the probability of accepting the next state when simulated annealing is implemented and T = 10 at the current iteration?

- A. P(accept) = e^(−2)
- B. P(accept) = 1
- C. P(accept) = e^(0.5)
- D. P(accept) = e^(−0.5)

## Brightspace answer key

| Question | Correct answer | Selected answer |
| --- | --- | --- |
| 1 | C | A |
| 3 | D | A |
| 11 | D | C |
| 15 | C | D |
| 17 | C | A |
| 18 | D | C |
| 22 | C | A |
| 25 | D | B |
| 28 | B | D |
| 29 | D | C |
