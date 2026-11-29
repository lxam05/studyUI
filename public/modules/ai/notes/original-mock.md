# COMP30030 · Original mock

Choose one answer per question. Each question is worth one point.

## Question 1

Consider the application of a genetic algorithm to the task of finding the maximum value for the function $f(x)$ given below, where the parameter x takes integer values between 1 and 35.

$$f(x)=\frac{x^2+2x}{10}$$

Assume the initial population is given by P where:

P = { 01101, 11001, 10010, 11110 }

Calculate the *fitness value* of chromosome 11001.

- [ ] 36
- [ ] 19.5
- [ ] 96
- [x] 67.5

## Question 2

The following instance set below has the following cluster memberships after k-means clustering for $K=2$. Calculate the *silhouette width* of the datapoint instance 1, i.e. (1.00, 1.00) based on the Euclidean distance metric.

| Instance | X | Y | Cluster |
|---|---:|---:|---:|
| 1 | 1.00 | 1.00 | 1 |
| 2 | 1.50 | 2.00 | 1 |
| 3 | 3.00 | 4.00 | 2 |
| 4 | 5.00 | 7.00 | 2 |
| 5 | 3.50 | 5.00 | 2 |
| 6 | 4.50 | 5.00 | 2 |
| 7 | 3.50 | 4.50 | 2 |

- [x] $s(1)=0.78$
- [ ] $s(1)=0.75$
- [ ] $s(1)=0.72$
- [ ] $s(1)=0.81$

## Question 3

Consider the following transaction records. The Apriori algorithm was applied with support threshold $s=\frac13$ and confidence threshold $c=\frac35$. Which of the following is a frequent item-set for $k=2$?

*Replacement records for this mock.*

| Transaction | Items purchased |
|---|---|
| 1 | Bacon, Eggs |
| 2 | Sausages, Ketchup |
| 3 | Bacon, Ketchup |
| 4 | Sausages, Eggs |
| 5 | Ketchup, Eggs |
| 6 | Bacon, Eggs, Toast |

- [ ] {Bacon, Ketchup}
- [ ] {Sausages, Eggs}
- [ ] {Ketchup, Eggs}
- [x] {Bacon, Eggs}

## Question 4

Consider the diagram shown below. Assuming that neurons have a sigmoid activation function $f(x)=1/(1+e^{-x})$, perform a forward pass on the network and report for the value of $y_5$.

```mermaid
flowchart LR
  X1["x₁ = 0.35"] -->|"w₁,₁ = 0.2"| H1(("h₁ · y₃"))
  X1 -->|"w₁,₂ = 0.3"| H2(("h₂ · y₄"))
  X2["x₂ = 0.7"] -->|"w₂,₁ = 0.2"| H1
  X2 -->|"w₂,₂ = 0.3"| H2
  H1 -->|"w₁,₃ = 0.3"| O(("O₃ · y₅"))
  H2 -->|"w₂,₃ = 0.9"| O
```

- [ ] $y_5=0.67$
- [ ] $y_5=0.69$
- [ ] $y_5=0.58$
- [ ] $y_5=0.55$

## Question 5

Consider the following frequency tables to classify whether a person will play golf or not. Which of the following expressions provides the posterior probability that a person will play golf given that the outlook is **rainy**, the humidity is **normal**, the temperature is **hot**, and it is **windy**?

| Feature | Value | Play Golf · Yes | Play Golf · No |
|---|---|---:|---:|
| Outlook | Sunny | 3 | 2 |
| | Overcast | 4 | 0 |
| | Rainy | 2 | 3 |
| Humidity | High | 3 | 4 |
| | Normal | 6 | 1 |
| Temp. | Hot | 2 | 2 |
| | Mild | 4 | 2 |
| | Cool | 3 | 1 |
| Windy | False | 6 | 2 |
| | True | 3 | 3 |

- [ ] $\frac5{14}\times\frac7{14}\times\frac4{14}\times\frac6{14}\times\frac9{14}$
- [ ] $\frac25\times\frac67\times\frac24\times\frac36\times\frac9{14}$
- [ ] $\frac2{14}\times\frac6{14}\times\frac2{14}\times\frac3{14}\times\frac9{14}$
- [x] $\frac29\times\frac69\times\frac29\times\frac39\times\frac9{14}$

## Question 6

The table below lists a dataset that predicts *"is it a good day to go surfing?"*

| ID | WAVE SIZE (FT) | WAVE PERIOD (SEC) | WIND SPEED (MPH) | GOOD SURF |
|---|---:|---:|---:|---|
| 1 | 6 | 15 | 5 | yes |
| 2 | 1 | 6 | 9 | no |
| 3 | 7 | 10 | 3 | yes |
| 4 | 2 | 2 | 10 | no |

Using the Euclidean distance metric, identify the ID numbers of the **3** nearest neighbours and the predicted class for the following query instance:

| WAVE SIZE (FT) | WAVE PERIOD (SEC) | WIND SPEED (MPH) |
|---:|---:|---:|
| 5 | 8 | 4 |

- [ ] IDs 1, 2, 4; Output is "no"
- [ ] IDs 1, 3, 4; Output is "yes"
- [ ] IDs 2, 3, 4; Output is "no"
- [x] IDs 1, 2, 3; Output is "yes"

[[Quiz 2 worked answers#Original mock|Mark this mock]]
