/**
 * CoughPrint — Audio Recorder Module
 * Uses MediaRecorder API to capture cough audio from browser mic.
 * Outputs WAV-compatible blob for server upload.
 */

class CoughRecorder {
    constructor() {
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.stream = null;
        this.analyser = null;
        this.audioContext = null;
        this.isRecording = false;
        this.startTime = null;
        this.timerInterval = null;
        this.maxDuration = 10; // seconds
        this.waveformCanvas = null;
        this.waveformCtx = null;
        this.animationFrame = null;
    }

    /**
     * Request microphone permission and initialize recording.
     */
    async init() {
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    sampleRate: 44100,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });

            // Setup audio context for visualization
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const source = this.audioContext.createMediaStreamSource(this.stream);
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;
            source.connect(this.analyser);

            // Setup waveform canvas
            this.waveformCanvas = document.getElementById('waveformCanvas');
            if (this.waveformCanvas) {
                this.waveformCtx = this.waveformCanvas.getContext('2d');
                this.waveformCanvas.width = this.waveformCanvas.offsetWidth * 2;
                this.waveformCanvas.height = this.waveformCanvas.offsetHeight * 2;
            }

            return true;
        } catch (err) {
            console.error('Microphone access denied:', err);
            alert('⚠️ Microphone access is required for cough screening.\nPlease allow microphone access and try again.');
            return false;
        }
    }

    /**
     * Start recording audio.
     */
    start() {
        if (!this.stream) {
            console.error('Stream not initialized. Call init() first.');
            return;
        }

        this.audioChunks = [];
        this.isRecording = true;
        this.startTime = Date.now();

        // Determine supported MIME type
        let mimeType = 'audio/webm';
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
            mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
            mimeType = 'audio/ogg;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/wav')) {
            mimeType = 'audio/wav';
        }

        this.mediaRecorder = new MediaRecorder(this.stream, { mimeType });

        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.audioChunks.push(event.data);
            }
        };

        this.mediaRecorder.start(100); // Collect data every 100ms

        // Start timer
        this.startTimer();

        // Start waveform visualization
        this.drawWaveform();
    }

    /**
     * Stop recording and return audio blob.
     */
    /**
     * Stop recording and return audio blob.
     */
    stop() {
        return new Promise((resolve) => {
            if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
                resolve(null);
                return;
            }

            this.isRecording = false;
            this.stopTimer();
            this.stopWaveform();

            this.mediaRecorder.onstop = async () => {
                try {
                    const mimeType = this.mediaRecorder.mimeType;
                    const rawBlob = new Blob(this.audioChunks, { type: mimeType });
                    
                    // Convert raw blob to ArrayBuffer
                    const arrayBuffer = await rawBlob.arrayBuffer();
                    
                    // Ensure we have a valid AudioContext
                    if (!this.audioContext || this.audioContext.state === 'closed') {
                        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                    } else if (this.audioContext.state === 'suspended') {
                        await this.audioContext.resume();
                    }
                    
                    // Decode the compressed audio (WebM/Ogg/etc.) to PCM AudioBuffer
                    const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
                    
                    // Encode the AudioBuffer to a standard 16-bit PCM WAV Blob
                    const wavBlob = audioBufferToWav(audioBuffer);
                    resolve(wavBlob);
                } catch (err) {
                    console.error('WAV conversion failed, falling back to raw recording format:', err);
                    const mimeType = this.mediaRecorder.mimeType;
                    const fallbackBlob = new Blob(this.audioChunks, { type: mimeType });
                    resolve(fallbackBlob);
                }
            };

            this.mediaRecorder.stop();
        });
    }

    /**
     * Cleanup resources.
     */
    cleanup() {
        this.stopTimer();
        this.stopWaveform();
        
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
            this.audioContext = null;
        }
        this.isRecording = false;
    }

    /**
     * Timer countdown display.
     */
    startTimer() {
        const timerText = document.getElementById('timer-text');
        const timerProgress = document.getElementById('timer-progress');
        
        this.timerInterval = setInterval(() => {
            const elapsed = (Date.now() - this.startTime) / 1000;
            const remaining = Math.max(0, this.maxDuration - elapsed);
            
            if (timerText) {
                timerText.textContent = `${Math.ceil(remaining)}s`;
            }
            if (timerProgress) {
                timerProgress.style.width = `${(elapsed / this.maxDuration) * 100}%`;
            }

            // Auto-stop at max duration
            if (remaining <= 0) {
                window.autoStopRecording();
            }
        }, 100);
    }

    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    /**
     * Draw live waveform visualization.
     */
    drawWaveform() {
        if (!this.analyser || !this.waveformCtx || !this.isRecording) return;

        const canvas = this.waveformCanvas;
        const ctx = this.waveformCtx;
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            if (!this.isRecording) return;
            this.animationFrame = requestAnimationFrame(draw);

            this.analyser.getByteTimeDomainData(dataArray);

            ctx.fillStyle = 'rgba(10, 14, 26, 0.3)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.lineWidth = 2;
            ctx.strokeStyle = '#00d4aa';
            ctx.shadowColor = '#00d4aa';
            ctx.shadowBlur = 8;
            ctx.beginPath();

            const sliceWidth = canvas.width / bufferLength;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = (v * canvas.height) / 2;

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
                x += sliceWidth;
            }

            ctx.lineTo(canvas.width, canvas.height / 2);
            ctx.stroke();
            ctx.shadowBlur = 0;
        };

        draw();
    }

    stopWaveform() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }
}

/**
 * Encodes an AudioBuffer into a standard 16-bit PCM WAV Blob.
 */
function audioBufferToWav(buffer) {
    let numOfChan = buffer.numberOfChannels,
        length = buffer.length * numOfChan * 2 + 44,
        bufferArr = new ArrayBuffer(length),
        view = new DataView(bufferArr),
        channels = [], i, sample,
        offset = 0,
        pos = 0;

    // Helper functions for binary writing
    function setUint16(data) {
        view.setUint16(pos, data, true);
        pos += 2;
    }

    function setUint32(data) {
        view.setUint32(pos, data, true);
        pos += 4;
    }

    // write WAV Headers
    setUint32(0x46464952);                         // "RIFF"
    setUint32(length - 8);                         // file length - 8
    setUint32(0x45564157);                         // "WAVE"

    setUint32(0x20746d66);                         // "fmt " chunk
    setUint32(16);                                 // chunk length
    setUint16(1);                                  // sample format (1 = raw PCM)
    setUint16(numOfChan);                          // channel count
    setUint32(buffer.sampleRate);                  // sample rate
    setUint32(buffer.sampleRate * numOfChan * 2);  // byte rate (sample rate * block align)
    setUint16(numOfChan * 2);                      // block align (channel count * bytes per sample)
    setUint16(16);                                 // bits per sample (16-bit PCM)

    setUint32(0x61746164);                         // "data" chunk
    setUint32(length - pos - 4);                   // chunk length

    // Gather channel arrays
    for (i = 0; i < numOfChan; i++) {
        channels.push(buffer.getChannelData(i));
    }

    // Interleave channels and scale sample to 16-bit signed integer
    while (pos < length) {
        for (i = 0; i < numOfChan; i++) {
            sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp to [-1.0, 1.0]
            sample = (sample < 0 ? sample * 0x8000 : sample * 0x7FFF); // scale to 16-bit signed int range
            view.setInt16(pos, sample, true); // write 16-bit sample (little endian)
            pos += 2;
        }
        offset++;
    }

    return new Blob([bufferArr], { type: 'audio/wav' });
}

// Export singleton
window.coughRecorder = new CoughRecorder();

