# DS Lab 06

> [!info] Source
> Tasks: [[Lab 06 Tasks.ipynb]]. Official solutions: [[Lab 06 Tasks - Solutions.ipynb]].
> Covers: [[DS L08 - Modelling and Prediction]]

2024 World Happiness Index, by country: `gdp, social_support, health, freedom, generosity, corruption`.

## Task 1

Load `http://mlg.ucd.ie/modules/python/happiness2024.csv`. Show summary statistics, and the top 5 countries per measure.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> df = pd.read_csv("http://mlg.ucd.ie/modules/python/happiness2024.csv", index_col="country")
> print(f"DataFrame has {df.shape[0]} rows, {df.shape[1]} columns")
> display(df.describe())
> for column in df.columns:
>     print(f"Top 5 countries for {column}:")
>     display(df[column].sort_values(ascending=False).head(5).to_frame())
> ```

## Task 2

Calculate correlations between the measures.

> [!success]- Answer (official)
> ```python
> df_c = df.corr()
> display(df_c)
>
> # rank the column pairs
> from itertools import combinations
> rows = []
> for v1, v2 in combinations(df_c.columns, 2):
>     rows.append({"Measure 1": v1, "Measure 2": v2, "Correlation": df_c[v1][v2]})
> pd.DataFrame(rows).sort_values(by="Correlation", ascending=False)
> ```

## Task 3

Simple linear regression with *gdp* as predictor and *health* as target. Scatter with the regression line.

> [!success]- Answer (official)
> ```python
> from sklearn.linear_model import LinearRegression
> import matplotlib.pyplot as plt
>
> x = df[["gdp"]].values
> y = df[["health"]].values
> model = LinearRegression()
> model.fit(x, y)
> print(f"Coefficient: {model.coef_[0][0]:.4f}")
> print(f"Intercept: {model.intercept_[0]:.4f}")
>
> plt.figure(figsize=(8, 5.5))
> plt.scatter(x, y, alpha=0.7)
> m = model.coef_[0]
> b = model.intercept_
> x_min = x.min()
> x_max = x.max()
> plt.plot([x_min, x_max], [m * x_min + b, m * x_max + b], "r", linewidth=2)
> plt.xlabel("GDP per Capita", fontsize=12)
> plt.ylabel("Health (Life Expectancy)", fontsize=12)
> plt.show()
> ```

## Task 4

Repeat with *generosity* as the target, and compare the strength of the two relationships.

> [!success]- Answer (official)
> Same code with `y = df[["generosity"]].values`. Compare the spread of points around the two lines.

> [!warning] Notebook typo
> It says "Task 4" and "Tasks 4 and 5", but it means Tasks 3 and 4.

## Task 5

Multiple linear regression: predictors *gdp, social_support, freedom, corruption*, and target *health*. Apply Z-score normalisation, and compare the coefficients.

> [!success]- Answer (official)
> ```python
> from sklearn.preprocessing import StandardScaler
>
> predictors = ["gdp", "social_support", "freedom", "corruption"]
> X = df[predictors].values
> y = df[["health"]].values
>
> scaler = StandardScaler()
> X_scaled = scaler.fit_transform(X)
>
> model = LinearRegression()
> model.fit(X_scaled, y)
>
> # if features are strongly correlated, coefficients can be unreliable
> # and may not show true feature importance
> for predictor, coef in zip(predictors, model.coef_[0]):
>     print(f"- {predictor}: {coef:.4f}")
> ```

## What to notice

- `.values` gives NumPy arrays. A 2D `y` makes `coef_` 2D, hence `coef_[0][0]`.
- Normalise to **compare** coefficients. Compare with the min-max example in the lecture.
- **Correlated predictors make coefficients unreliable** as importance measures.
