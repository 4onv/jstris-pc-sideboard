"""Decode an exported replay and validate the lock count and score against its public record."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent / "reconstructor"))
from jstris_replay import JstrisSimulator, decode_replay_code


def require(ok, message):
    if not ok:
        raise ValueError(message)


def extract(path, public, score, mode, source):
    raw = path.read_text("utf-8-sig")
    replay = decode_replay_code(raw)
    require(replay.metadata.pmode == mode, "Game mode mismatch")
    sim = JstrisSimulator(replay)
    sim.run()
    # PC Mode records end on the last successful clear. The replay also
    # includes the final unsuccessful attempt.
    end = sim.placements[-1]
    if mode == 8:
        end = next(p for p in reversed(sim.placements) if p.is_perfect_clear)
    require(end.placement_index == public["blocks"], "Public block total mismatch")
    require(abs(end.lock_time_ms / 1000 - public["gametime"]) <= 0.011,
            "Time of last successful lock differs from public record")
    rows = []
    previous = None
    for p in sim.placements:
        start = p.observable_at_turn_start
        before = p.board_before_lock_ascii
        after = p.board_after_clear_before_garbage_ascii
        if mode == 8 and previous is not None:
            require(previous == before, "Board history discontinuity")
        require(len(set(p.occupied_cells)) == 4, "Invalid tetromino")
        merged = [list(row) for row in before]
        for y, x in p.occupied_cells:
            require(0 <= x < 10 and 0 <= y < 20 and merged[y][x] == ".", "Invalid lock")
            merged[y][x] = p.piece
        surviving = ["".join(row) for row in merged if "." in row]
        require(["." * 10] * (20 - len(surviving)) + surviving == after, "Clear mismatch")
        is_pc = all(row == "." * 10 for row in after)
        require(is_pc == p.is_perfect_clear, "PC marker mismatch")
        rows.append(dict(lock=p.placement_index, timeMs=p.lock_time_ms, piece=p.piece,
                         active=start["active_piece"], holdAtStart=start["hold_piece"],
                         preview="".join(start["visible_previews"][:5]), usedHold=p.hold_used,
                         holdAfter=p.hold_after_lock, cells=[[x,y] for y,x in p.occupied_cells],
                         board=before, after=after, lines=p.lines_cleared, pc=is_pc))
        previous = after
    if score is not None:
        require(sum(row["pc"] for row in rows) == score, "Public PC total mismatch")
    require(replay.terminator_found, "Replay stream terminator missing")
    return dict(source=source, record=public, mode=mode, score=score, warnings=sim.anomalies,
                inputSHA256=hashlib.sha256(path.read_bytes()).hexdigest(),
                moves=rows[:end.placement_index], failedAttempt=rows[end.placement_index:])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("replay", type=Path)
    parser.add_argument("record", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--pcs", type=int)
    parser.add_argument("--mode", type=int, default=8)
    parser.add_argument("--source", required=True)
    a = parser.parse_args()
    result = extract(a.replay, json.loads(a.record.read_text("utf-8-sig")), a.pcs, a.mode, a.source)
    a.output.write_text(json.dumps(result, separators=(",", ":")), "utf-8")
    print(f"{len(result['moves'])} placements. Warnings: {result['warnings']}")
