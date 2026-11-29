# DS Lab 08

> [!info] Source
> Tasks: [[Lab 08 Tasks.ipynb]]. Covers: [[DS L10 - Text Mining]]

> [!warning] Answers not official, not run
> Lab 08's solutions aren't on Brightspace yet. These drafts follow [[DS Lab 07]]'s style, but haven't been run. Replace them with the official notebook when it's posted, and change `solutions` above.

Classify social media posts as English or not. Target column `English`: 1 is English, 0 is another language.

## Task 1: Preprocessing

Read `social-media.tsv`, indexed by `Id`. Count posts per class. Build document vectors with a simple `CountVectorizer`, using the standard tokenizer. **Don't use stop-words**, as common words may be useful for detecting language.

> [!tip]- Draft (not official)
> ```python
> import pandas as pd
> from sklearn.feature_extraction.text import CountVectorizer
>
> df = pd.read_csv("social-media.tsv", sep="\t", index_col="Id")
> df["English"].value_counts()
>
> # check the actual text column name first, e.g. with df.columns
> documents = df["Tweet"]
> target = df["English"]
>
> vectorizer = CountVectorizer()
> X = vectorizer.fit_transform(documents)
> print(X.shape)
> ```

## Task 2: Train/test

KNN with 3 neighbours on a 70/30 split, and report accuracy. Repeat with a different split. Same accuracy?

> [!tip]- Draft (not official)
> ```python
> from sklearn.model_selection import train_test_split
> from sklearn.neighbors import KNeighborsClassifier
> from sklearn.metrics import accuracy_score
>
> def evaluate():
>     train_docs, test_docs, train_y, test_y = train_test_split(documents, target, test_size=0.3)
>     vectorizer = CountVectorizer()
>     train_X = vectorizer.fit_transform(train_docs)
>     test_X = vectorizer.transform(test_docs)
>     model = KNeighborsClassifier(n_neighbors=3)
>     model.fit(train_X, train_y)
>     return accuracy_score(test_y, model.predict(test_X))
>
> print(evaluate())
> print(evaluate())
> ```
> You should expect the two to differ, because each random split is different. This motivates Task 3.

## Task 3: Cross-validation

5-fold CV with kNN. Report per-fold accuracy, and the average.

> [!tip]- Draft (not official)
> ```python
> from sklearn.model_selection import cross_val_score
> model = KNeighborsClassifier(n_neighbors=3)
> scores = cross_val_score(model, X, target, cv=5, scoring="accuracy")
> print(scores)
> print(f"Mean accuracy: {scores.mean():.3f}")
> ```
