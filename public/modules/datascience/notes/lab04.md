# DS Lab 04

> [!info] Source
> Tasks: [[Lab 04 Tasks.ipynb]]. Official solutions: [[Lab 04 Tasks - Solutions.ipynb]].
> Covers: [[DS L06 - More Advanced Pandas]]

Irish triathlon data: `Number, Place, Age, Gender, Province, Swim, T1, Cycle, T2, Run` (times in seconds).

> [!warning] Notebook typo
> The feature list says T1 goes "from cycling to swimming", and T2 from "swimming to running". By event order, T1 is swim to cycle, and T2 is cycle to run. It doesn't affect the code.

## Task 1: Load and prepare

Load from `http://mlg.ucd.ie/modules/python/triathlon.csv`, indexed by bib number. Show 20 rows. Count missing per column, then remove rows with missing values, and report how many remain. Add `Finish` as the sum of segments. Show the 10 fastest.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> df = pd.read_csv("http://mlg.ucd.ie/modules/python/triathlon.csv", index_col="Number")
> df.head(20)
>
> df.isna().sum()
> print(f"Original data contains {len(df)} rows")
> df = df.dropna()
> print(f"Data now contains {len(df)} rows")
>
> df["Finish"] = df["Swim"] + df["T1"] + df["Cycle"] + df["T2"] + df["Run"]
> df.sort_values(by="Finish").head(10)
> ```

## Task 2: Initial analysis

Mean and slowest finish. Longest segment on average. Athletes per gender and per province. Gender per province.

> [!success]- Answer (official)
> ```python
> print(f"Mean finish time = {df['Finish'].mean():.2f}")
> print(f"Slowest finish time = {df['Finish'].max():.2f}")
>
> segment_means = df[["Swim", "Cycle", "Run"]].mean()
> longest_segment = segment_means.idxmax()
> print(f"{longest_segment} took longest ({segment_means[longest_segment]:.2f} seconds)")
>
> df["Gender"].value_counts()
> df["Province"].value_counts()
> pd.crosstab(df["Province"], df["Gender"])
> ```

## Task 3: Further analysis

Create `AgeCategory` (16-19, 20-29, 30-39, 40-49, 50-65). Count per category, and by gender. Average place per province. Average segment times per category.

> [!success]- Answer (official)
> ```python
> bins = [16, 20, 30, 40, 50, 65]
> # right=False excludes the rightmost edge from each bin
> df["AgeCategory"] = pd.cut(df["Age"], bins=bins, right=False)
>
> df["AgeCategory"].value_counts()
> pd.crosstab(df["AgeCategory"], df["Gender"])
>
> df.groupby("Province")["Place"].mean()
>
> # observed=False keeps all possible categories in the result
> groups = df.groupby("AgeCategory", observed=False)
> groups[["Swim", "Cycle", "Run"]].mean()
> ```

## What to notice

- **`right=False`** gives `[20, 30)`, so age 20 is in 20-29 and not 19-20. This is the mirror of the lecture's default `(left, right]`.
- **Edge case:** with `bins` ending at 65 and `right=False`, an athlete aged exactly 65 falls outside every bin and becomes `NaN`. The official solution doesn't deal with this, so check the data has none.
- **`idxmax()`** returns the label of the maximum, not its value.
- `isna()` and `isnull()` do the same thing.
