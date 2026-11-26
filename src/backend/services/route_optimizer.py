import math
from functools import lru_cache

from fastapi import HTTPException


def optimal_stop_order(durations: list[list[float | None]]) -> list[int]:
    """Find an exact minimum-time open path with fixed first and last stops."""
    size = len(durations)
    if not 2 <= size <= 12 or any(len(row) != size for row in durations):
        raise HTTPException(502, "Invalid routing duration matrix")
    for row in durations:
        if any(value is not None and (not math.isfinite(value) or value < 0) for value in row):
            raise HTTPException(502, "Invalid routing duration matrix")

    @lru_cache(maxsize=None)
    def solve(previous: int, remaining: int) -> tuple[float, tuple[int, ...]]:
        if remaining == 0:
            duration = durations[previous][size - 1]
            return (math.inf if duration is None else duration), ()
        best = (math.inf, ())
        for index in range(1, size - 1):
            bit = 1 << (index - 1)
            duration = durations[previous][index]
            if not remaining & bit or duration is None:
                continue
            tail_cost, tail = solve(index, remaining ^ bit)
            candidate = (duration + tail_cost, (index, *tail))
            if candidate < best:
                best = candidate
        return best

    cost, middle = solve(0, (1 << (size - 2)) - 1)
    if not math.isfinite(cost):
        raise HTTPException(422, "No route can visit all stops with these endpoints")
    return [0, *middle, size - 1]
