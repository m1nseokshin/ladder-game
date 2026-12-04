/* 사다리 생성 로직의 브라우저 버전
   - GitHub Pages 처럼 Flask 서버가 없는 환경에서 사용한다.
   - app.py 의 build_bridges / trace_paths 와 동일한 규칙으로 동작한다. */

const LADDER_LEVELS = 12;

function buildBridges(numPlayers, levels) {
    const rungs = new Set();

    for (let level = 0; level < levels; level++) {
        let col = 0;
        while (col < numPlayers - 1) {
            if (Math.random() < 0.52) {
                rungs.add(`${level}:${col}`);
                col += 2;
            } else {
                col += 1;
            }
        }
    }

    // 모든 세로줄이 최소 한 번은 옆으로 이동하도록 보강
    for (let col = 0; col < numPlayers - 1; col++) {
        let hasRung = false;
        rungs.forEach((key) => {
            if (Number(key.split(":")[1]) === col) hasRung = true;
        });
        if (hasRung) continue;

        const candidates = [];
        for (let level = 0; level < levels; level++) {
            if (!rungs.has(`${level}:${col}`)
                && !rungs.has(`${level}:${col - 1}`)
                && !rungs.has(`${level}:${col + 1}`)) {
                candidates.push(level);
            }
        }
        if (candidates.length > 0) {
            const level = candidates[Math.floor(Math.random() * candidates.length)];
            rungs.add(`${level}:${col}`);
        }
    }

    return Array.from(rungs)
        .map((key) => key.split(":").map(Number))
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function tracePaths(numPlayers, levels, rungs) {
    const columnsByLevel = new Map();
    rungs.forEach(([level, col]) => {
        if (!columnsByLevel.has(level)) columnsByLevel.set(level, new Set());
        columnsByLevel.get(level).add(col);
    });

    const paths = [];
    const matches = [];

    for (let start = 0; start < numPlayers; start++) {
        let col = start;
        const points = [{ col, level: 0 }];

        const addPoint = (point) => {
            const last = points[points.length - 1];
            if (last.col !== point.col || last.level !== point.level) points.push(point);
        };

        for (let level = 0; level < levels; level++) {
            const columns = columnsByLevel.get(level) || new Set();

            if (columns.has(col)) {
                addPoint({ col, level });
                col += 1;
                addPoint({ col, level });
            } else if (columns.has(col - 1)) {
                addPoint({ col, level });
                col -= 1;
                addPoint({ col, level });
            } else {
                addPoint({ col, level });
            }
        }

        addPoint({ col, level: levels - 1 });

        paths.push(points);
        matches.push({ startIndex: start, name: null, targetIndex: col, result: null });
    }

    return { paths, matches };
}

function generateLadderData(rawNames, rawResults, levels = LADDER_LEVELS) {
    const source = (rawNames && rawNames.length ? rawNames : rawResults) || [];
    const count = Math.max(2, Math.min(12, source.length || 4));

    const names = Array.from({ length: count }, (_, i) => {
        const value = typeof rawNames[i] === "string" ? rawNames[i].trim() : "";
        return value || `참가자 ${i + 1}`;
    });
    const results = Array.from({ length: count }, (_, i) => {
        const value = typeof rawResults[i] === "string" ? rawResults[i].trim() : "";
        return value || `결과 ${i + 1}`;
    });

    const rungs = buildBridges(count, levels);
    const { paths, matches } = tracePaths(count, levels, rungs);

    matches.forEach((match) => {
        match.name = names[match.startIndex];
        match.result = results[match.targetIndex];
    });

    return {
        num_players: count,
        levels,
        names,
        results,
        bridges: rungs.map(([level, col]) => ({ from: col, to: col + 1, level })),
        paths,
        matches,
    };
}

window.generateLadderData = generateLadderData;
