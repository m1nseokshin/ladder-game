/* 사다리타기 게임 프론트엔드
   - /api/generate 에서 사다리 데이터를 받아 Canvas 로 그린다.
   - 참가자를 한 명씩 또는 전부 동시에 내려보낼 수 있다.
   - 모두 도착하면 팡파레 + 색종이 + 결과 팝업이 열린다. */

const PLAYER_COLORS = [
    "#ff6b6b", "#4dabf7", "#51cf66", "#fcc419", "#ff922b", "#845ef7",
    "#20c997", "#f06595", "#339af0", "#fab005", "#12b886", "#e64980",
];

const PRESETS = [
    {
        names: ["민석", "지수", "준호", "서연", "태현", "유진", "도윤", "예은"],
        results: ["내가 쏜다 💸", "커피 쏘기 ☕", "무료 식사 😋", "심부름 하기 🏃",
            "후식 쏘기 🍦", "면제 통과 🍀", "밥만 먹기 🍚", "테이블 정리 🧹"],
    },
    {
        names: ["참가자 A", "참가자 B", "참가자 C", "참가자 D", "참가자 E", "참가자 F"],
        results: ["1등 대박 🎁", "2등 상품권 🎫", "3등 간식 🍫",
            "아쉬운 꽝 😭", "다음 기회 ☘️", "벌칙 수행 ⚡"],
    },
    {
        names: ["팀원 1", "팀원 2", "팀원 3", "팀원 4", "팀원 5"],
        results: ["발표자 🎤", "자료 조사 📚", "PPT 제작 💻", "서기 기록 📝", "다과 준비 🍪"],
    },
];

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 12;

function polylineLength(points) {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
        total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return total;
}

function pointAlong(points, distance) {
    if (distance <= 0) return [points[0]];
    let remain = distance;
    const out = [points[0]];

    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);

        if (remain <= len) {
            const t = len === 0 ? 0 : remain / len;
            out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
            return out;
        }
        remain -= len;
        out.push(b);
    }
    return out;
}

function segmentAt(points, distance) {
    let remain = distance;
    for (let i = 1; i < points.length; i++) {
        const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
        if (remain <= len) return i;
        remain -= len;
    }
    return points.length - 1;
}

class LadderGame {
    constructor() {
        this.numPlayers = 4;
        this.data = null;
        this.completed = new Set();
        this.runners = new Map();
        this.celebrated = false;
        this.busy = false;
        this.raf = null;
        this.lastTs = 0;
        this.trackWidth = 0;
        this.canvasHeight = 520;
        this.coords = null;
        this.playerEls = [];
        this.prizeEls = [];
        this.inputEls = [];

        this.cacheDom();
        this.bindEvents();
        this.renderInputs(this.defaultNames(), this.defaultResults());
        this.generate();
    }

    cacheDom() {
        const $ = (id) => document.getElementById(id);
        this.canvas = $("ladderCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.track = $("track");
        this.scroller = $("boardScroll");
        this.playersRow = $("playersRow");
        this.prizesRow = $("prizesRow");
        this.namesRow = $("namesRow");
        this.resultsRow = $("resultsRow");
        this.countOutput = $("playerCount");
        this.statusEl = $("status");

        this.btnMinus = $("btnMinus");
        this.btnPlus = $("btnPlus");
        this.btnPreset = $("btnPreset");
        this.btnShuffle = $("btnShuffle");
        this.btnMute = $("btnMute");
        this.btnReset = $("btnReset");
        this.btnStartAll = $("btnStartAll");

        this.modal = $("resultModal");
        this.modalList = $("resultList");
        this.btnModalClose = $("modalClose");
        this.btnAgain = $("btnAgain");
        this.btnCopy = $("btnCopy");
    }

    bindEvents() {
        this.btnMinus.addEventListener("click", () => this.changeCount(-1));
        this.btnPlus.addEventListener("click", () => this.changeCount(1));

        this.btnShuffle.addEventListener("click", () => this.generate());
        this.btnPreset.addEventListener("click", () => this.applyPreset());
        this.btnReset.addEventListener("click", () => this.reset());
        this.btnStartAll.addEventListener("click", () => this.startAll());

        this.btnMute.addEventListener("click", () => {
            const muted = window.soundEngine.toggleMute();
            this.btnMute.classList.toggle("muted", muted);
            this.btnMute.setAttribute("aria-pressed", String(muted));
            this.btnMute.textContent = muted ? "🔇 음소거" : "🔊 사운드";
        });

        this.btnModalClose.addEventListener("click", () => this.closeModal());
        this.btnAgain.addEventListener("click", () => {
            this.closeModal();
            this.generate();
        });
        this.btnCopy.addEventListener("click", () => this.copyResults());

        this.modal.addEventListener("click", (event) => {
            if (event.target === this.modal) this.closeModal();
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && this.modal.classList.contains("is-open")) {
                this.closeModal();
            }
        });

        let resizeTimer = null;
        window.addEventListener("resize", () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => this.layout(), 120);
        });

        if (window.ResizeObserver) {
            new ResizeObserver(() => {
                clearTimeout(this._roTimer);
                this._roTimer = setTimeout(() => this.layout(), 140);
            }).observe(this.scroller);
        }
    }

    /* ── 입력 필드 ─────────────────────────────── */
    defaultNames() {
        return Array.from({ length: this.numPlayers }, (_, i) => `참가자 ${i + 1}`);
    }

    defaultResults() {
        const pool = ["당첨 🎉", "꽝 😭", "커피 ☕", "간식 🍪", "발표 🎤",
            "설거지 🧽", "면제 🍀", "벌칙 ⚡"];
        return Array.from({ length: this.numPlayers }, (_, i) => pool[i % pool.length]);
    }

    renderInputs(names, results) {
        this.namesRow.innerHTML = "";
        this.resultsRow.innerHTML = "";
        this.inputEls = [];

        for (let i = 0; i < this.numPlayers; i++) {
            const color = PLAYER_COLORS[i % PLAYER_COLORS.length];

            const nameField = document.createElement("label");
            nameField.className = "field";
            const badge = document.createElement("span");
            badge.className = "field-num";
            badge.style.background = color;
            badge.textContent = i + 1;
            const nameInput = document.createElement("input");
            nameInput.type = "text";
            nameInput.maxLength = 16;
            nameInput.value = names[i] ?? `참가자 ${i + 1}`;
            nameInput.placeholder = `참가자 ${i + 1}`;
            nameInput.setAttribute("aria-label", `${i + 1}번 참가자 이름`);
            nameInput.addEventListener("input", () => this.onNameInput(i, nameInput.value));
            nameInput.addEventListener("keydown", (event) => {
                if (event.key === "Enter") this.generate();
            });
            nameField.append(badge, nameInput);
            this.namesRow.appendChild(nameField);

            const resultField = document.createElement("label");
            resultField.className = "field";
            const resultInput = document.createElement("input");
            resultInput.type = "text";
            resultInput.maxLength = 18;
            resultInput.value = results[i] ?? `결과 ${i + 1}`;
            resultInput.placeholder = `결과 ${i + 1}`;
            resultInput.setAttribute("aria-label", `${i + 1}번 결과`);
            resultInput.addEventListener("input", () => this.onResultInput(i, resultInput.value));
            resultInput.addEventListener("keydown", (event) => {
                if (event.key === "Enter") this.generate();
            });
            resultField.append(resultInput);
            this.resultsRow.appendChild(resultField);

            this.inputEls.push({ name: nameInput, result: resultInput });
        }

        this.countOutput.textContent = this.numPlayers;
        this.btnMinus.disabled = this.numPlayers <= MIN_PLAYERS;
        this.btnPlus.disabled = this.numPlayers >= MAX_PLAYERS;
    }

    collectInputs() {
        return {
            names: this.inputEls.map((pair, i) => pair.name.value.trim() || `참가자 ${i + 1}`),
            results: this.inputEls.map((pair, i) => pair.result.value.trim() || `결과 ${i + 1}`),
        };
    }

    onNameInput(index, value) {
        if (!this.data) return;
        const name = value.trim() || `참가자 ${index + 1}`;
        this.data.names[index] = name;
        if (this.data.matches[index]) this.data.matches[index].name = name;
        const label = this.playerEls[index]?.querySelector(".chip-label");
        if (label) label.textContent = name;
    }

    onResultInput(index, value) {
        if (!this.data) return;
        const result = value.trim() || `결과 ${index + 1}`;
        this.data.results[index] = result;
        this.data.matches.forEach((match) => {
            if (match.targetIndex === index) match.result = result;
        });
        const card = this.prizeEls[index];
        if (card) {
            card.title = result;
            card.querySelector(".prize-text").textContent = result;
        }
    }

    changeCount(delta) {
        const next = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, this.numPlayers + delta));
        if (next === this.numPlayers) return;

        const { names, results } = this.collectInputs();
        this.numPlayers = next;

        const nextNames = Array.from({ length: next }, (_, i) => names[i] ?? `참가자 ${i + 1}`);
        const nextResults = Array.from({ length: next }, (_, i) => results[i] ?? `결과 ${i + 1}`);
        this.renderInputs(nextNames, nextResults);
        this.generate();
    }

    applyPreset() {
        const preset = PRESETS[Math.floor(Math.random() * PRESETS.length)];
        this.numPlayers = preset.names.length;
        this.renderInputs(preset.names, preset.results);
        this.generate();
    }

    /* ── 서버에서 사다리 받기 ─────────────────── */
    async generate() {
        if (this.busy) return;
        this.busy = true;
        this.setBusyState(true);
        this.setStatus("사다리를 섞는 중…");

        const { names, results } = this.collectInputs();

        try {
            let payload;

            if (typeof window.generateLadderData === "function") {
                // GitHub Pages 같은 정적 호스팅: 서버 없이 브라우저에서 생성
                payload = window.generateLadderData(names, results);
            } else {
                const response = await fetch("/api/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ names, results }),
                });
                if (!response.ok) throw new Error(`서버 오류 (${response.status})`);
                payload = await response.json();
            }

            this.data = payload;
            this.numPlayers = this.data.num_players;
            this.stopAnimation();
            this.completed.clear();
            this.runners.clear();
            this.celebrated = false;

            this.renderBoard();
            this.layout();
            this.setStatus("준비 완료! 이름을 누르거나 ‘전체 출발’을 눌러보세요.");
        } catch (error) {
            console.error(error);
            this.setStatus(`사다리를 만들지 못했어요: ${error.message}`, true);
        } finally {
            this.busy = false;
            this.setBusyState(false);
        }
    }

    setBusyState(busy) {
        [this.btnShuffle, this.btnPreset, this.btnStartAll].forEach((btn) => {
            btn.disabled = busy;
        });
        this.btnMinus.disabled = busy || this.numPlayers <= MIN_PLAYERS;
        this.btnPlus.disabled = busy || this.numPlayers >= MAX_PLAYERS;
    }

    /* ── 보드 그리기 ───────────────────────────── */
    renderBoard() {
        this.playersRow.innerHTML = "";
        this.prizesRow.innerHTML = "";
        this.playerEls = [];
        this.prizeEls = [];

        this.data.names.forEach((name, index) => {
            const color = PLAYER_COLORS[index % PLAYER_COLORS.length];

            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "player-chip";
            chip.style.setProperty("--c", color);
            chip.innerHTML = '<span class="chip-dot"></span><span class="chip-label"></span>';
            chip.querySelector(".chip-label").textContent = name;
            chip.title = `${name} 사다리 타기`;
            chip.addEventListener("click", () => this.startPlayer(index));
            this.playersRow.appendChild(chip);
            this.playerEls.push(chip);
        });

        this.data.results.forEach((result, index) => {
            const card = document.createElement("div");
            card.className = "prize";
            card.title = result;
            card.innerHTML = '<span class="prize-text"></span><span class="prize-mask">?</span>';
            card.querySelector(".prize-text").textContent = result;
            this.prizesRow.appendChild(card);
            this.prizeEls.push(card);
        });
    }

    layout() {
        if (!this.data) return;

        const n = this.data.num_players;
        const available = Math.max(300, this.scroller.clientWidth - 4);

        const paddingX = 84;
        let gap = (available - paddingX * 2) / Math.max(1, n - 1);
        gap = Math.max(62, Math.min(gap, 168));

        const needed = (n - 1) * gap + paddingX * 2;
        const width = needed <= available ? Math.min(available, Math.max(needed, 340)) : needed;

        this.trackWidth = width;
        this.track.style.width = `${width}px`;

        const height = window.innerWidth < 640 ? 450 : 520;
        this.canvasHeight = height;

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        this.canvas.width = Math.round(width * dpr);
        this.canvas.height = Math.round(height * dpr);
        this.canvas.style.width = `${width}px`;
        this.canvas.style.height = `${height}px`;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        this.coords = this.makeCoords(width, height, n);
        this.placeLabels(gap);

        // 화면 크기가 바뀌면 진행 중인 경로의 픽셀 좌표도 다시 계산한다.
        this.runners.forEach((runner) => {
            runner.points = this.pathToPoints(this.data.paths[runner.index]);
            runner.total = polylineLength(runner.points);
            runner.speed = Math.max(190, runner.total / 2.1);
        });

        this.draw();
    }

    makeCoords(width, height, n) {
        const levels = this.data.levels;
        const paddingX = 84;
        const paddingTop = 30;
        const paddingBottom = 30;
        const colGap = (width - paddingX * 2) / Math.max(1, n - 1);
        const levelGap = (height - paddingTop - paddingBottom) / Math.max(1, levels - 1);

        return {
            levels,
            getX: (col) => paddingX + col * colGap,
            getY: (level) => paddingTop + level * levelGap,
            colGap,
        };
    }

    placeLabels(gap) {
        const maxWidth = Math.max(46, Math.min(132, gap - 8));
        const compact = maxWidth < 92;
        const { getX } = this.coords;

        this.playerEls.forEach((chip, i) => {
            chip.style.left = `${getX(i)}px`;
            chip.style.maxWidth = `${maxWidth}px`;
            chip.classList.toggle("compact", compact);
        });
        this.prizeEls.forEach((card, i) => {
            card.style.left = `${getX(i)}px`;
            card.style.maxWidth = `${maxWidth}px`;
            card.style.minWidth = `${Math.min(74, maxWidth)}px`;
            card.classList.toggle("compact", compact);
        });
    }

    pathToPoints(path) {
        const { getX, getY } = this.coords;
        return path.map((point) => ({
            x: getX(point.col),
            y: getY(point.level),
        }));
    }

    /* ── 애니메이션 ────────────────────────────── */
    startPlayer(index) {
        if (!this.data || this.busy) return;
        if (this.completed.has(index) || this.runners.has(index)) return;

        window.soundEngine.unlock();

        const points = this.pathToPoints(this.data.paths[index]);
        const total = polylineLength(points);

        this.runners.set(index, {
            index,
            points,
            total,
            speed: Math.max(190, total / 2.1),
            distance: 0,
            segment: 0,
        });

        this.playerEls[index]?.classList.add("is-running");
        this.setStatus(`${this.data.names[index]} 님이 사다리를 타는 중…`);

        if (!this.raf) {
            this.lastTs = 0;
            this.raf = requestAnimationFrame((ts) => this.tick(ts));
        }
    }

    startAll() {
        if (!this.data || this.busy) return;
        window.soundEngine.unlock();

        for (let i = 0; i < this.data.num_players; i++) {
            if (!this.completed.has(i)) this.startPlayer(i);
        }

        if (this.runners.size > 0) {
            this.setStatus("모두 출발! 사다리를 타고 내려가는 중…");
        }
    }

    tick(timestamp) {
        if (!this.lastTs) this.lastTs = timestamp;
        const dt = Math.min(0.05, (timestamp - this.lastTs) / 1000);
        this.lastTs = timestamp;

        const finished = [];

        this.runners.forEach((runner) => {
            runner.distance += runner.speed * dt;

            const segment = segmentAt(runner.points, Math.min(runner.distance, runner.total));
            if (segment > runner.segment) {
                const a = runner.points[segment - 1];
                const b = runner.points[segment];
                if (Math.abs(a.y - b.y) < 0.5) {
                    window.soundEngine.playTurn();
                } else {
                    window.soundEngine.playStep();
                }
                runner.segment = segment;
            }

            if (runner.distance >= runner.total) {
                runner.distance = runner.total;
                finished.push(runner);
            }
        });

        finished.forEach((runner) => {
            this.runners.delete(runner.index);
            this.completePlayer(runner.index);
        });

        this.draw();

        if (this.runners.size > 0) {
            this.raf = requestAnimationFrame((ts) => this.tick(ts));
        } else {
            this.raf = null;
            this.lastTs = 0;
        }
    }

    completePlayer(index) {
        this.completed.add(index);
        window.soundEngine.playArrive();

        const match = this.data.matches[index];
        const prize = this.prizeEls[match.targetIndex];
        const chip = this.playerEls[index];
        const color = PLAYER_COLORS[index % PLAYER_COLORS.length];

        if (prize) {
            prize.style.setProperty("--c", color);
            prize.classList.add("revealed");
        }
        if (chip) {
            chip.classList.remove("is-running");
            chip.classList.add("is-done");
        }

        this.setStatus(`${match.name} → ${match.result}`);

        if (this.completed.size === this.data.num_players && !this.celebrated) {
            this.celebrated = true;
            setTimeout(() => this.celebrate(), 420);
        }
    }

    stopAnimation() {
        if (this.raf) cancelAnimationFrame(this.raf);
        this.raf = null;
        this.lastTs = 0;
    }

    reset() {
        this.stopAnimation();
        this.completed.clear();
        this.runners.clear();
        this.celebrated = false;

        this.playerEls.forEach((chip) => {
            chip.classList.remove("is-done", "is-running");
            chip.disabled = false;
        });
        this.prizeEls.forEach((card) => {
            card.classList.remove("revealed");
            card.style.removeProperty("--c");
        });

        this.draw();
        this.setStatus("다시 준비 완료! 이름을 눌러 사다리를 타보세요.");
    }

    /* ── 캔버스 렌더링 ─────────────────────────── */
    draw() {
        if (!this.data || !this.coords) return;

        const { ctx } = this;
        const { getX, getY, levels } = this.coords;
        const width = this.trackWidth;
        const height = this.canvasHeight;

        ctx.clearRect(0, 0, width, height);

        // 배경
        const background = ctx.createLinearGradient(0, 0, 0, height);
        background.addColorStop(0, "#fbfcff");
        background.addColorStop(1, "#f3f6fc");
        ctx.fillStyle = background;
        this.roundRect(ctx, 0, 0, width, height, 16);
        ctx.fill();

        // 세로줄
        ctx.lineCap = "round";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#dbe3ef";
        for (let col = 0; col < this.data.num_players; col++) {
            const x = getX(col);
            ctx.beginPath();
            ctx.moveTo(x, getY(0) - 14);
            ctx.lineTo(x, getY(levels - 1) + 14);
            ctx.stroke();
        }

        // 가로줄
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = "#a7b6cb";
        this.data.bridges.forEach((bridge) => {
            const y = getY(bridge.level);
            ctx.beginPath();
            ctx.moveTo(getX(bridge.from), y);
            ctx.lineTo(getX(bridge.to), y);
            ctx.stroke();
        });

        // 시작/도착 접점
        for (let col = 0; col < this.data.num_players; col++) {
            const color = PLAYER_COLORS[col % PLAYER_COLORS.length];
            const x = getX(col);
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, getY(0) - 14, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#c3cede";
            ctx.beginPath();
            ctx.arc(x, getY(levels - 1) + 14, 3.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // 완료된 경로
        this.completed.forEach((index) => {
            const points = this.pathToPoints(this.data.paths[index]);
            this.strokePath(points, PLAYER_COLORS[index % PLAYER_COLORS.length], 5, 0.85);
        });

        // 진행 중인 경로 + 마커
        this.runners.forEach((runner) => {
            const color = PLAYER_COLORS[runner.index % PLAYER_COLORS.length];
            const trace = pointAlong(runner.points, runner.distance);
            this.strokePath(trace, color, 5.5, 1);
            this.drawMarker(trace[trace.length - 1], color);
        });

        // 완료된 참가자의 도착 마커
        this.completed.forEach((index) => {
            const points = this.pathToPoints(this.data.paths[index]);
            this.drawMarker(points[points.length - 1], PLAYER_COLORS[index % PLAYER_COLORS.length], 5);
        });
    }

    strokePath(points, color, lineWidth, alpha) {
        if (points.length < 2) return;
        const { ctx } = this;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
        ctx.restore();
    }

    drawMarker(point, color, radius = 8) {
        if (!point) return;
        const { ctx } = this;

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
        ctx.closePath();
    }

    /* ── 축하 & 결과 팝업 ──────────────────────── */
    celebrate() {
        window.soundEngine.playFanfare();
        window.confetti.fire(180);
        setTimeout(() => window.confetti.fire(110), 420);
        setTimeout(() => window.confetti.fire(140), 900);
        this.openModal();
    }

    openModal() {
        this.modalList.innerHTML = "";

        this.data.matches.forEach((match) => {
            const color = PLAYER_COLORS[match.startIndex % PLAYER_COLORS.length];

            const row = document.createElement("div");
            row.className = "result-row";

            const dot = document.createElement("span");
            dot.className = "dot";
            dot.style.background = color;

            const name = document.createElement("span");
            name.className = "name";
            name.textContent = match.name;

            const arrow = document.createElement("span");
            arrow.className = "arrow";
            arrow.textContent = "➜";

            const value = document.createElement("span");
            value.className = "value";
            value.textContent = match.result;

            row.append(dot, name, arrow, value);
            this.modalList.appendChild(row);
        });

        this.modal.classList.add("is-open");
        this.modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
    }

    closeModal() {
        this.modal.classList.remove("is-open");
        this.modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
    }

    async copyResults() {
        if (!this.data) return;

        const lines = this.data.matches.map((match) => `${match.name} ➜ ${match.result}`);
        const text = `🪜 사다리타기 최종 결과\n${lines.join("\n")}`;

        try {
            await navigator.clipboard.writeText(text);
            this.btnCopy.textContent = "✅ 복사 완료!";
            setTimeout(() => {
                this.btnCopy.textContent = "📋 결과 복사";
            }, 1600);
        } catch (error) {
            // 클립보드 권한이 없는 환경을 위한 대체 방법
            const textarea = document.createElement("textarea");
            textarea.value = text;
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand("copy");
            textarea.remove();
            this.btnCopy.textContent = "✅ 복사 완료!";
            setTimeout(() => {
                this.btnCopy.textContent = "📋 결과 복사";
            }, 1600);
        }
    }

    setStatus(message, isError = false) {
        this.statusEl.textContent = message;
        this.statusEl.classList.toggle("is-error", isError);
    }
}

window.addEventListener("DOMContentLoaded", () => {
    window.ladderGame = new LadderGame();
});
