# DS Lab 07

> [!info] Source
> Tasks: [[Lab 07 Tasks.ipynb]]. Official solutions: [[Lab 07 Tasks - Solutions.ipynb]].
> Covers: [[DS L09 - Classification and Evaluation]]

Classify Spotify songs as Pop or Rock from audio features: `acousticness, danceability, energy, instrumentalness, liveness, loudness, speechiness, tempo, valence`, target `genre`.

## Task 1

Load `music.csv`, count each label. Remove non-numeric features, and separate features from target.

> [!success]- Answer (official)
> ```python
> import pandas as pd
> df = pd.read_csv("music.csv")
> df["genre"].value_counts()
> df.drop(["artist_name", "track_name"], axis=1, inplace=True)
> target = df["genre"]
> data = df.drop("genre", axis=1).copy()
> ```

## Task 2

60/40 random split. Evaluate accuracy and F1 for KNN with $k=1$. Show a confusion matrix.

> [!success]- Answer (official)
> ```python
> from sklearn.model_selection import train_test_split
> from sklearn.neighbors import KNeighborsClassifier
> from sklearn.metrics import accuracy_score, f1_score, confusion_matrix, ConfusionMatrixDisplay
>
> data_train, data_test, target_train, target_test = train_test_split(
>     data, target, test_size=0.4, random_state=1)
>
> knn = KNeighborsClassifier(n_neighbors=1)
> knn.fit(data_train, target_train)
> predicted = knn.predict(data_test)
>
> print(f"Accuracy = {accuracy_score(target_test, predicted):.3f}")
> print(f"F1(Rock) = {f1_score(target_test, predicted, pos_label='Rock'):.3f}")
> print(f"F1(Pop) = {f1_score(target_test, predicted, pos_label='Pop'):.3f}")
>
> cm = confusion_matrix(target_test, predicted)
> disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=knn.classes_)
> disp.plot(cmap="Oranges")
> plt.show()
> ```

**F1-score isn't in the lecture slides' text.** As extra explanation: precision $= \frac{TP}{TP+FP}$, recall $= \frac{TP}{TP+FN}$, and $F1 = \frac{2 \cdot \text{precision} \cdot \text{recall}}{\text{precision}+\text{recall}}$. It depends on which class is positive, hence `pos_label`.

## Task 3

5-fold CV for $k=1$, then $k=2$ to 10. Plot accuracy against $k$. Which is best?

> [!success]- Answer (official)
> ```python
> from sklearn.model_selection import cross_val_score
> mean_accuracies = {}
> for k in range(1, 11):
>     knn = KNeighborsClassifier(n_neighbors=k)
>     fold_scores = cross_val_score(knn, data, target, cv=5, scoring="accuracy")
>     mean_accuracies[k] = fold_scores.mean()
>
> s = pd.Series(mean_accuracies)
> ax = s.plot(figsize=(8.5, 5), fontsize=12, lw=2, marker="o", color="darkorange")
> ax.set_ylabel("Cross-validation Accuracy", fontsize=12)
> ax.set_xlabel("Number of Neighbours (k)", fontsize=12)
> plt.show()
>
> best_k = s.sort_values(ascending=False).index[0]
> print(f"Best value is k={best_k}")
> ```

## Task 4

Using the best $k$, compare three feature subsets.

> [!success]- Answer (official)
> ```python
> feature_subsets = {
>     "rhythm_mood": ["danceability", "energy", "tempo", "valence"],
>     "acoustic_vocal": ["acousticness", "instrumentalness", "liveness", "speechiness"],
>     "energy_loudness": ["energy", "tempo", "valence", "loudness"]
> }
> for name, features in feature_subsets.items():
>     knn = KNeighborsClassifier(n_neighbors=best_k)
>     fold_scores = cross_val_score(knn, data[features], target, cv=5, scoring="accuracy")
>     print(f"{name}: {fold_scores.mean():.3f}")
> ```

## What to notice

- `random_state=1` makes the split reproducible.
- Removing noisy features can **improve** accuracy.
- The solution doesn't normalise. Features like `tempo` have much larger ranges than `energy`, so normalising is worth trying (see the lecture).
