# DS Lab 02

> [!info] Source
> Tasks: [[Lab 02 Tasks.ipynb]]. Official solutions: [[Lab 02 Tasks - Solutions.ipynb]]. Data: [[restaurants.csv]].
> Covers: [[DS L04 - Data Preparation]]. Directly relevant to Task 1 of the [[DS Sample Exam]].

Clean a noisy restaurant dataset using only the standard library. Features: `restaurant_id, restaurant_name, city, cuisine, has_delivery, has_online_booking, star_rating`.

## Task 1: Load

Load with `csv`, report rows and features, and show a name, cuisine and city table.

> [!success]- Answer (official, condensed)
> ```python
> import csv, json, pickle
> restaurants = []
> with open("restaurants.csv", "r", encoding="utf-8", newline="") as fin:
>     for row in csv.DictReader(fin):
>         restaurants.append(row)
> feature_names = list(restaurants[0].keys())
> print(f"Rows: {len(restaurants)}, Features: {len(feature_names)}")
> for row in restaurants:
>     print(f"{row['restaurant_name']:<25} {row['cuisine']:<15} {row['city']}")
> ```

## Task 2: Missing values

Report missing values per feature, and remove rows containing any.

> [!success]- Answer (official, condensed)
> ```python
> # treat blank entries AND unknown markers as missing
> missing_markers = {"", "???"}
>
> for feature in feature_names:
>     missing_count = 0
>     for row in restaurants:
>         if row[feature].strip() in missing_markers:
>             missing_count += 1
>     print(f"  {feature:<22} {missing_count}")
>
> clean_restaurants = []
> for row in restaurants:
>     has_missing = False
>     for f in feature_names:
>         if row[f].strip() in missing_markers:
>             has_missing = True
>             break
>     if not has_missing:
>         clean_restaurants.append(row.copy())
> ```

## Task 3: Irregular cardinality

Check unique values in each feature (not id or name), and fix any issues.

> [!success]- Answer (official, condensed)
> ```python
> # check
> for feature in features_to_check:
>     values = set(row[feature] for row in clean_restaurants)
>     print(feature, sorted(values))
>
> for row in clean_restaurants:
>     row["city"] = row["city"].strip().title()   # case only
>
> # misspellings and inconsistent capitalisation
> cuisine_map = {"italien": "Italian", "itallian": "Italian",
>                "vegeterian": "Vegetarian", "japenese": "Japanese",
>                "sea food": "Seafood", "indain": "Indian", "tappas": "Tapas"}
> for row in clean_restaurants:
>     normalized = row["cuisine"].strip().lower()
>     row["cuisine"] = cuisine_map.get(normalized, normalized.title())
>
> # many spellings of true and false
> boolean_map = {"yes": True, "y": True, "1": True, "true": True,
>                "no": False, "n": False, "0": False, "false": False}
> for row in clean_restaurants:
>     for f in ("has_delivery", "has_online_booking"):
>         normalized = row[f].strip().lower()
>         row[f] = boolean_map.get(normalized, row[f])
>
> # star symbols and digits
> star_map = {"★": 1, "★★": 2, "★★★": 3, "★★★★": 4, "★★★★★": 5}
> for row in clean_restaurants:
>     value = row["star_rating"].strip()
>     if value in star_map:
>         row["star_rating"] = star_map[value]
>     else:
>         try:
>             row["star_rating"] = int(value)
>         except ValueError:
>             row["star_rating"] = None
> ```
> Finally, re-check the unique values to confirm nothing remains. The official solution has separate loops for the two boolean columns. I merged them here.

## Task 4: Export

Show the cleaned table, and export as JSON and pickle.

> [!success]- Answer (official, condensed)
> ```python
> with open("restaurants_clean.json", "w", encoding="utf-8") as fout:
>     json.dump(clean_restaurants, fout, indent=2)
>
> with open("restaurants_clean.pkl", "wb") as fout:   # note "wb"
>     pickle.dump(clean_restaurants, fout)
> ```

## What to notice

- **`dict.get(key, default)`** is the core trick: map known errors, and pass the rest through.
- **Missing data isn't always blank:** `???` counts too.
- Normalise (`strip`, `lower`) **before** mapping, so the map stays small.
- Pickle is binary, so the file must be opened in `"wb"`.
