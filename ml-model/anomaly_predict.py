import sys
import json
import os
import numpy as np
from sklearn.ensemble import IsolationForest

def to_float(value):
    """Convert value to float and fail if invalid."""
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError(f"Invalid numeric value: {value}")


def load_train_data(file_path):
    """
    Load training data from a JSON file.
    File format: [{"battery": 80, "dust": 20, "output": 82}, ...]
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Dataset file not found: {file_path}")

    with open(file_path, "r", encoding="utf-8") as file:
        data = json.load(file)

    rows = []
    for item in data:
        rows.append(
            [
                to_float(item.get("battery")),
                to_float(item.get("dust")),
                to_float(item.get("output")),
            ]
        )

    if not rows:
        raise ValueError("Dataset is empty.")

    return np.array(rows)


if len(sys.argv) < 5:
    raise ValueError("Usage: anomaly_predict.py <dataset_path> <battery> <dust> <output>")

# Receive values from Node.js via command-line args.
# Args: dataset_path battery dust output
dataset_path = sys.argv[1]
battery = to_float(sys.argv[2])
dust = to_float(sys.argv[3])
output = to_float(sys.argv[4])

train_data = load_train_data(dataset_path)

# Train an anomaly detector using the current training set.
model = IsolationForest(contamination=0.2, random_state=42)
model.fit(train_data)

sample = np.array([[battery, dust, output]])
prediction = model.predict(sample)[0]  # 1 = Normal, -1 = Anomaly

# Print ONLY prediction so Node.js can parse it cleanly.
print(int(prediction))
