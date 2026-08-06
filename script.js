/**
 * script.js
 * Premium Productivity Countdown Timer
 */

class SoundManager {
    constructor() {
        this.audioContext = null;
        this.isMuted = false;
        
        // Attempt to load mute state
        const stored = localStorage.getItem('timer-mute');
        if (stored !== null) {
            this.isMuted = stored === 'true';
        }
    }

    init() {
        if (!this.audioContext) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioContext = new AudioContext();
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        localStorage.setItem('timer-mute', this.isMuted);
        return this.isMuted;
    }

    playNotification() {
        if (this.isMuted) return;
        this.init();

        const ctx = this.audioContext;
        if (ctx.state === 'suspended') {
            ctx.resume();
        }

        // Play a pleasant, soft notification chime
        const oscillator1 = ctx.createOscillator();
        const oscillator2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator1.type = 'sine';
        oscillator2.type = 'triangle';
        
        // Frequencies for a pleasant major chord
        oscillator1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        oscillator2.frequency.setValueAtTime(659.25, ctx.currentTime); // E5

        gainNode.gain.setValueAtTime(0, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);

        oscillator1.connect(gainNode);
        oscillator2.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator1.start(ctx.currentTime);
        oscillator2.start(ctx.currentTime);
        
        oscillator1.stop(ctx.currentTime + 2);
        oscillator2.stop(ctx.currentTime + 2);
    }
}

class ParticleSystem {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        // Create initial particles
        for (let i = 0; i < 30; i++) {
            this.particles.push(this.createParticle());
        }
        
        this.animate();
    }
    
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    createParticle() {
        return {
            x: Math.random() * this.canvas.width,
            y: Math.random() * this.canvas.height,
            size: Math.random() * 3 + 1,
            speedX: (Math.random() - 0.5) * 0.5,
            speedY: (Math.random() - 0.5) * 0.5,
            opacity: Math.random() * 0.5 + 0.1
        };
    }
    
    animate() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Simple subtle particles
        const theme = document.documentElement.getAttribute('data-theme');
        const color = theme === 'dark' ? '255, 255, 255' : '100, 100, 150';

        this.particles.forEach(p => {
            p.x += p.speedX;
            p.y += p.speedY;
            
            if (p.x < 0) p.x = this.canvas.width;
            if (p.x > this.canvas.width) p.x = 0;
            if (p.y < 0) p.y = this.canvas.height;
            if (p.y > this.canvas.height) p.y = 0;
            
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(${color}, ${p.opacity})`;
            this.ctx.fill();
        });
        
        requestAnimationFrame(() => this.animate());
    }
}

// Confetti system for completion
class Confetti {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.colors = ['#8b5cf6', '#6366f1', '#ec4899', '#3b82f6', '#10b981'];
        this.active = false;
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }
    
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    fire() {
        this.active = true;
        this.particles = [];
        for (let i = 0; i < 150; i++) {
            this.particles.push({
                x: this.canvas.width / 2,
                y: this.canvas.height / 2 + 100,
                r: Math.random() * 6 + 4,
                dx: Math.random() * 20 - 10,
                dy: Math.random() * -20 - 5,
                color: this.colors[Math.floor(Math.random() * this.colors.length)],
                tilt: Math.floor(Math.random() * 10) - 10,
                tiltAngle: 0,
                tiltAngleIncr: (Math.random() * 0.07) + 0.05
            });
        }
        this.animate();
    }
    
    stop() {
        this.active = false;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    
    animate() {
        if (!this.active) return;
        requestAnimationFrame(() => this.animate());
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        let alive = false;
        
        this.particles.forEach(p => {
            if (p.y < this.canvas.height + 50) alive = true;
            
            p.tiltAngle += p.tiltAngleIncr;
            p.y += (Math.cos(p.tiltAngle) + p.dy + p.r / 2) / 2;
            p.x += Math.sin(p.tiltAngle) * 2 + p.dx;
            p.dy += 0.2; // Gravity
            
            this.ctx.beginPath();
            this.ctx.lineWidth = p.r;
            this.ctx.strokeStyle = p.color;
            this.ctx.moveTo(p.x + p.tilt + p.r, p.y);
            this.ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r);
            this.ctx.stroke();
        });
        
        if (!alive) this.active = false;
    }
}

class TimerApp {
    constructor() {
        // State
        this.state = 'setup'; // 'setup', 'running', 'paused', 'finished'
        this.totalMs = 0;
        this.remainingMs = 0;
        this.endTime = null;
        this.rafId = null;
        
        // Progress Ring Constants
        this.circle = document.querySelector('.progress-ring__circle');
        // Retrieve dasharray from computed style to be responsive if needed, 
        // but hardcoded 1194 or 754 in CSS. Let's compute it.
        const r = this.circle.getAttribute('r');
        this.circumference = r * 2 * Math.PI;
        this.circle.style.strokeDasharray = `${this.circumference} ${this.circumference}`;
        this.circle.style.strokeDashoffset = this.circumference;
        
        // Sound & FX
        this.soundManager = new SoundManager();
        this.bgParticles = new ParticleSystem('particles-canvas');
        this.confetti = new Confetti('confetti-canvas');
        
        // DOM Elements
        this.el = {
            setupView: document.getElementById('setup-view'),
            runningView: document.getElementById('running-view'),
            setupControls: document.getElementById('setup-controls'),
            runningControls: document.getElementById('running-controls'),
            completionOverlay: document.getElementById('completion-overlay'),
            
            inH: document.getElementById('input-hours'),
            inM: document.getElementById('input-minutes'),
            inS: document.getElementById('input-seconds'),
            
            dispH: document.getElementById('display-hours'),
            dispM: document.getElementById('display-minutes'),
            dispS: document.getElementById('display-seconds'),
            progressText: document.getElementById('progress-text'),
            
            btnStart: document.getElementById('btn-start'),
            btnPauseRes: document.getElementById('btn-pause-resume'),
            btnStop: document.getElementById('btn-stop'),
            btnReset: document.getElementById('btn-reset'),
            btnDismiss: document.getElementById('btn-dismiss'),
            btnTheme: document.getElementById('btn-theme'),
            btnMute: document.getElementById('btn-mute'),
            btnFullscreen: document.getElementById('btn-fullscreen'),
            
            btnSub1m: document.getElementById('btn-sub-1m'),
            btnAdd1m: document.getElementById('btn-add-1m'),
            btnAdd5m: document.getElementById('btn-add-5m')
        };
        
        this.initTheme();
        this.updateMuteIcon();
        this.bindEvents();
        this.loadState();
    }
    
    initTheme() {
        const storedTheme = localStorage.getItem('timer-theme');
        if (storedTheme) {
            document.documentElement.setAttribute('data-theme', storedTheme);
        } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
            document.documentElement.setAttribute('data-theme', 'light');
        }
    }
    
    toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('timer-theme', next);
    }
    
    updateMuteIcon() {
        const muted = this.soundManager.isMuted;
        this.el.btnMute.innerHTML = muted ? 
            `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="1" y1="1" x2="23" y2="23"></line><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>` : 
            `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.log(`Error attempting to enable full-screen mode: ${err.message}`);
            });
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    }

    bindEvents() {
        this.el.btnStart.addEventListener('click', () => this.start());
        this.el.btnPauseRes.addEventListener('click', () => this.togglePause());
        this.el.btnStop.addEventListener('click', () => this.stop());
        this.el.btnReset.addEventListener('click', () => this.reset());
        this.el.btnDismiss.addEventListener('click', () => this.dismissCompletion());
        
        this.el.btnTheme.addEventListener('click', () => this.toggleTheme());
        this.el.btnMute.addEventListener('click', () => {
            this.soundManager.toggleMute();
            this.updateMuteIcon();
        });
        this.el.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());
        
        // Presets
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const mins = parseInt(e.target.getAttribute('data-min'));
                this.setInputs(0, mins, 0);
            });
        });
        
        // Time Adjustments
        this.el.btnSub1m.addEventListener('click', () => this.adjustTime(-60000));
        this.el.btnAdd1m.addEventListener('click', () => this.adjustTime(60000));
        this.el.btnAdd5m.addEventListener('click', () => this.adjustTime(300000));
        
        // Input formatting
        const padInput = (e) => {
            let val = parseInt(e.target.value) || 0;
            if (val < 0) val = 0;
            if (e.target.id === 'input-hours' && val > 99) val = 99;
            if (e.target.id !== 'input-hours' && val > 59) val = 59;
            e.target.value = val.toString().padStart(2, '0');
        };
        this.el.inH.addEventListener('blur', padInput);
        this.el.inM.addEventListener('blur', padInput);
        this.el.inS.addEventListener('blur', padInput);
        
        // Keyboard shortcuts
        window.addEventListener('keydown', (e) => {
            // Ignore if typing in an input
            if (document.activeElement.tagName === 'INPUT') {
                if (e.key === 'Enter') {
                    this.el.inH.blur();
                    this.el.inM.blur();
                    this.el.inS.blur();
                    this.start();
                }
                return;
            }
            
            switch (e.key.toLowerCase()) {
                case ' ':
                    e.preventDefault();
                    if (this.state === 'running' || this.state === 'paused') this.togglePause();
                    break;
                case 'enter':
                    if (this.state === 'setup') this.start();
                    else if (this.state === 'finished') this.dismissCompletion();
                    break;
                case 'r':
                    if (this.state !== 'setup') this.reset();
                    break;
                case 'f':
                    this.toggleFullscreen();
                    break;
                case 'm':
                    this.soundManager.toggleMute();
                    this.updateMuteIcon();
                    break;
                case 'escape':
                    if (this.state === 'finished') {
                        this.dismissCompletion();
                    } else if (this.state === 'running' || this.state === 'paused') {
                        this.stop();
                    }
                    break;
            }
        });

        // Handle resize for progress ring
        window.addEventListener('resize', () => {
            setTimeout(() => {
                const r = this.circle.getAttribute('r');
                this.circumference = r * 2 * Math.PI;
                this.circle.style.strokeDasharray = `${this.circumference} ${this.circumference}`;
                this.updateRing();
            }, 100);
        });
    }
    
    setInputs(h, m, s) {
        this.el.inH.value = h.toString().padStart(2, '0');
        this.el.inM.value = m.toString().padStart(2, '0');
        this.el.inS.value = s.toString().padStart(2, '0');
    }
    
    getInputMs() {
        const h = parseInt(this.el.inH.value) || 0;
        const m = parseInt(this.el.inM.value) || 0;
        const s = parseInt(this.el.inS.value) || 0;
        return (h * 3600 + m * 60 + s) * 1000;
    }
    
    adjustTime(ms) {
        if (this.state !== 'running' && this.state !== 'paused') return;
        
        this.remainingMs += ms;
        if (this.remainingMs <= 0) {
            this.remainingMs = 0;
            this.finish();
            return;
        }
        
        if (this.remainingMs > this.totalMs) {
            this.totalMs = this.remainingMs; // Increase total so ring doesn't look weird
        }
        
        if (this.state === 'running') {
            this.endTime = Date.now() + this.remainingMs;
        }
        
        this.updateDisplay();
        this.saveState();
    }
    
    start() {
        if (this.state === 'setup') {
            this.totalMs = this.getInputMs();
            this.remainingMs = this.totalMs;
            
            if (this.totalMs <= 0) return; // Don't start 0 timer
        }
        
        if (this.remainingMs <= 0) return;
        
        this.soundManager.init(); // Initialize audio context on user interaction
        
        this.state = 'running';
        this.endTime = Date.now() + this.remainingMs;
        
        this.el.btnPauseRes.textContent = 'Pause';
        
        this.switchToRunningView();
        this.loop();
        this.saveState();
    }
    
    togglePause() {
        if (this.state === 'running') {
            this.state = 'paused';
            cancelAnimationFrame(this.rafId);
            this.remainingMs = this.endTime - Date.now();
            this.el.btnPauseRes.textContent = 'Resume';
            document.title = 'Paused - Timer';
            this.updateDisplay(); // one last update
        } else if (this.state === 'paused') {
            this.state = 'running';
            this.endTime = Date.now() + this.remainingMs;
            this.el.btnPauseRes.textContent = 'Pause';
            this.loop();
        }
        this.saveState();
    }
    
    stop() {
        this.state = 'setup'; // Conceptually maps to IDLE/STOPPED
        cancelAnimationFrame(this.rafId);
        
        // Reset the timer display (inputs) to 00:00:00
        this.setInputs(0, 0, 0);
        
        // Switch back to setup UI where editing is enabled and running buttons disabled
        this.switchToSetupView();
        
        // Reset the circular progress animation to 100% (fully drawn)
        this.circle.style.strokeDashoffset = 0; 
        
        document.title = 'Focus Timer';
        
        // Clear saved timer data (remainingTime, running state, etc.)
        this.clearState();
    }
    
    reset() {
        this.remainingMs = this.totalMs;
        
        if (this.state === 'running') {
            this.endTime = Date.now() + this.remainingMs;
        } else if (this.state === 'paused') {
            this.updateDisplay();
        }
        
        this.circle.style.strokeDashoffset = 0;
        this.saveState();
    }
    
    finish() {
        this.state = 'finished';
        cancelAnimationFrame(this.rafId);
        this.remainingMs = 0;
        this.updateDisplay();
        
        document.title = "Time's Up!";
        this.soundManager.playNotification();
        
        this.el.completionOverlay.classList.remove('hidden');
        this.confetti.fire();
        
        this.clearState();
    }
    
    dismissCompletion() {
        this.el.completionOverlay.classList.add('hidden');
        this.confetti.stop();
        this.stop();
    }
    
    loop() {
        if (this.state !== 'running') return;
        
        const now = Date.now();
        this.remainingMs = this.endTime - now;
        
        if (this.remainingMs <= 0) {
            this.remainingMs = 0;
            this.finish();
            return;
        }
        
        this.updateDisplay();
        
        // Save state occasionally (every ~1 sec) instead of every frame to reduce I/O
        if (Math.floor(this.remainingMs / 1000) % 5 === 0 && Math.random() < 0.05) {
            this.saveState();
        }
        
        this.rafId = requestAnimationFrame(() => this.loop());
    }
    
    updateDisplay() {
        const totalSeconds = Math.ceil(this.remainingMs / 1000);
        
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = totalSeconds % 60;
        
        const hStr = h.toString().padStart(2, '0');
        const mStr = m.toString().padStart(2, '0');
        const sStr = s.toString().padStart(2, '0');
        
        if (this.el.dispH.textContent !== hStr) this.el.dispH.textContent = hStr;
        if (this.el.dispM.textContent !== mStr) this.el.dispM.textContent = mStr;
        if (this.el.dispS.textContent !== sStr) this.el.dispS.textContent = sStr;
        
        // Update Title
        if (h > 0) {
            document.title = `${hStr}:${mStr}:${sStr} Remaining`;
        } else {
            document.title = `${mStr}:${sStr} Remaining`;
        }
        
        this.updateRing();
    }
    
    updateRing() {
        if (this.totalMs <= 0) return;
        
        const percent = this.remainingMs / this.totalMs;
        const offset = this.circumference - (percent * this.circumference);
        this.circle.style.strokeDashoffset = offset;
        
        // Update text progress
        this.el.progressText.textContent = `${Math.ceil(percent * 100)}%`;
    }
    
    switchToRunningView() {
        this.el.setupView.classList.remove('active');
        this.el.setupControls.classList.remove('active');
        
        this.el.runningView.classList.add('active');
        this.el.runningControls.classList.add('active');
        
        // Initial setup for the ring animation
        const percent = this.remainingMs / this.totalMs;
        const offset = this.circumference - (percent * this.circumference);
        
        // Disable transition momentarily to snap to correct starting position
        this.circle.style.transition = 'none';
        this.circle.style.strokeDashoffset = offset;
        
        // Re-enable transition
        setTimeout(() => {
            this.circle.style.transition = 'stroke-dashoffset 1s linear, color 0.5s ease';
            this.updateDisplay();
        }, 50);
    }
    
    switchToSetupView() {
        this.el.runningView.classList.remove('active');
        this.el.runningControls.classList.remove('active');
        
        this.el.setupView.classList.add('active');
        this.el.setupControls.classList.add('active');
    }
    
    // --- Local Storage Management ---
    
    saveState() {
        if (this.state === 'setup' || this.state === 'finished') return;
        
        const stateObj = {
            state: this.state,
            totalMs: this.totalMs,
            remainingMs: this.remainingMs,
            endTime: this.endTime,
            lastSaved: Date.now()
        };
        
        localStorage.setItem('timer-state', JSON.stringify(stateObj));
    }
    
    loadState() {
        const savedStr = localStorage.getItem('timer-state');
        if (!savedStr) return;
        
        try {
            const saved = JSON.parse(savedStr);
            const now = Date.now();
            
            if (saved.state === 'running') {
                this.totalMs = saved.totalMs;
                this.endTime = saved.endTime;
                this.remainingMs = this.endTime - now;
                
                if (this.remainingMs > 0) {
                    this.state = 'running';
                    this.switchToRunningView();
                    this.loop();
                } else {
                    this.clearState();
                }
            } else if (saved.state === 'paused') {
                this.totalMs = saved.totalMs;
                this.remainingMs = saved.remainingMs;
                
                // Adjust if for some reason time is negative
                if (this.remainingMs <= 0) {
                    this.clearState();
                    return;
                }
                
                this.state = 'paused';
                this.el.btnPauseRes.textContent = 'Resume';
                this.switchToRunningView();
                this.updateDisplay();
            }
        } catch(e) {
            this.clearState();
        }
    }
    
    clearState() {
        localStorage.removeItem('timer-state');
    }
}

// Initialize App directly (module scripts run after DOM is parsed)
window.app = new TimerApp();
