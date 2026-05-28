"""
CoughPrint — Main Flask Application
AI-powered respiratory disease screening from cough sounds.

Routes:
    GET  /           → Home page (recording interface)
    POST /analyze     → Upload & analyze cough audio
    POST /analyze-demo → Demo mode with pre-loaded samples
    GET  /dashboard   → ASHA worker dashboard
"""

import os
import uuid
import json
import time
from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_cors import CORS
from audio_processing.feature_extractor import (
    extract_features, 
    generate_spectrogram, 
    generate_waveform
)
from model.classifier import classifier

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uploads')
SAMPLES_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static', 'samples')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(SAMPLES_FOLDER, exist_ok=True)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max upload

# Allowed audio extensions
ALLOWED_EXTENSIONS = {'wav', 'webm', 'ogg', 'mp3', 'flac'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# ==================== ROUTES ====================

@app.route('/')
def index():
    """Serve the main application page."""
    return render_template('index.html')


@app.route('/dashboard')
def dashboard():
    """Serve the ASHA worker dashboard."""
    return render_template('dashboard.html')


@app.route('/analyze', methods=['POST'])
def analyze():
    """
    Analyze uploaded cough audio file.
    
    Expects: multipart form with 'audio' file
    Returns: JSON with prediction results + spectrogram
    """
    start_time = time.time()
    
    # Check if audio file is present
    if 'audio' not in request.files:
        return jsonify({'error': 'No audio file provided'}), 400
    
    audio_file = request.files['audio']
    
    if audio_file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    try:
        # Save uploaded file
        filename = f"cough_{uuid.uuid4().hex[:8]}.wav"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        audio_file.save(filepath)
        
        # Convert webm to wav if needed (browser usually records webm)
        if filepath.endswith('.webm') or not filepath.endswith('.wav'):
            wav_path = filepath.rsplit('.', 1)[0] + '.wav'
            # For hackathon, we'll handle this in the feature extractor
            # librosa can load most formats
            wav_path = filepath
        else:
            wav_path = filepath
        
        # Extract features
        features = extract_features(wav_path)
        
        # Generate spectrogram image
        spectrogram_b64 = generate_spectrogram(wav_path)
        
        # Generate waveform image  
        waveform_b64 = generate_waveform(wav_path)
        
        # Classify
        result = classifier.predict(features)
        
        # Add visualizations
        result['spectrogram'] = spectrogram_b64
        result['waveform'] = waveform_b64
        
        # Add processing time
        processing_time = round(time.time() - start_time, 2)
        result['processing_time'] = processing_time
        
        # Cleanup uploaded file
        try:
            os.remove(filepath)
        except:
            pass
        
        return jsonify(result)
    
    except Exception as e:
        return jsonify({
            'error': f'Analysis failed: {str(e)}',
            'details': 'Please try recording again. Ensure you cough clearly into the microphone.'
        }), 500


@app.route('/analyze-demo', methods=['POST'])
def analyze_demo():
    """
    Demo mode — returns pre-defined results for sample coughs.
    Used during live stage demos to guarantee reliable results.
    
    Expects: JSON with 'sample_type' ("healthy", "tb", "pneumonia", "asthma")
    """
    start_time = time.time()
    
    data = request.get_json()
    sample_type = data.get('sample_type', 'healthy')
    
    # Simulate processing delay for dramatic effect
    time.sleep(1.5)
    
    # Get pre-defined results
    result = classifier.predict_demo(sample_type)
    
    # Try to generate real spectrogram from sample file if available
    sample_file = os.path.join(SAMPLES_FOLDER, f"{sample_type}_cough.wav")
    if os.path.exists(sample_file):
        try:
            result['spectrogram'] = generate_spectrogram(sample_file)
            result['waveform'] = generate_waveform(sample_file)
        except:
            result['spectrogram'] = None
            result['waveform'] = None
    else:
        result['spectrogram'] = None
        result['waveform'] = None
    
    result['processing_time'] = round(time.time() - start_time, 2)
    result['demo_mode'] = True
    
    return jsonify(result)


@app.route('/health')
def health():
    """Health check endpoint."""
    return jsonify({
        'status': 'healthy',
        'app': 'CoughPrint',
        'version': '1.0.0',
        'model': 'Acoustic Feature Classifier v1'
    })


# ==================== ERROR HANDLERS ====================

@app.errorhandler(413)
def too_large(e):
    return jsonify({'error': 'File too large. Maximum size is 16MB.'}), 413


@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Endpoint not found'}), 404


@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error. Please try again.'}), 500


# ==================== MAIN ====================

if __name__ == '__main__':
    print("\n" + "="*60)
    print("  CoughPrint - AI Disease Screening")
    print("  Starting server at http://localhost:5000")
    print("  Press Ctrl+C to stop")
    print("="*60 + "\n")
    
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=True
    )
