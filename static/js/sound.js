/* Web Audio API 사운드 엔진
   - 외부 음원 없이 브라우저에서 바로 합성한다.
   - 첫 사용자 클릭 이후 AudioContext 를 활성화한다. */
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.lastStepAt = 0;
    }

    unlock() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    get ready() {
        return !!this.ctx && this.ctx.state === "running";
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    /* 이동 틱 — 너무 자주 울리지 않도록 살짝 제한 */
    playStep() {
        if (this.muted) return;
        this.unlock();
        if (!this.ready) return;

        const now = this.ctx.currentTime;
        if (now - this.lastStepAt < 0.045) return;
        this.lastStepAt = now;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);

        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

        osc.connect(gain).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
    }

    /* 가로선을 꺾을 때 나는 '뿅' 소리 */
    playTurn() {
        if (this.muted) return;
        this.unlock();
        if (!this.ready) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

        osc.connect(gain).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    /* 한 명이 도착했을 때의 짧은 딩 */
    playArrive() {
        if (this.muted) return;
        this.unlock();
        if (!this.ready) return;

        const now = this.ctx.currentTime;
        [880, 1320].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + i * 0.08);
            gain.gain.setValueAtTime(0.001, now + i * 0.08);
            gain.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.35);
            osc.connect(gain).connect(this.ctx.destination);
            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 0.38);
        });
    }

    /* 브라스 느낌의 단일 음 */
    playBrassNote(freq, startTime, duration, volume = 0.16) {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc1.type = "sawtooth";
        osc2.type = "square";

        osc1.frequency.setValueAtTime(freq, startTime);
        osc2.frequency.setValueAtTime(freq * 1.004, startTime);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(freq * 1.6, startTime);
        filter.frequency.exponentialRampToValueAtTime(freq * 4.6, startTime + 0.06);
        filter.frequency.exponentialRampToValueAtTime(freq * 2.0, startTime + duration);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(volume, startTime + 0.035);
        gain.gain.setValueAtTime(volume * 0.9, startTime + duration - 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain).connect(this.ctx.destination);

        osc1.start(startTime);
        osc2.start(startTime);
        osc1.stop(startTime + duration);
        osc2.stop(startTime + duration);
    }

    /* 최종 팡파레 */
    playFanfare() {
        if (this.muted) return;
        this.unlock();
        if (!this.ready) return;

        const now = this.ctx.currentTime + 0.02;

        const melody = [
            [523.25, 0.00, 0.12, 0.20],
            [523.25, 0.14, 0.12, 0.20],
            [523.25, 0.28, 0.12, 0.20],
            [659.25, 0.44, 0.36, 0.25],
            [587.33, 0.88, 0.12, 0.20],
            [659.25, 1.02, 0.12, 0.22],
            [783.99, 1.18, 0.62, 0.28],
            [523.25, 1.92, 0.85, 0.18],
            [659.25, 1.92, 0.85, 0.20],
            [783.99, 1.92, 0.85, 0.22],
            [1046.50, 1.92, 0.95, 0.24],
        ];

        melody.forEach(([freq, offset, duration, volume]) => {
            this.playBrassNote(freq, now + offset, duration, volume);
        });

        this.playCymbal(now + 1.92);
    }

    playCymbal(startTime) {
        const length = Math.floor(this.ctx.sampleRate * 0.8);
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(6200, startTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.22, startTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.7);

        noise.connect(filter).connect(gain).connect(this.ctx.destination);
        noise.start(startTime);
        noise.stop(startTime + 0.75);
    }
}

window.soundEngine = new SoundEngine();
