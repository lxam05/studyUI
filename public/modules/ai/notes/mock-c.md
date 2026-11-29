# Mock C

Choose one answer per question. Six questions, one point each.

## Question 1

A GA minimises route length. Five routes have lengths 7, 9, 11, 14 and 20. Elitism copies the single best route unchanged into the next generation. All other slots are filled with offspring. Which result is guaranteed?

- [ ] The new mean length is at most 12.2.
- [ ] Every offspring has length at most 20.
- [ ] The shortest route in the new generation has length exactly 7.
- [ ] The shortest route in the new generation has length at most 7.

## Question 2

A one-dimensional clustering has C₁={0,2,4} and C₂={9,11}, with centroids 2 and 10. What is the total within-cluster sum of squares (WCSS)?

- [ ] 6
- [ ] 10
- [ ] 8
- [ ] 100

## Question 3

A shop has 100 baskets. Milk appears in 80, coffee in 20, and both appear in 12. Which interpretation of Coffee → Milk is correct?

- [ ] Lift is 0.75. Coffee buyers purchase milk less often than shoppers overall.
- [ ] Lift is 1.33. Coffee buyers purchase milk more often than shoppers overall.
- [ ] Lift is 0.60. The baseline is the proportion of baskets containing coffee.
- [ ] Lift is 0.12. The rule’s lift equals its support.

## Question 4

A network uses h₁=σ(2x₁−x₂) and h₂=σ(x₁+x₂), followed by y=σ(0.5h₁−0.8h₂). Here σ is the sigmoid. For a fixed input, you may increase exactly one hidden activation by 0.10, staying within its range. Which change increases y?

- [ ] Increase h₂, because its weight has larger magnitude.
- [ ] Increase either activation, because sigmoid outputs are positive.
- [ ] Increase h₁, because the output neuron's weighted input rises by 0.05.
- [ ] Increase neither, because a sigmoid output is fixed once the weights are set.

## Question 5

A student compares k=1, 3 and 5 for kNN. Training accuracy is highest at k=1, validation accuracy is highest at k=3, and a separate test set is still untouched. Which procedure gives a held-out estimate for the selected model?

- [ ] Choose k=1 from training accuracy and report its training accuracy.
- [ ] Choose k=3 from validation accuracy and evaluate it once on the test set.
- [ ] Run all three on the test set and report the highest test accuracy.
- [ ] Choose k=3 and report its validation accuracy as the independent test result.

## Question 6

An ID3 classifier splits first on Wind. If Wind=Low it predicts Go. If Wind=High it then splits on Tide. In that branch, the High-tide leaf had 1 Go and 4 Stay training cases, and the Low-tide leaf had 3 Go and 0 Stay. For Wind=High and Tide=High, what class and empirical leaf probability does the tree assign to its prediction?

- [ ] Go, 4/8
- [ ] Stay, 4/8
- [ ] Go, 1/5
- [ ] Stay, 4/5

[[Quiz 2 worked answers#Mock C|Mark this mock]]
