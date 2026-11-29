# DS Lab 05

> [!info] Source
> Tasks: [[Lab 05 Tasks.ipynb]]. Official solutions: [[Lab 05 Tasks - Solutions.ipynb]].
> Covers: [[DS L07 - Data Visualisation]]

Cleaned triathlon data, as in [[DS Lab 04]], plus `AgeCategory` and `Finish`.

## Task 1: Load

Load `http://mlg.ucd.ie/modules/python/triathlon_clean.csv`, indexed by bib number. Show 10 rows.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> import matplotlib
> import matplotlib.pyplot as plt
> df = pd.read_csv("http://mlg.ucd.ie/modules/python/triathlon_clean.csv", index_col="Number")
> df.head(10)
> ```

## Task 2: Visualise

1. Bar charts: athletes per age category, and per province.
2. Pie chart: percentage of athletes by province.
3. Histogram: finish times.
4. Histogram: finish times for **female athletes only**.
5. Scatter plots: Swim vs Cycle, Swim vs Run, Cycle vs Run.

> [!success]- Answer (official, condensed)
> ```python
> # 1. bar: frequency table first
> age_counts = df["AgeCategory"].value_counts()
> ax = age_counts.plot(kind="bar", fontsize=12, color="navy", figsize=(6, 4.5), rot=45)
> plt.xlabel("Age Category", fontsize=12)
> plt.ylabel("Number of Athletes", fontsize=12)
> plt.show()
> # same again with df["Province"].value_counts()
>
> # 2. pie
> province_counts = df["Province"].value_counts()
> ax = province_counts.plot(kind="pie", figsize=(5, 5), fontsize=12, autopct="%.1f%%",
>                           colors=["royalblue", "red", "coral", "darkgreen"])
> ax.set_ylabel(None)
> plt.show()
>
> # 3. histogram
> ax = df["Finish"].hist(bins=10, figsize=(8, 4.5), color="green", grid=False, rwidth=0.9)
> plt.ylabel("Number of Athletes", fontsize=12)
> plt.xlabel("Finish Time (seconds)", fontsize=12)
> plt.show()
>
> # 4. filter first, then histogram
> df2 = df[df["Gender"] == "F"]
> ax = df2["Finish"].hist(bins=10, figsize=(8, 4.5), color="green", grid=False, rwidth=0.9)
>
> # 5. scatter. Repeat for (Swim, Run) and (Cycle, Run)
> ax = df.plot(kind="scatter", figsize=(8, 5), color="darkblue", s=40, fontsize=12,
>              x="Swim", y="Cycle")
> plt.xlabel("Swimming Segment (seconds)", fontsize=12)
> plt.ylabel("Cycling Segment (seconds)", fontsize=12)
> plt.show()
> ```

## What to notice

- `value_counts()` then `.plot()` is the standard pattern.
- `rot=45` tilts long labels.
- `ax.set_ylabel(None)` removes the column name pandas puts on a pie chart.
- A mean or `value_counts` on a filtered frame works the same as on the original.
