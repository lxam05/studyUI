# DS Sample Exam

> [!info] Source
> [[COMP30760 - Sample Exam Autumn 202627.pdf]]. Worth **60%** of the module in its real form.

## Exam rules

- **Friday 11 December, 16:30-18:30**, CS building B002/B003. Bring a laptop with Python installed. See [[COMP30760 - Exam Autumn 202627 - Overview.pdf]].
- Topics: any lecture or lab, **except web APIs and HTML scraping**.
- Three tasks, equal marks, one Jupyter notebook using the provided template.
- **2 hours.** Use Markdown cells to briefly explain your work.
- **Open book:** module material and internet resources are allowed.
- **Web-based Jupyter only.** No VSCode or Colab.
- **No generative AI**, code assistants or LLMs.
- No collaboration. Plagiarism checked.

Data: Irish car sales, tab-separated, with `date, make, model, year, transmission, fuel_type, mileage, region, sale_amount`.

> [!warning] These are drafts, and have not been run
> There's no official solution for this sample on Brightspace. The code below follows the labs' style, but I haven't run it against the dataset. Run it yourself, since the real values and any dirty labels will decide what's needed. Attempt the tasks first, and time yourself.

## Task 1: Data Preparation

**a)** Download and load `http://mlg.ucd.ie/modules/python/sample/cars.tsv`.
**b)** Report the percentage of rows with missing values and remove them.
**c)** Examine features with irregular cardinality, and fix them. For each, report unique values before and after.

> [!tip]- Draft (not official, not run)
> ```python
> import pandas as pd
> df = pd.read_csv("http://mlg.ucd.ie/modules/python/sample/cars.tsv", sep="\t")
>
> # b)
> pct = df.isna().any(axis=1).mean() * 100
> print(f"{pct:.2f}% of rows have missing values")
> df = df.dropna()
>
> # c) look for variant spellings and casing
> for col in ["make", "model", "transmission", "fuel_type", "region"]:
>     print(col, df[col].nunique())
>     print(df[col].value_counts())
>
> # e.g. normalise text. Inspect value_counts first and fix what is actually there
> before = df["make"].nunique()
> df["make"] = df["make"].str.strip().str.title()
> print("make:", before, "->", df["make"].nunique())
> ```
> See [[DS L04 - Data Preparation]] for irregular cardinality.

## Task 2: Feature Exploration

**a)** Plot how total sale amount relates to region.
**b)** Investigate model vs transmission, for the 10 most sold models.
**c)** Derive car age at time of sale. Plot it, and discuss trends.

> [!tip]- Draft (not official, not run)
> ```python
> # a)
> df.groupby("region")["sale_amount"].sum().sort_values().plot(kind="barh")
>
> # b)
> top10 = df["model"].value_counts().head(10).index
> sub = df[df["model"].isin(top10)]
> pd.crosstab(sub["model"], sub["transmission"]).plot(kind="bar", stacked=True)
>
> # c)
> df["date"] = pd.to_datetime(df["date"])
> df["age"] = df["date"].dt.year - df["year"]
> df["age"].plot(kind="hist", bins=20)
> ```

## Task 3: Time Series Analysis

**a)** Keep only Leinster or Munster. Report the percentage retained and sales per region.
**b)** Monthly sales per fuel type, all three on one figure.
**c)** 3-month rolling average per fuel type, on one figure, and discuss.

> [!tip]- Draft (not official, not run)
> ```python
> # a)
> filtered = df[df["region"].isin(["Leinster", "Munster"])]
> print(f"{len(filtered) / len(df) * 100:.2f}% retained")
> print(filtered["region"].value_counts())
>
> # b)
> monthly = (filtered.set_index("date")
>            .groupby("fuel_type")
>            .resample("ME")
>            .size()
>            .unstack(level=0))
> monthly.plot()
>
> # c)
> monthly.rolling(window=3).mean().plot()
> ```
> Time series is Week 11's lecture, whose slides aren't on Brightspace yet. Check `resample` against those when they arrive.

## Revision map

| Task | Revise |
|---|---|
| 1 | [[DS L04 - Data Preparation]], [[DS Lab 02]] |
| 2 | [[DS L06 - More Advanced Pandas]], [[DS L07 - Data Visualisation]], [[DS Lab 04]], [[DS Lab 05]] |
| 3 | [[DS L05 - Pandas Fundamentals]], [[DS L06 - More Advanced Pandas]] |
