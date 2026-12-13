# DS Lab 09

> [!info] Source
> Tasks: [[Lab 09 Tasks.ipynb]]. Official solutions: [[Lab 09 Tasks - Solutions.ipynb]]. Data: [[stock-meta.csv]] and [[stock-amazon.csv]]. Covers: [[DS L11 - Time Series Analysis]].

Analyse Meta and Amazon stock prices from 4 January 2021 to 29 June 2022.

## Task 1: Load both time series

Load `stock-meta.csv` and `stock-amazon.csv` into separate DataFrames. Dates are day/month/year. Check the date range of each.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> import matplotlib.pylab as plt
>
> df_meta = pd.read_csv("stock-meta.csv", index_col="date", parse_dates=True, date_format="%d/%m/%Y")
> df_amazon = pd.read_csv("stock-amazon.csv", index_col="date", parse_dates=True, date_format="%d/%m/%Y")
>
> print(f"Meta date range: {df_meta.index.min().date()} to {df_meta.index.max().date()}")
> print(f"Amazon date range: {df_amazon.index.min().date()} to {df_amazon.index.max().date()}")
> ```

## Task 2: Extract 2021 closing prices

From each DataFrame, take only the **close** prices for 2021, giving two Series.

> [!success]- Answer (official)
> ```python
> meta_2021 = df_meta.loc["2021"]["close"]
> amazon_2021 = df_amazon.loc["2021"]["close"]
> ```
> Partial string indexing on a `DatetimeIndex`: `.loc["2021"]` selects the whole year.

## Task 3: Combine the series

One DataFrame with a Meta column and an Amazon column.

> [!success]- Answer (official)
> ```python
> df_combined = pd.DataFrame({"Meta": meta_2021, "Amazon": amazon_2021})
> ```

## Task 4: Plot 7-day rolling means

> [!success]- Answer (official)
> ```python
> df_rm = df_combined.rolling(7).mean()
> df_rm.plot(figsize=(11, 5.5), fontsize=12, zorder=3)
> plt.xlabel("Date"); plt.ylabel("Close Price ($)")
> plt.title("7-Day Rolling Mean of Stock Prices")
> plt.grid(axis="y")
> plt.show()
> ```
> The first 6 values are NaN: the window isn't full yet.

## Task 5: Resample monthly

Resample Task 3's DataFrame to monthly windows and plot it.

> [!success]- Answer (official)
> ```python
> df_monthly = df_combined.resample("ME").mean()
> df_monthly.plot(figsize=(11, 5.5), fontsize=12, lw=2, zorder=3)
> plt.title("Monthly Average Stock Prices")
> plt.xlabel("Month"); plt.ylabel("Close Price ($)")
> plt.grid(axis="y")
> plt.show()
> ```
> `"ME"` is month-end frequency; averaging the daily values gives one point per month.

## Check yourself

- [ ] Why is `date_format="%d/%m/%Y"` necessary?
- [ ] Confirm both 2021 series have aligned trading dates.
- [ ] Explain the missing values at the start of the rolling mean.
- [ ] Compare monthly `mean()` with monthly `last()`.
- [ ] Why should the raw prices of two firms not automatically be interpreted as company value?
