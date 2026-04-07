const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 5000;
const trainDataPath = path.join(__dirname, "..", "ml-model", "train_data.json");

app.use(cors());
app.use(express.json());

// Helper to generate fake sensor data between 0 and 100.
function randomSensorValue() {
  return Math.floor(Math.random() * 101);
}

function randomSolarId() {
  const samples = readTrainingData();
  if (samples.length === 0) return "SP-UNKNOWN";
  return samples[Math.floor(Math.random() * samples.length)].solarId;
}

// Make sure every sensor value is between 0 and 100.
function sanitizeSensorValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(100, number));
}

function sanitizeSolarId(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getDefaultTrainingData() {
  return [
    { solarId: "SP-101", battery: 85, dust: 15, output: 88 },
    { solarId: "SP-102", battery: 90, dust: 12, output: 92 },
    { solarId: "SP-103", battery: 78, dust: 20, output: 80 },
    { solarId: "SP-104", battery: 70, dust: 25, output: 75 },
    { solarId: "SP-105", battery: 88, dust: 18, output: 86 },
    { solarId: "SP-101", battery: 65, dust: 35, output: 68 },
    { solarId: "SP-102", battery: 55, dust: 45, output: 58 },
    { solarId: "SP-103", battery: 95, dust: 10, output: 96 },
    { solarId: "SP-104", battery: 82, dust: 22, output: 84 },
    { solarId: "SP-105", battery: 74, dust: 28, output: 78 },
  ];
}

function ensureTrainDataFile() {
  if (!fs.existsSync(trainDataPath)) {
    fs.writeFileSync(trainDataPath, JSON.stringify(getDefaultTrainingData(), null, 2), "utf-8");
  }
}

function readTrainingData() {
  ensureTrainDataFile();
  const raw = fs.readFileSync(trainDataPath, "utf-8");
  const parsed = JSON.parse(raw);

  // Backward compatibility: older samples may not have solarId yet.
  return parsed.map((sample) => ({
    solarId: sanitizeSolarId(sample.solarId) || randomSolarId(),
    battery: sample.battery,
    dust: sample.dust,
    output: sample.output,
  }));
}

function saveTrainingData(data) {
  fs.writeFileSync(trainDataPath, JSON.stringify(data, null, 2), "utf-8");
}

function getPythonExecutablePath() {
  const venvPythonPath = path.join(__dirname, "..", "ml-model", ".venv", "bin", "python");
  return process.env.PYTHON_PATH || (fs.existsSync(venvPythonPath) ? venvPythonPath : "python3");
}

// Reusable helper: run one AI prediction through Python script.
function runPrediction({ solarId, battery, dust, output }) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, "..", "ml-model", "anomaly_predict.py");
    const trainFilePath = path.join(__dirname, "..", "ml-model", "train_data.json");
    const pythonExecutable = getPythonExecutablePath();

    const pythonProcess = spawn(pythonExecutable, [
      scriptPath,
      trainFilePath,
      String(battery),
      String(dust),
      String(output),
    ]);

    let predictionText = "";
    let errorText = "";

    pythonProcess.stdout.on("data", (chunk) => {
      predictionText += chunk.toString();
    });

    pythonProcess.stderr.on("data", (chunk) => {
      errorText += chunk.toString();
    });

    pythonProcess.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(errorText.trim() || "Unknown Python error"));
      }

      const parsedPrediction = Number(predictionText.trim());
      if (!Number.isInteger(parsedPrediction)) {
        return reject(new Error(`Invalid prediction output: ${predictionText.trim()}`));
      }

      resolve({
        solarId,
        battery,
        dust,
        output,
        prediction: parsedPrediction, // 1 = Normal, -1 = Anomaly
      });
    });
  });
}

// Returns simulated real-time robot metrics.
app.get("/data", (req, res) => {
  res.json({
    solarId: randomSolarId(),
    battery: randomSensorValue(),
    dust: randomSensorValue(),
    output: randomSensorValue(),
  });
});

// Read full training dataset (so dashboard can show it).
app.get("/training-data", (req, res) => {
  try {
    const samples = readTrainingData();
    res.json({ total: samples.length, samples });
  } catch (error) {
    res.status(500).json({ error: "Could not read training data." });
  }
});

// Add one training sample from dashboard.
app.post("/training-data", (req, res) => {
  try {
    const solarId = sanitizeSolarId(req.body.solarId);
    const battery = sanitizeSensorValue(req.body.battery);
    const dust = sanitizeSensorValue(req.body.dust);
    const output = sanitizeSensorValue(req.body.output);

    if (solarId === null || battery === null || dust === null || output === null) {
      return res.status(400).json({
        error:
          "Invalid values. solarId is required and battery, dust, output must be numbers between 0 and 100.",
      });
    }

    const samples = readTrainingData();
    const newSample = { solarId, battery, dust, output };
    samples.push(newSample);
    saveTrainingData(samples);

    return res.status(201).json({
      message: "Training sample added.",
      total: samples.length,
      sample: newSample,
    });
  } catch (error) {
    return res.status(500).json({ error: "Could not save training data." });
  }
});

// Runs the Python anomaly model and returns prediction result.
app.get("/predict", (req, res) => {
  // Strict mode: no random/default fallback values.
  // Client must provide explicit values.
  const solarId = sanitizeSolarId(req.query.solarId);
  const battery = sanitizeSensorValue(req.query.battery);
  const dust = sanitizeSensorValue(req.query.dust);
  const output = sanitizeSensorValue(req.query.output);

  if (!solarId || battery === null || dust === null || output === null) {
    return res.status(400).json({
      error:
        "Missing or invalid query params. Provide solarId, battery, dust, output (0-100).",
    });
  }

  runPrediction({ solarId, battery, dust, output })
    .then((result) => res.json(result))
    .catch((error) =>
      res.status(500).json({
        error: "Failed to run prediction model",
        details: error.message,
      })
    );
});

// Predict anomaly status for every dataset row from train_data.json.
app.get("/predict-all", async (req, res) => {
  try {
    const samples = readTrainingData();
    const predictions = await Promise.all(samples.map((sample) => runPrediction(sample)));
    const anomalyCount = predictions.filter((item) => item.prediction === -1).length;

    res.json({
      total: predictions.length,
      normal: predictions.length - anomalyCount,
      anomalies: anomalyCount,
      predictions,
    });
  } catch (error) {
    res.status(500).json({
      error: "Failed to run predictions for all panels",
      details: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
