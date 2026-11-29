# Quiz 2 worked answers

Letters A–D follow the choices from top to bottom. Score one point per correct answer. Each mock is worth six points.

## Original mock

1. **D · 67.5.** In binary, 11001 represents 16 + 8 + 1 = 25. Its fitness is (25² + 2 × 25)/10 = 675/10.
2. **A · 0.78.** Excluding the point itself, the only same-cluster neighbour is (1.5, 2), so the mean within-cluster distance is a = √1.25 ≈ 1.118. The other cluster has five points. Their mean distance from (1,1) is b = (√13 + √52 + √22.25 + √28.25 + √18.5)/5 ≈ 5.030. The silhouette is (b − a)/max(a,b) ≈ 0.778.
3. **D · {Bacon, Eggs}.** Transactions 1 and 6 contain both items, giving support 2/6 = 1/3. Meeting the minimum exactly qualifies. Each other listed pair appears once, giving support 1/6. The confidence threshold applies when evaluating a directional rule.
4. **A · 0.67.** The hidden weighted inputs are 0.35 × 0.2 + 0.7 × 0.2 = 0.21 and 0.35 × 0.3 + 0.7 × 0.3 = 0.315. Applying the sigmoid gives approximately 0.5523 and 0.5781. The output is σ(0.3 × 0.5523 + 0.9 × 0.5781) ≈ 0.665.
5. **D is the intended expression.** Among the nine Yes cases, the four feature counts are 2, 6, 2 and 3. Multiply their class-conditional proportions by 9/14 to get the Yes score, about 0.00705. The screenshot calls this the posterior. Strictly, all four choices omit normalisation. The No score is (3/5)(1/5)(2/5)(3/5)(5/14) ≈ 0.01029. The normalised Yes posterior is 0.00705/(0.00705 + 0.01029) ≈ **0.407**.
6. **D · IDs 1, 2, 3; Yes.** The squared distances in ID order are 1+49+1=51, 16+4+25=45, 4+4+1=9, and 9+36+36=81. Square roots preserve their order. The nearest three are 3 (Yes), 2 (No), and 1 (Yes).

## Mock A

1. **B · B and B.** The fitness total is 10, so the cumulative cutoffs are 0.2, 0.7, 0.8 and 1. Both draws fall in B’s interval. Replacement allows the second selection to pick B again.
2. **D · 2 and 9.** The initial decision boundary is halfway between 1 and 8, at 4.5. The first cluster gets {0,2,4}, with mean 2. The second gets {7,11}, with mean 9.
3. **A · Bun → Tea.** All three bun baskets contain tea. Support is 3/6 and confidence is 3/3. Reversing the rule keeps support at 3/6 but drops confidence to 3/5. The other two rules fall below minimum support.
4. **C · 0.2.** The weighted sum before bias is −0.8 + 2 × 0.3 = −0.2. A sigmoid reaches 0.5 at input zero. Adding 0.2 reaches the inclusive threshold exactly.
5. **B · 1/12.** Add one to each of the four category counts. The school count becomes 1 and the total becomes 8 + 4 = 12.
6. **D · B, A.** In ID order the squared Euclidean distances are 9, 8, 16 and 18, so B wins. The Manhattan distances are 3, 4, 4 and 6, so A wins.

## Mock B

1. **C · Repair or change crossover.** Concatenating A B with A B gives A B A B. Stops C and D disappear. A valid itinerary must include each exactly once.
2. **A · Pick, move, drop.** Pick gives the robot Holding while it is at A. Moving changes its location to B and preserves Holding. Both preconditions for Drop(B) now hold, so the final action adds the goal ParcelAt(B).
3. **D · ABD.** Its pairs AB, AD and BD are all frequent. ABC lacks frequent BC, and both ACD and BCD lack frequent CD. Passing this test makes ABD a candidate. Its own support still needs counting.
4. **B · 0.189 bits.** The balanced parent has entropy 1. Each child accounts for half the examples, and both have entropy 0.811. Subtract the weighted child entropy from the parent entropy to get 1 − (0.5 × 0.811 + 0.5 × 0.811) = 0.189.
5. **C · 0.43.** The class scores are 0.30 × 0.20 = 0.06 and 0.10 × 0.80 = 0.08. Normalising gives P(A | x) = 0.06/0.14 ≈ 0.429.
6. **A · Blue, Red.** Ordinary voting gives Blue two votes to Red’s one. Weighting by inverse distance gives Red 1 and Blue 1/3 + 1/4 = 7/12.

## Mock C

1. **D · At most 7.** The copied route guarantees a route of length 7. An offspring could improve on 7, while other offspring could raise the mean.
2. **B · 10.** The first cluster contributes (0−2)² + (2−2)² + (4−2)² = 8. The second contributes (9−10)² + (11−10)² = 2. Add the two contributions.
3. **A · Lift 0.75.** Milk appears in 12/20 = 60% of coffee baskets and 80/100 = 80% of all baskets. Lift divides the conditional rate by the baseline, giving 0.60/0.80 = 0.75.
4. **C · Increase h₁.** Increasing h₁ adds 0.5 × 0.10 = 0.05 to the output neuron's input. Increasing h₂ would subtract 0.08. The sigmoid is increasing, so the sign of that change tells you the direction of the output change.
5. **B · Select on validation, evaluate on test.** Validation performance selects k=3. Keeping the test examples out of this choice lets them measure performance on data unused for model selection.
6. **D · Stay, 4/5.** Follow Wind=High and then Tide=High. That leaf contains five cases, four labelled Stay. Pooling the two tide leaves would include cases that followed a different path.
