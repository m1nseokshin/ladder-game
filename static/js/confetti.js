/* 화면 전체에 터지는 색종이(Confetti) 효과 */
class ConfettiCannon {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.particles = [];
        this.raf = null;
        this.colors = [
            "#ff6b6b", "#4dabf7", "#ffd43b", "#51cf66", "#fcc419",
            "#ff922b", "#cc5de8", "#20c997", "#fa5252", "#845ef7",
            "#f06595", "#339af0",
        ];
        this.init();
    }

    init() {
        const canvas = document.createElement("canvas");
        canvas.id = "confetti-canvas";
        Object.assign(canvas.style, {
            position: "fixed",
            inset: "0",
            width: "100vw",
            height: "100vh",
            pointerEvents: "none",
            zIndex: "10001",
        });
        document.body.appendChild(canvas);

        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.resize();
        window.addEventListener("resize", () => this.resize());
    }

    resize() {
        if (!this.canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        this.canvas.width = Math.floor(window.innerWidth * dpr);
        this.canvas.height = Math.floor(window.innerHeight * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    makeParticle(x, y, angleMin, angleMax, speedMin, speedMax) {
        const angle = (Math.random() * (angleMax - angleMin) + angleMin) * (Math.PI / 180);
        const speed = Math.random() * (speedMax - speedMin) + speedMin;

        return {
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rotation: Math.random() * 360,
            spin: (Math.random() - 0.5) * 14,
            size: Math.random() * 8 + 6,
            color: this.colors[Math.floor(Math.random() * this.colors.length)],
            alpha: 1,
            gravity: 0.19,
            decay: Math.random() * 0.003 + 0.004,
            shape: Math.random() > 0.3 ? "rect" : "circle",
            tilt: Math.random() * 10,
            tiltSpeed: Math.random() * 0.12 + 0.04,
        };
    }

    fire(count = 160) {
        if (!this.canvas) return;
        this.resize();

        const w = window.innerWidth;
        const h = window.innerHeight;

        // 좌측 아래 대포
        for (let i = 0; i < count * 0.4; i++) {
            this.particles.push(this.makeParticle(w * 0.08, h * 0.92, -82, -22, 12, 24));
        }
        // 우측 아래 대포
        for (let i = 0; i < count * 0.4; i++) {
            this.particles.push(this.makeParticle(w * 0.92, h * 0.92, -158, -98, 12, 24));
        }
        // 중앙 상단 폭발
        for (let i = 0; i < count * 0.3; i++) {
            this.particles.push(this.makeParticle(w * 0.5, h * 0.38, 0, 360, 4, 15));
        }

        if (!this.raf) this.animate();
    }

    animate() {
        this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];

            p.vx *= 0.985;
            p.vy += p.gravity;
            p.x += p.vx;
            p.y += p.vy;
            p.rotation += p.spin;
            p.tilt += p.tiltSpeed;
            p.alpha -= p.decay;

            if (p.alpha <= 0 || p.y > window.innerHeight + 60) {
                this.particles.splice(i, 1);
                continue;
            }

            this.ctx.save();
            this.ctx.translate(p.x, p.y);
            this.ctx.rotate((p.rotation * Math.PI) / 180);
            this.ctx.globalAlpha = Math.max(0, p.alpha);
            this.ctx.fillStyle = p.color;

            if (p.shape === "rect") {
                const height = p.size * 0.5 * Math.sin(p.tilt);
                this.ctx.fillRect(-p.size / 2, -height / 2, p.size, height);
            } else {
                this.ctx.beginPath();
                this.ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
                this.ctx.fill();
            }

            this.ctx.restore();
        }

        if (this.particles.length > 0) {
            this.raf = requestAnimationFrame(() => this.animate());
        } else {
            this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            this.raf = null;
        }
    }
}

window.confetti = new ConfettiCannon();
