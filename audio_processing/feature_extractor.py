"""
CoughPrint — Audio Feature Extraction Module
Converts raw cough audio (.wav) into features for ML classification.
Uses librosa for MFCC, Mel Spectrogram, and other acoustic features.
"""

import os
import numpy as np
import librosa
import librosa.display
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt
from io import BytesIO
import base64


def load_and_preprocess(audio_path, target_sr=22050, duration=5.0):
    """
    Load audio file, trim silence, normalize, and pad/truncate to fixed duration.
    
    Args:
        audio_path: Path to .wav file
        target_sr: Target sample rate
        duration: Target duration in seconds
    
    Returns:
        y: Preprocessed audio signal
        sr: Sample rate
    """
    # Load audio
    y, sr = librosa.load(audio_path, sr=target_sr, duration=10.0)
    
    # Trim silence from beginning and end
    y_trimmed, _ = librosa.effects.trim(y, top_db=25)
    
    # If too short after trimming, use original
    if len(y_trimmed) < sr * 0.5:
        y_trimmed = y
    
    # Normalize volume
    if np.max(np.abs(y_trimmed)) > 0:
        y_trimmed = y_trimmed / np.max(np.abs(y_trimmed))
    
    # Pad or truncate to fixed duration
    target_length = int(target_sr * duration)
    if len(y_trimmed) < target_length:
        y_trimmed = np.pad(y_trimmed, (0, target_length - len(y_trimmed)))
    else:
        y_trimmed = y_trimmed[:target_length]
    
    return y_trimmed, sr


def extract_features(audio_path):
    """
    Extract comprehensive audio features for classification.
    
    Returns a dictionary with:
    - mfcc: 13 MFCC coefficients (mean + std = 26 features)
    - spectral_centroid: brightness of sound
    - spectral_bandwidth: range of frequencies
    - spectral_rolloff: frequency below which 85% of energy is concentrated
    - zero_crossing_rate: how often signal crosses zero
    - chroma: 12 pitch classes
    - rms_energy: loudness
    - spectral_contrast: valley-to-peak in spectrum
    """
    y, sr = load_and_preprocess(audio_path)
    
    features = {}
    
    # MFCC — the most important features for cough classification
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
    features['mfcc_mean'] = np.mean(mfcc, axis=1).tolist()
    features['mfcc_std'] = np.std(mfcc, axis=1).tolist()
    
    # Spectral Centroid — brightness
    spec_cent = librosa.feature.spectral_centroid(y=y, sr=sr)
    features['spectral_centroid_mean'] = float(np.mean(spec_cent))
    features['spectral_centroid_std'] = float(np.std(spec_cent))
    
    # Spectral Bandwidth
    spec_bw = librosa.feature.spectral_bandwidth(y=y, sr=sr)
    features['spectral_bandwidth_mean'] = float(np.mean(spec_bw))
    features['spectral_bandwidth_std'] = float(np.std(spec_bw))
    
    # Spectral Rolloff
    spec_roll = librosa.feature.spectral_rolloff(y=y, sr=sr)
    features['spectral_rolloff_mean'] = float(np.mean(spec_roll))
    features['spectral_rolloff_std'] = float(np.std(spec_roll))
    
    # Zero Crossing Rate — texture
    zcr = librosa.feature.zero_crossing_rate(y)
    features['zcr_mean'] = float(np.mean(zcr))
    features['zcr_std'] = float(np.std(zcr))
    
    # Chroma — pitch class
    chroma = librosa.feature.chroma_stft(y=y, sr=sr)
    features['chroma_mean'] = np.mean(chroma, axis=1).tolist()
    
    # RMS Energy — loudness
    rms = librosa.feature.rms(y=y)
    features['rms_mean'] = float(np.mean(rms))
    features['rms_std'] = float(np.std(rms))
    
    # Spectral Contrast
    spec_con = librosa.feature.spectral_contrast(y=y, sr=sr)
    features['spectral_contrast_mean'] = np.mean(spec_con, axis=1).tolist()
    
    return features


def extract_feature_vector(audio_path):
    """
    Extract a flat feature vector suitable for ML classification.
    Returns a 1D numpy array of 42 features.
    """
    features = extract_features(audio_path)
    
    vector = []
    vector.extend(features['mfcc_mean'])          # 13
    vector.extend(features['mfcc_std'])            # 13
    vector.append(features['spectral_centroid_mean'])  # 1
    vector.append(features['spectral_centroid_std'])    # 1
    vector.append(features['spectral_bandwidth_mean'])  # 1
    vector.append(features['spectral_bandwidth_std'])    # 1
    vector.append(features['spectral_rolloff_mean'])    # 1
    vector.append(features['spectral_rolloff_std'])      # 1
    vector.append(features['zcr_mean'])                  # 1
    vector.append(features['zcr_std'])                    # 1
    vector.append(features['rms_mean'])                   # 1
    vector.append(features['rms_std'])                     # 1
    # chroma_mean = 12, spectral_contrast_mean = 7 — skip for now to keep at ~36
    # Total: 36 core features
    
    return np.array(vector, dtype=np.float32)


def generate_spectrogram(audio_path, output_path=None):
    """
    Generate a Mel Spectrogram image from audio file.
    Returns base64-encoded PNG string for frontend display.
    
    Args:
        audio_path: Path to .wav file
        output_path: Optional path to save the image
    
    Returns:
        base64_string: Base64-encoded PNG of the spectrogram
    """
    y, sr = load_and_preprocess(audio_path)
    
    # Generate Mel Spectrogram
    S = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128, fmax=8000)
    S_dB = librosa.power_to_db(S, ref=np.max)
    
    # Create figure with dark background
    fig, ax = plt.subplots(1, 1, figsize=(8, 3))
    fig.patch.set_facecolor('#0a0e1a')
    ax.set_facecolor('#0a0e1a')
    
    img = librosa.display.specshow(
        S_dB, x_axis='time', y_axis='mel', sr=sr, fmax=8000,
        ax=ax, cmap='magma'
    )
    ax.set_xlabel('Time (s)', color='#8892b0', fontsize=10)
    ax.set_ylabel('Frequency (Hz)', color='#8892b0', fontsize=10)
    ax.tick_params(colors='#8892b0')
    
    plt.tight_layout()
    
    # Save to buffer
    buf = BytesIO()
    fig.savefig(buf, format='png', dpi=100, bbox_inches='tight',
                facecolor='#0a0e1a', edgecolor='none')
    plt.close(fig)
    buf.seek(0)
    
    # Save to file if path given
    if output_path:
        with open(output_path, 'wb') as f:
            f.write(buf.getvalue())
        buf.seek(0)
    
    # Return base64
    base64_string = base64.b64encode(buf.read()).decode('utf-8')
    return base64_string


def generate_waveform(audio_path):
    """
    Generate a waveform image from audio file.
    Returns base64-encoded PNG string.
    """
    y, sr = load_and_preprocess(audio_path)
    
    fig, ax = plt.subplots(1, 1, figsize=(8, 2))
    fig.patch.set_facecolor('#0a0e1a')
    ax.set_facecolor('#0a0e1a')
    
    times = np.linspace(0, len(y) / sr, num=len(y))
    ax.plot(times, y, color='#00d4aa', linewidth=0.5, alpha=0.8)
    ax.fill_between(times, y, alpha=0.15, color='#00d4aa')
    ax.set_xlim(0, len(y) / sr)
    ax.set_xlabel('Time (s)', color='#8892b0', fontsize=9)
    ax.tick_params(colors='#8892b0')
    ax.spines['top'].set_visible(False)
    ax.spines['right'].set_visible(False)
    ax.spines['left'].set_color('#1e293b')
    ax.spines['bottom'].set_color('#1e293b')
    
    plt.tight_layout()
    
    buf = BytesIO()
    fig.savefig(buf, format='png', dpi=100, bbox_inches='tight',
                facecolor='#0a0e1a', edgecolor='none')
    plt.close(fig)
    buf.seek(0)
    
    return base64.b64encode(buf.read()).decode('utf-8')
