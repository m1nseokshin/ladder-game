"""사다리타기 게임 - Flask 백엔드

실행 방법
    pip install -r requirements.txt
    python3 app.py
    → http://127.0.0.1:5001
"""

import random

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

MIN_PLAYERS = 2
MAX_PLAYERS = 12
DEFAULT_LEVELS = 12


def _clean_list(values, count, fallback):
    """입력값을 count 개수에 맞추고, 빈 값은 기본값으로 채운다."""
    result = []
    for i in range(count):
        value = ""
        if i < len(values) and isinstance(values[i], str):
            value = values[i].strip()
        result.append(value or fallback(i))
    return result


def build_bridges(num_players, levels):
    """가로선(사다리 발판)을 만든다.

    같은 높이에서 가로선이 서로 붙어 삼거리가 생기지 않도록
    한 줄 걸러서만 배치한다.
    """
    rungs = set()
    for level in range(levels):
        col = 0
        while col < num_players - 1:
            if random.random() < 0.52:
                rungs.add((level, col))
                col += 2
            else:
                col += 1

    # 세로줄마다 최소 한 번은 옆으로 이동할 수 있게 보강한다.
    for col in range(num_players - 1):
        if any(rung_col == col for _, rung_col in rungs):
            continue

        candidates = [
            level
            for level in range(levels)
            if (level, col) not in rungs
            and (level, col - 1) not in rungs
            and (level, col + 1) not in rungs
        ]
        if candidates:
            rungs.add((random.choice(candidates), col))

    return sorted(rungs)


def trace_paths(num_players, levels, rungs):
    """각 참가자가 지나가는 경로와 도착 열을 계산한다."""
    columns_by_level = {}
    for level, col in rungs:
        columns_by_level.setdefault(level, set()).add(col)

    paths = []
    matches = []

    for start in range(num_players):
        col = start
        points = [{"col": col, "level": 0}]

        def add_point(point):
            if points[-1] != point:
                points.append(point)

        for level in range(levels):
            columns = columns_by_level.get(level, set())

            if col in columns:  # 오른쪽으로 건너기
                add_point({"col": col, "level": level})
                col += 1
                add_point({"col": col, "level": level})
            elif (col - 1) in columns:  # 왼쪽으로 건너기
                add_point({"col": col, "level": level})
                col -= 1
                add_point({"col": col, "level": level})
            else:  # 그대로 내려가기
                add_point({"col": col, "level": level})

        add_point({"col": col, "level": levels - 1})

        paths.append(points)
        matches.append(
            {
                "startIndex": start,
                "name": None,  # 호출한 쪽에서 채운다.
                "targetIndex": col,
                "result": None,
            }
        )

    return paths, matches


def generate_ladder(names, results, levels=DEFAULT_LEVELS):
    num_players = len(names)
    rungs = build_bridges(num_players, levels)
    paths, matches = trace_paths(num_players, levels, rungs)

    for match in matches:
        match["name"] = names[match["startIndex"]]
        match["result"] = results[match["targetIndex"]]

    return {
        "num_players": num_players,
        "levels": levels,
        "names": names,
        "results": results,
        "bridges": [
            {"from": col, "to": col + 1, "level": level} for level, col in rungs
        ],
        "paths": paths,
        "matches": matches,
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/generate", methods=["POST"])
def generate():
    data = request.get_json(silent=True) or {}

    raw_names = data.get("names") or []
    raw_results = data.get("results") or []

    count = len(raw_names) if raw_names else len(raw_results)
    count = max(MIN_PLAYERS, min(MAX_PLAYERS, count or 4))

    names = _clean_list(raw_names, count, lambda i: f"참가자 {i + 1}")
    results = _clean_list(raw_results, count, lambda i: f"결과 {i + 1}")

    return jsonify(generate_ladder(names, results, levels=DEFAULT_LEVELS))


@app.route("/api/health")
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
