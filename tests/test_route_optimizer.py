import itertools

import pytest
from fastapi import HTTPException

from backend.services.route_optimizer import optimal_stop_order


def test_exact_order_matches_exhaustive_search_for_directed_times():
    matrix = [
        [0, 10, 1, 8, 20],
        [7, 0, 4, 1, 3],
        [1, 2, 0, 6, 8],
        [5, 9, 2, 0, 1],
        [7, 3, 8, 1, 0],
    ]
    order = optimal_stop_order(matrix)
    def cost(path):
        return sum(matrix[a][b] for a, b in zip(path, path[1:]))
    candidates = [(0, *middle, 4) for middle in itertools.permutations(range(1, 4))]
    assert order[0] == 0 and order[-1] == 4
    assert set(order) == set(range(5))
    assert cost(order) == min(map(cost, candidates))
    assert cost(order) < cost(list(range(5)))


def test_optimizer_handles_unreachable_edges_and_invalid_matrices():
    assert optimal_stop_order([[0, None, 1, None], [None, 0, None, 1],
                               [None, 1, 0, None], [None, None, None, 0]]) == [0, 2, 1, 3]
    with pytest.raises(HTTPException) as error:
        optimal_stop_order([[0, None], [1, 0]])
    assert error.value.status_code == 422
    with pytest.raises(HTTPException) as error:
        optimal_stop_order([[0, -1], [1, 0]])
    assert error.value.status_code == 502
