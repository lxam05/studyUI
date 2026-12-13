# DS Lab 08

> [!info] Source
> Tasks: [[Lab 08 Tasks.ipynb]]. Official solutions: [[Lab 08 Tasks - Solutions.ipynb]]. Data: [[social-media.tsv]].
> Covers: [[DS L10 - Text Mining]]

Classify social media posts as English or not (a subset of the UMass Global English on Twitter dataset). Target column `English`: 1 is English, 0 is another language.

## Task 1: Preprocessing

Read `social-media.tsv`, indexed by the post ID. Count posts per class. Build document vectors with the standard tokenizer and a simple `CountVectorizer`. **Don't use stop-words**: common words help detect language.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> df = pd.read_csv("social-media.tsv", sep="\t").set_index("ID")
> target = df["English"]
> target.value_counts()
>
> from sklearn.feature_extraction.text import CountVectorizer
> vectorizer = CountVectorizer(min_df=10, stop_words=None)
> X = vectorizer.fit_transform(df["Content"])
> print(X.shape)
> terms = vectorizer.get_feature_names_out()
> print(f"Vocabulary has {len(terms)} distinct terms")
> ```
> Note the column is `ID` (the task text says "Id"), and `min_df=10` drops terms in fewer than 10 posts.

## Task 2: Train/test

kNN with 3 neighbours, 70/30 split, accuracy. Repeat with another split: same accuracy?

> [!success]- Answer (official)
> ```python
> from sklearn.model_selection import train_test_split
> from sklearn.neighbors import KNeighborsClassifier
> from sklearn.metrics import accuracy_score
>
> data_train, data_test, target_train, target_test = train_test_split(X, target, test_size=0.3)
> model = KNeighborsClassifier(n_neighbors=3)
> model.fit(data_train, target_train)
> predicted = model.predict(data_test)
> print(f"Accuracy = {accuracy_score(target_test, predicted):.4f}")
> ```
> Run the split and fit again and the accuracy changes, because the random split changes.

## Task 3: Cross-validation

5-fold cross-validation of the same kNN. Accuracy per fold and the mean.

> [!success]- Answer (official)
> ```python
> from sklearn.model_selection import cross_val_score
> model = KNeighborsClassifier(n_neighbors=3)
> acc_scores = cross_val_score(model, X, target, cv=5, scoring="accuracy")
> s_acc = pd.Series(acc_scores, index=[f"Fold {i}" for i in range(1, len(acc_scores)+1)])
> s_acc
> print(f"Mean accuracy: {s_acc.mean():.4f}")
> ```
> Cross-validation gives a more robust estimate than one random split.

## Check yourself

- [ ] Why keep stop-words for language detection?
- [ ] What does `min_df=10` do to the vocabulary size?
- [ ] Why does a single train/test split give a different accuracy each run?
