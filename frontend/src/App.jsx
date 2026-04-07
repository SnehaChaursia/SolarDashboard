import { useEffect, useState } from "react";
import "./App.css";

const API_BASE_URL = "http://localhost:5000";

function App() {
  const [panelPredictions, setPanelPredictions] = useState([]);
  const [summary, setSummary] = useState({ total: 0, normal: 0, anomalies: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [trainingSamples, setTrainingSamples] = useState([]);
  const [trainForm, setTrainForm] = useState({
    solarId: "",
    battery: "",
    dust: "",
    output: "",
  });
  const [trainMessage, setTrainMessage] = useState("");

  // Safely read API responses.
  // This prevents JSON parse crashes when server returns HTML/errors.
  const parseApiResponse = async (response, fallbackError) => {
    const rawText = await response.text();
    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      throw new Error(
        "Backend returned non-JSON response. Please make sure backend is running and restart it."
      );
    }

    let data;
    try {
      data = JSON.parse(rawText);
    } catch (error) {
      throw new Error("Invalid JSON from backend. Please restart backend server.");
    }

    if (!response.ok) {
      throw new Error(data.error || fallbackError);
    }

    return data;
  };

  // Fetch prediction for all datasets from backend.
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setErrorMessage("");

      const predictAllResponse = await fetch(`${API_BASE_URL}/predict-all`);
      const predictAllData = await parseApiResponse(
        predictAllResponse,
        "Could not fetch AI predictions."
      );

      setPanelPredictions(predictAllData.predictions || []);
      setSummary({
        total: predictAllData.total || 0,
        normal: predictAllData.normal || 0,
        anomalies: predictAllData.anomalies || 0,
      });
    } catch (error) {
      setErrorMessage(error.message || "Unexpected dashboard error.");
    } finally {
      setLoading(false);
    }
  };

  // Load training dataset from backend.
  const fetchTrainingData = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/training-data`);
      const data = await parseApiResponse(response, "Could not load training data.");
      setTrainingSamples(data.samples || []);
    } catch (error) {
      setTrainMessage(error.message || "Failed to fetch training data.");
    }
  };

  // Add one training sample from dashboard form.
  const addTrainingSample = async (event) => {
    event.preventDefault();
    setTrainMessage("");

    try {
      const payload = {
        solarId: trainForm.solarId,
        battery: Number(trainForm.battery),
        dust: Number(trainForm.dust),
        output: Number(trainForm.output),
      };

      const response = await fetch(`${API_BASE_URL}/training-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await parseApiResponse(response, "Could not add training sample.");

      setTrainMessage(`Saved! Total samples: ${result.total}`);
      setTrainForm({ solarId: "", battery: "", dust: "", output: "" });
      fetchDashboardData();
      fetchTrainingData();
    } catch (error) {
      setTrainMessage(error.message || "Failed to save training sample.");
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchTrainingData();

    // Auto-refresh every 4 seconds for near real-time updates.
    const timer = setInterval(fetchDashboardData, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <main className="dashboard">
      <h1>Solar Robot Monitoring Dashboard</h1>
      <p className="sub-text">
        AI anomaly detection for every solar panel dataset
      </p>

      {loading && <p className="status-text">Loading latest metrics...</p>}
      {errorMessage && <p className="error-text">{errorMessage}</p>}

      <section className="card-grid">
        <article className="metric-card">
          <h2>Total Panels</h2>
          <p>{summary.total}</p>
        </article>

        <article className="metric-card">
          <h2>Normal Panels</h2>
          <p>{summary.normal}</p>
        </article>

        <article className="metric-card">
          <h2>Anomalies</h2>
          <p>{summary.anomalies}</p>
        </article>
      </section>

      <section className="prediction-box">
        <h2>Panel-wise AI Health Prediction</h2>
        <div className="prediction-table-wrapper">
          <table className="prediction-table">
            <thead>
              <tr>
                <th>Solar ID</th>
                <th>Battery</th>
                <th>Dust</th>
                <th>Output</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {panelPredictions.map((panel, index) => (
                <tr key={`${panel.solarId}-${index}`}>
                  <td>{panel.solarId}</td>
                  <td>{panel.battery}%</td>
                  <td>{panel.dust}%</td>
                  <td>{panel.output}%</td>
                  <td>
                    {panel.prediction === -1 ? (
                      <span className="anomaly-alert">⚠️ Anomaly</span>
                    ) : (
                      <span className="normal-text">Normal</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <button className="refresh-button" onClick={fetchDashboardData}>
        Refresh Now
      </button>

      <section className="training-panel">
        <h2>Training Data Settings</h2>
        <p className="panel-sub-text">
          Add new normal behavior samples to improve model training.
        </p>

        <form className="train-form" onSubmit={addTrainingSample}>
          <label>
            Solar ID
            <input
              type="text"
              placeholder="SP-101"
              value={trainForm.solarId}
              onChange={(event) =>
                setTrainForm({ ...trainForm, solarId: event.target.value })
              }
              required
            />
          </label>

          <label>
            Battery
            <input
              type="number"
              min="0"
              max="100"
              value={trainForm.battery}
              onChange={(event) =>
                setTrainForm({ ...trainForm, battery: event.target.value })
              }
              required
            />
          </label>

          <label>
            Dust
            <input
              type="number"
              min="0"
              max="100"
              value={trainForm.dust}
              onChange={(event) =>
                setTrainForm({ ...trainForm, dust: event.target.value })
              }
              required
            />
          </label>

          <label>
            Output
            <input
              type="number"
              min="0"
              max="100"
              value={trainForm.output}
              onChange={(event) =>
                setTrainForm({ ...trainForm, output: event.target.value })
              }
              required
            />
          </label>

          <button type="submit" className="add-button">
            Add Training Sample
          </button>
        </form>

        {trainMessage && <p className="status-text">{trainMessage}</p>}

        <div className="sample-list">
          <h3>Recent Training Samples ({trainingSamples.length})</h3>
          {trainingSamples.length === 0 ? (
            <p>No samples yet.</p>
          ) : (
            <ul>
              {trainingSamples.slice(-6).reverse().map((sample, index) => (
                <li key={`${sample.battery}-${sample.dust}-${sample.output}-${index}`}>
                  {sample.solarId || "SP-UNK"} | B:{sample.battery} | D:{sample.dust} | O:{sample.output}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
