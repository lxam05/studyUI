# Mock B

Choose one answer per question. Six questions, one point each.

## Question 1

A GA encodes an itinerary as a permutation of four stops. Two parents are A B C D and C D A B. A child takes the first two stops from parent 1 and the last two from parent 2. Which diagnosis follows?

- [ ] The child visits every stop because both parents do.
- [ ] The child has six stops and must be shortened.
- [ ] The child repeats A and B, so it needs repair or a permutation-preserving crossover.
- [ ] The child is valid whenever the route returns to its start.

## Question 2

A STRIPS robot starts with {At(A), ParcelAt(A), HandEmpty}. Pick(A) requires all three facts, adds Holding and deletes ParcelAt(A) and HandEmpty. Move(A,B) requires At(A), adds At(B) and deletes At(A). Drop(B) requires At(B) and Holding, adds ParcelAt(B) and HandEmpty and deletes Holding. Which sequence achieves ParcelAt(B)?

- [ ] Pick(A), Move(A,B), Drop(B)
- [ ] Move(A,B), Pick(A), Drop(B)
- [ ] Pick(A), Drop(B), Move(A,B)
- [ ] Move(A,B), Drop(B)

## Question 3

Apriori has found **all** frequent pairs over A, B, C and D. They are AB, AC, AD and BD. Which triple survives subset pruning and must have its support counted?

- [ ] ABC
- [ ] ACD
- [ ] BCD
- [ ] ABD

## Question 4

A decision-tree node contains four Yes and four No examples. A split sends three Yes and one No left, and one Yes and three No right. Use base-2 entropy and take H(3/4,1/4) = 0.811. What is the information gain?

- [ ] 0.811 bits
- [ ] 0.189 bits
- [ ] 1.000 bits
- [ ] 0.378 bits

## Question 5

For a query, a two-class Naive Bayes model gives P(x | A)=0.30 and P(x | B)=0.10. The priors are P(A)=0.20 and P(B)=0.80. What is P(A | x), to two decimal places?

- [ ] 0.06
- [ ] 0.75
- [ ] 0.43
- [ ] 0.57

## Question 6

A distance-weighted 3-NN classifier uses weight 1/d. The three nearest training examples have (distance, class) pairs (1, Red), (3, Blue), and (4, Blue). What do the ordinary majority vote and the weighted vote predict, respectively?

- [ ] Blue, Red
- [ ] Blue, Blue
- [ ] Red, Blue
- [ ] Red, Red

[[Quiz 2 worked answers#Mock B|Mark this mock]]
