/**
 * CoughPrint — Main Application Logic
 * Handles screen transitions, API calls, results display, and particle effects.
 */

// ==================== SCREEN MANAGEMENT ====================

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const screen = document.getElementById(screenId);
    if (screen) {
        screen.classList.add('active');
    }
}

// ==================== RECORDING ====================

async function startRecording() {
    const recorder = window.coughRecorder;
    const initialized = await recorder.init();
    
    if (!initialized) return;
    
    showScreen('screen-recording');
    recorder.start();
}

async function stopRecording() {
    const recorder = window.coughRecorder;
    const audioBlob = await recorder.stop();
    recorder.cleanup();
    
    if (!audioBlob) {
        alert('Recording failed. Please try again.');
        showScreen('screen-landing');
        return;
    }
    
    // Show analyzing screen
    showScreen('screen-analyzing');
    animateAnalyzingSteps();
    
    // Upload and analyze
    await analyzeAudio(audioBlob);
}

// Auto-stop handler (called from recorder when timer hits 0)
window.autoStopRecording = async function() {
    await stopRecording();
};

// ==================== ANALYZING ANIMATION ====================

function animateAnalyzingSteps() {
    const steps = ['step-1', 'step-2', 'step-3', 'step-4'];
    steps.forEach((id, index) => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.remove('done');
            el.textContent = el.textContent.replace('✅', '⏳');
        }
        
        setTimeout(() => {
            if (el) {
                el.classList.add('done');
                el.textContent = el.textContent.replace('⏳', '✅');
            }
        }, (index + 1) * 600);
    });
}

// ==================== API CALLS ====================

async function analyzeAudio(audioBlob) {
    try {
        const formData = new FormData();
        formData.append('audio', audioBlob, 'cough.wav');
        
        const response = await fetch('/analyze', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.error) {
            throw new Error(result.error);
        }
        
        // Small delay for dramatic effect
        setTimeout(() => {
            displayResults(result);
        }, 800);
        
    } catch (error) {
        console.error('Analysis failed:', error);
        alert('⚠️ Analysis failed. Please try again.\n\nTip: Use Demo Mode for a guaranteed demo.');
        showScreen('screen-landing');
    }
}

async function runDemo(sampleType) {
    showScreen('screen-analyzing');
    animateAnalyzingSteps();
    
    try {
        const response = await fetch('/analyze-demo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sample_type: sampleType })
        });
        
        const result = await response.json();
        
        setTimeout(() => {
            displayResults(result);
        }, 500);
        
    } catch (error) {
        console.error('Demo failed:', error);
        alert('Demo mode failed. Check if server is running.');
        showScreen('screen-landing');
    }
}

// ==================== RESULTS DISPLAY ====================

function displayResults(result) {
    showScreen('screen-results');
    
    // Color map
    const colorMap = {
        'Healthy': '#00d4aa',
        'TB Suspected': '#ff4757',
        'Pneumonia': '#ffa502',
        'Asthma': '#ffd43b'
    };
    
    // Update banner
    const banner = document.getElementById('result-banner');
    const color = result.color || colorMap[result.prediction] || '#8892b0';
    banner.style.borderColor = color + '40';
    banner.style.background = `linear-gradient(135deg, ${color}10, ${color}05)`;
    
    document.getElementById('result-icon').textContent = result.icon || '⚪';
    document.getElementById('result-label').textContent = result.prediction;
    document.getElementById('result-label').style.color = color;
    document.getElementById('result-confidence').textContent = `${result.confidence}% confidence`;
    
    // Risk badge
    const riskBadge = document.getElementById('risk-badge');
    riskBadge.className = `risk-badge ${result.risk_level}`;
    document.getElementById('risk-text').textContent = `${result.risk_level.toUpperCase()} RISK`;
    
    // Probability bars
    const barsContainer = document.getElementById('probability-bars');
    barsContainer.innerHTML = '';
    
    const probs = result.probabilities || {};
    Object.entries(probs).forEach(([label, value], index) => {
        const barColor = colorMap[label] || '#8892b0';
        const iconMap = {
            'Healthy': '✅', 'TB Suspected': '🔴', 
            'Pneumonia': '🟠', 'Asthma': '🟡'
        };
        
        const item = document.createElement('div');
        item.className = 'prob-item';
        item.innerHTML = `
            <div class="prob-header">
                <span class="prob-label">${iconMap[label] || '⚪'} ${label}</span>
                <span class="prob-value" style="color: ${barColor}">${value}%</span>
            </div>
            <div class="prob-bar-bg">
                <div class="prob-bar-fill" style="background: ${barColor}"></div>
            </div>
        `;
        barsContainer.appendChild(item);
        
        // Animate bar fill
        setTimeout(() => {
            const fill = item.querySelector('.prob-bar-fill');
            fill.style.width = `${value}%`;
        }, 200 + index * 150);
    });
    
    // Spectrogram & Waveform
    const spectrogramCard = document.getElementById('spectrogram-card');
    const waveformCard = document.getElementById('waveform-card');
    
    if (result.spectrogram) {
        document.getElementById('spectrogram-img').src = `data:image/png;base64,${result.spectrogram}`;
        spectrogramCard.style.display = 'block';
    } else {
        spectrogramCard.style.display = 'none';
    }
    
    if (result.waveform) {
        document.getElementById('waveform-img').src = `data:image/png;base64,${result.waveform}`;
        waveformCard.style.display = 'block';
    } else {
        waveformCard.style.display = 'none';
    }
    
    // Recommendation
    document.getElementById('recommendation-text').textContent = result.recommendation || '';
    
    // Features & time
    document.getElementById('features-count').textContent = result.features_analyzed || 36;
    document.getElementById('processing-time').textContent = result.processing_time || '2.1';
    
    // Disclaimer
    document.getElementById('disclaimer-text').textContent = result.disclaimer || 
        '⚠️ This is an AI-powered screening tool, NOT a medical diagnosis.';
}

// ==================== UI HELPERS ====================

function resetApp() {
    showScreen('screen-landing');
}

function toggleDemoMode() {
    const panel = document.getElementById('demo-panel');
    panel.classList.toggle('hidden');
}

// ==================== PARTICLE BACKGROUND ====================

function initParticles() {
    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    let particles = [];
    
    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);
    
    // Create particles
    for (let i = 0; i < 50; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            size: Math.random() * 2 + 0.5,
            alpha: Math.random() * 0.3 + 0.05
        });
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            
            if (p.x < 0) p.x = canvas.width;
            if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height;
            if (p.y > canvas.height) p.y = 0;
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0, 212, 170, ${p.alpha})`;
            ctx.fill();
        });
        
        // Draw connections
        particles.forEach((a, i) => {
            particles.slice(i + 1).forEach(b => {
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                if (dist < 120) {
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.strokeStyle = `rgba(0, 212, 170, ${0.08 * (1 - dist / 120)})`;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            });
        });
        
        requestAnimationFrame(animate);
    }
    
    animate();
}

// ==================== INIT ====================

document.addEventListener('DOMContentLoaded', () => {
    initParticles();
    showScreen('screen-landing');
});
