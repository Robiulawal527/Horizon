"""Optional supervised extension: train only exported, completed genuine sessions.

No synthetic session generator exists here. Empty/insufficient logs are rejected
BEFORE importing scientific dependencies, so the core game needs no trained model.
"""

import argparse  # Parse a native command-line export path.
import json  # Genuine browser exports are JSON records.
import math  # Reject nonfinite settings in the bounded adaptation rule.
import time  # Measure actual model fitting and prediction time.
from collections import defaultdict  # Group validation records without importing Pandas.
from pathlib import Path  # Read exports and save actual evaluation reports.

FEATURES = ['elapsed', 'health', 'stamina', 'distance', 'supplies', 'nearby', 'damage', 'kills', 'difficulty', 'algorithm']  # Prediction-time information only.
NUMERIC = FEATURES[:-2]  # Difficulty and algorithm are categorical strings.
MINIMUM_SESSIONS = 10  # A safety gate, not a claim that ten sessions are statistically sufficient.


def completed_records(records):
    """Validate outcomes by session and exclude unfinished sessions without relabeling."""
    if not isinstance(records, list) or not records:  # A missing dataset must fail without optional imports.
        raise ValueError('Insufficient gameplay data: require 10 completed sessions and both outcomes')  # Never invent labels.
    grouped = defaultdict(list)  # Snapshots from one session form an indivisible group.
    for record in records:  # Inspect only records supplied by the user/export.
        if not isinstance(record, dict) or not isinstance(record.get('session'), str) or not record['session'].strip():
            raise ValueError('Each record requires a nonempty session identifier')  # Grouping needs a reliable key.
        grouped[record['session']].append(record)  # Preserve all snapshots of that session.
    completed = []  # Only fully labeled sessions may train a supervised model.
    outcomes = set()  # Both failure and survival must be observed genuinely.
    completed_sessions = 0  # Count independent sessions rather than many correlated snapshots.
    for snapshots in grouped.values():  # Check every group before any train/test split.
        labels = [row.get('survived') for row in snapshots]  # Outcome is a target, never an input feature.
        if any(value not in (None, 0, 1) for value in labels):  # Reject malformed targets before putting them in a set.
            raise ValueError('survived must be 0, 1, or absent for an unfinished session')  # Labels must be binary scalars.
        observed = {value for value in labels if value is not None}  # Missing labels identify unfinished sessions.
        if not observed <= {0, 1}:  # Only binary outcomes are defined by the project.
            raise ValueError('survived must be 0, 1, or absent for an unfinished session')  # Reject ambiguous targets.
        if len(observed) > 1:  # A session cannot both survive and fail.
            raise ValueError('Inconsistent session outcomes')  # Do not average conflicting outcomes.
        if any(value is None for value in labels):  # Partially/unlabeled sessions are not complete exports.
            continue  # Exclude the entire session rather than infer the remaining labels.
        completed.extend(snapshots)  # Keep genuine prediction-time rows unchanged.
        outcomes.update(observed)  # Remember which target classes are available.
        completed_sessions += 1  # One group contributes one independent session count.
    if completed_sessions < MINIMUM_SESSIONS or outcomes != {0, 1}:  # Block unreliable or one-class training requests.
        raise ValueError('Insufficient gameplay data: require 10 completed sessions and both outcomes')  # No fabricated fallback dataset.
    return completed  # Downstream training receives only validated completed groups.


def train(records, output='results/ml.json'):
    rows = completed_records(records)  # Data gate runs before loading heavy optional libraries.
    import numpy as np  # Missing numeric values use the standard NaN marker.
    import pandas as pd  # Tabular processing is isolated to this native extension.
    from sklearn.base import clone  # Give each model its own independent preprocessing estimator.
    from sklearn.compose import ColumnTransformer  # Apply separate numeric/categorical transformations.
    from sklearn.impute import SimpleImputer  # Fit missing-value replacements on training data only.
    from sklearn.preprocessing import OneHotEncoder, StandardScaler  # Encode categories and scale numeric features.
    from sklearn.pipeline import Pipeline  # Keep preprocessing inside every training/CV fold.
    from sklearn.model_selection import GroupShuffleSplit, StratifiedGroupKFold, cross_val_score  # Keep session snapshots together.
    from sklearn.neighbors import KNeighborsClassifier  # Distance-based supervised classifier.
    from sklearn.naive_bayes import GaussianNB  # Conditional-independence probability baseline.
    from sklearn.linear_model import LogisticRegression  # Linear probabilistic decision boundary.
    from sklearn.ensemble import RandomForestClassifier  # Ensemble of decision trees.
    from sklearn.neural_network import MLPClassifier  # Small feed-forward neural classifier.
    from sklearn.metrics import accuracy_score, precision_recall_fscore_support, confusion_matrix  # Actual holdout metrics.

    frame = pd.DataFrame(rows)  # Convert only validated genuine observations.
    for feature in FEATURES:  # Missing feature keys are handled, not confused with missing targets.
        if feature not in frame:  # A device/export may omit a prediction-time feature.
            frame[feature] = np.nan  # The training pipeline will impute it without future information.
    for feature in NUMERIC:  # Parse invalid/missing numeric observations consistently.
        frame[feature] = pd.to_numeric(frame[feature], errors='coerce')  # Unparseable values become missing.
        frame[feature] = frame[feature].replace([np.inf, -np.inf], np.nan)  # Infinite telemetry is not a usable feature.
    frame[['difficulty', 'algorithm']] = frame[['difficulty', 'algorithm']].replace({None: np.nan})  # Imputers need a consistent missing marker.
    splitter = GroupShuffleSplit(n_splits=1, test_size=.3, random_state=17)  # Reproducible session-level holdout.
    train_index, test_index = next(splitter.split(frame, groups=frame.session))  # Split BEFORE fitting transformations.
    training_rows = frame.iloc[train_index]  # All snapshots from selected training sessions.
    test_rows = frame.iloc[test_index]  # Entire held-out sessions remain unseen during fitting.
    if training_rows.survived.nunique() < 2 or test_rows.survived.nunique() < 2:  # A grouped split may lack a target class.
        raise ValueError('Insufficient outcome diversity in grouped split')  # Ask for more genuine sessions, not a hand-picked flattering split.
    numeric = Pipeline([('impute', SimpleImputer(strategy='median', keep_empty_features=True)), ('scale', StandardScaler())])  # Training-fold median then normalization.
    categorical = Pipeline([('impute', SimpleImputer(strategy='most_frequent', keep_empty_features=True)), ('encode', OneHotEncoder(handle_unknown='ignore', sparse_output=False))])  # Unseen test categories do not crash prediction.
    preprocess = ColumnTransformer([('numeric', numeric, NUMERIC), ('category', categorical, ['difficulty', 'algorithm'])])  # Target/session columns are excluded explicitly.
    models = {  # Every model receives the same groups, feature list and preprocessing policy.
        'knn': KNeighborsClassifier(n_neighbors=3 if len(training_rows) >= 9 else 1),  # Small K also remains valid in grouped CV folds.
        'naive_bayes': GaussianNB(),  # Gaussian likelihood assumptions form a simple baseline.
        'logistic': LogisticRegression(max_iter=1000),  # Increase iteration cap rather than suppress convergence warnings.
        'random_forest': RandomForestClassifier(n_estimators=100, random_state=17),  # Seed the stochastic ensemble.
        'mlp': MLPClassifier(hidden_layer_sizes=(32, 16), max_iter=500, random_state=17),  # A small explainable ANN extension.
    }
    results = []  # No evaluation values exist until actual fitting/prediction happens.
    for name, estimator in models.items():  # Evaluate the five requested supervised families.
        pipeline = Pipeline([('preprocess', clone(preprocess)), ('model', estimator)])  # Fit transformations only through the pipeline.
        begin = time.perf_counter()  # Start training-time measurement.
        pipeline.fit(training_rows[FEATURES], training_rows.survived)  # Target is supplied separately from X.
        training_time = time.perf_counter() - begin  # Actual preprocessing plus model fit time.
        begin = time.perf_counter()  # Start prediction timing separately.
        predicted = pipeline.predict(test_rows[FEATURES])  # Predict only on held-out sessions.
        prediction_time = (time.perf_counter() - begin) / len(test_rows)  # Mean seconds per snapshot prediction.
        precision, recall, f1, _ = precision_recall_fscore_support(test_rows.survived, predicted, average='binary', zero_division=0)  # Positive class is survival=1.
        cv_scores = None  # Insufficient independent groups means no invented cross-validation score.
        sessions_per_class = training_rows.groupby('survived').session.nunique()  # Count groups, not rows.
        if sessions_per_class.min() >= 3:  # Three grouped folds need multiple sessions of each class.
            folds = StratifiedGroupKFold(3, shuffle=True, random_state=17)  # Keep the same session out of both sides of every fold.
            cv_scores = cross_val_score(pipeline, training_rows[FEATURES], training_rows.survived, groups=training_rows.session, cv=folds, scoring='f1', error_score='raise').tolist()  # Refit preprocessing inside each fold.
        results.append({'model': name, 'accuracy': accuracy_score(test_rows.survived, predicted), 'precision': precision, 'recall': recall, 'f1': f1, 'confusion_matrix': confusion_matrix(test_rows.survived, predicted, labels=[0, 1]).tolist(), 'training_time': training_time, 'prediction_time': prediction_time, 'cv_f1': cv_scores})  # Record only measured outputs.
    report = {'features': FEATURES, 'train_sessions': training_rows.session.unique().tolist(), 'test_sessions': test_rows.session.unique().tolist(), 'results': results, 'unit_of_evaluation': 'snapshot; split/grouped by session'}  # Make the split auditable.
    Path(output).parent.mkdir(parents=True, exist_ok=True)  # Create the requested report directory.
    Path(output).write_text(json.dumps(report, indent=2), encoding='utf-8')  # Save real evaluation evidence.
    return report  # No model is automatically deployed into the game.


def adapt(current, probability=None, health=100):
    """A bounded rule, not an automatic claim of reliable learned adaptation."""
    values = [current, health] + ([] if probability is None else [probability])  # Validate all supplied numeric settings.
    if not all(isinstance(value, (int, float)) and math.isfinite(value) for value in values) or (probability is not None and not 0 <= probability <= 1):
        raise ValueError('Require finite values and a probability between zero and one')  # Invalid predictions must not control difficulty.
    target = .85 if health < 30 else 1.0  # Rule-based fallback when no trained prediction exists.
    if probability is not None:  # A separately validated model could supply this probability later.
        target = .85 if probability < .35 else 1.15 if probability > .75 else 1.0  # Low survival probability eases the challenge.
    change = max(-.02, min(.02, target - current))  # Each call changes the multiplier gradually.
    return max(.75, min(1.25, current + change))  # Hard bounds prevent runaway difficulty.


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)  # Explain the native-only extension at the command line.
    parser.add_argument('logs')  # Require an explicit genuine gameplay export path.
    args = parser.parse_args()  # Read the caller's selected file.
    try:
        train(json.loads(Path(args.logs).read_text(encoding='utf-8')))  # Never generate replacement observations.
    except (ValueError, OSError) as error:
        parser.exit(1, f'{error}\n')  # A clear failure replaces fabricated training/evaluation output.
