# DS Lab 09

> [!info] Source
> Tasks: [[Lab 09 Tasks.ipynb]]. Data: [[stock-meta.csv]] and [[stock-amazon.csv]]. Covers: [[DS L11 - Time Series Analysis]].

> [!warning] Answers are draft, not official
> Brightspace provides the task notebook but no solutions. Run these cells and compare the plots before relying on them.

Analyse Meta and Amazon stock prices from 4 January 2021 to 29 June 2022.

## Task 1: Load both time series

Dates use day/month/year. Parse `date`, make it the index and sort it.

> [!tip]- Draft
> ```python
> import pandas as pd
> import matplotlib.pyplot as plt
>
> meta = pd.read_csv(
>     "stock-meta.csv",
>     parse_dates=["date"],
>     index_col="date",
>     dayfirst=True
> ).sort_index()
>
> amazon = pd.read_csv(
>     "stock-amazon.csv",
>     parse_dates=["date"],
>     index_col="date",
>     dayfirst=True
> ).sort_index()
>
> print(f"Meta: {meta.index.min().date()} to {meta.index.max().date()}")
> print(f"Amazon: {amazon.index.min().date()} to {amazon.index.max().date()}")
> ```

Both should report 2021-01-04 to 2022-06-29.

## Task 2: Extract 2021 closing prices

> [!tip]- Draft
> ```python
> meta_2021 = meta.loc["2021", "close"]
> amazon_2021 = amazon.loc["2021", "close"]
>
> display(meta_2021.head())
> display(amazon_2021.head())
> ```

## Task 3: Combine the series

> [!tip]- Draft
> ```python
> stocks_2021 = pd.concat(
>     [meta_2021.rename("Meta"), amazon_2021.rename("Amazon")],
>     axis=1
> )
> stocks_2021.head()
> ```

`concat(..., axis=1)` aligns both series by date. Check for missing values with `stocks_2021.isna().sum()`.

## Task 4: Plot 7-day rolling means

> [!tip]- Draft
> ```python
> rolling_7 = stocks_2021.rolling(7).mean()
>
> ax = rolling_7.plot(figsize=(11, 5))
> ax.set_xlabel("Date")
> ax.set_ylabel("Closing Price (USD)")
> ax.set_title("Meta and Amazon: 7-day Rolling Mean (2021)")
> plt.show()
> ```

The first six rows are `NaN`: seven observations are needed for the first mean.

## Task 5: Resample monthly

The task does not state the aggregation. A monthly **mean closing price** is a defensible choice; label it clearly.

> [!tip]- Draft
> ```python
> monthly = stocks_2021.resample("ME").mean()
>
> ax = monthly.plot(marker="o", figsize=(11, 5))
> ax.set_xlabel("Month")
> ax.set_ylabel("Mean Closing Price (USD)")
> ax.set_title("Meta and Amazon: Monthly Mean Closing Prices (2021)")
> plt.show()
> ```

> [!question] Alternative interpretation
> If the intention is one representative market value per month rather than an average, use `.resample("ME").last()` and explain the choice.

## Check yourself

- [ ] Why is `dayfirst=True` necessary?
- [ ] Confirm both 2021 series have aligned trading dates.
- [ ] Explain the missing values at the start of the rolling mean.
- [ ] Compare monthly `mean()` with monthly `last()`.
- [ ] Why should the raw prices of two firms not automatically be interpreted as company value?
