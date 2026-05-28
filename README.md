# 🫁 CoughPrint — AI-Powered Respiratory Disease Screening

> **Screen for TB, Pneumonia, and Asthma from a 10-second cough recording. No doctor, no X-ray, no internet needed.**

## 🚀 Quick Start

```bash
# Install dependencies
pip install -r requirements.txt

# Run the server
python app.py

# Open in browser
# http://localhost:5000
```

## 🔬 How It Works

1. **Record** — User coughs into their phone/laptop mic for 10 seconds
2. **Analyze** — AI extracts 36 acoustic features (MFCC, spectral centroid, bandwidth, rolloff, ZCR, RMS energy)
3. **Classify** — ML model classifies cough patterns into: Healthy, TB Suspected, Pneumonia, or Asthma
4. **Results** — Instant screening results with confidence scores and spectrogram visualization

## 🛠️ Tech Stack

- **Backend:** Python, Flask, librosa, scikit-learn
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Audio:** MediaRecorder API, Web Audio API
- **ML:** MFCC feature extraction + acoustic pattern classification
- **Visualization:** Mel Spectrogram generation with matplotlib

## 📊 Features

- ✅ Real-time cough recording from browser
- ✅ 36 acoustic feature extraction using librosa
- ✅ Mel Spectrogram & waveform visualization
- ✅ AI-powered disease probability scoring
- ✅ Demo mode with pre-loaded samples
- ✅ ASHA Worker dashboard with outbreak alerts
- ✅ Find nearest PHC (Google Maps integration)
- ✅ Mobile-responsive dark medical theme
- ✅ 100% private — audio processed server-side, never stored

## 🔬 Research References

- "AI-based Respiratory Disease Detection" — MIT, 2021
- "Coswara: Respiratory Sound Database" — IISc Bangalore, 2020  
- "COUGHVID: Crowdsourcing Cough Data" — EPFL, 2021

## ⚠️ Disclaimer

This is an AI-powered **screening tool**, NOT a medical diagnosis. Always confirm results with a qualified healthcare professional.

---

**Built for National Buildathon 2026** 🇮🇳
