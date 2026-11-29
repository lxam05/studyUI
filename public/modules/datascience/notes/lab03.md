# DS Lab 03

> [!info] Source
> Tasks: [[Lab 03 Tasks.ipynb]]. Official solutions: [[Lab 03 Tasks - Solutions.ipynb]].
> Covers: [[DS L05 - Pandas Fundamentals]]

Paris 2024 Olympics data, `olympics2024.csv`: `ISO, Country, Gold, Silver, Bronze, Population`.

## Task 1

Load indexed by ISO. Check rows and column names. Show the first 15 rows, and the top 10 by gold.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> olympics_df = pd.read_csv("olympics2024.csv", index_col="ISO")
> print(olympics_df.shape[0], olympics_df.shape[1])
> print(list(olympics_df.columns))
> olympics_df.head(15)
> olympics_df.sort_values(by="Gold", ascending=False).head(10)
> ```

## Task 2

Create a `Total` column, and show the top 10. Then show countries with: (1) 20+ gold, (2) 25+ total, (3) only bronze.

> [!success]- Answer (official)
> ```python
> olympics_df["Total"] = olympics_df["Gold"] + olympics_df["Silver"] + olympics_df["Bronze"]
> olympics_df.sort_values(by="Total", ascending=False).head(10)
>
> olympics_df.loc[olympics_df["Gold"] >= 20]
> olympics_df.loc[olympics_df["Total"] >= 25]
> olympics_df.loc[
>     (olympics_df["Gold"] == 0) &
>     (olympics_df["Silver"] == 0) &
>     (olympics_df["Bronze"] > 0)
> ]
> ```

## Task 3

`WeightedTotal` with Gold=3, Silver=2, Bronze=1. Show the top 10.

> [!success]- Answer (official)
> ```python
> GOLD_WEIGHT, SILVER_WEIGHT, BRONZE_WEIGHT = 3, 2, 1
> olympics_df["WeightedTotal"] = (
>     GOLD_WEIGHT * olympics_df["Gold"] +
>     SILVER_WEIGHT * olympics_df["Silver"] +
>     BRONZE_WEIGHT * olympics_df["Bronze"]
> )
> olympics_df.sort_values(by="WeightedTotal", ascending=False).head(10)
> ```

## Task 4

`TotalPerPop`: medals per million population. Show the top 20.

> [!success]- Answer (official)
> ```python
> population_millions = olympics_df["Population"] / 1000000
> olympics_df["TotalPerPop"] = olympics_df["Total"] / population_millions
> olympics_df.sort_values(by="TotalPerPop", ascending=False).head(20)
> ```

## What to notice

- Arithmetic on columns applies element by element.
- Sort plus `head(n)` is the Top-N pattern.
- Per-capita reorders rankings, since small countries rise. This is why metric choice matters.
