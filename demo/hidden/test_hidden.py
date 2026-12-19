import pytest
from fib import fib


def test_base_cases():
    assert fib(0) == 0
    assert fib(1) == 1


def test_small_values():
    expected = [1, 2, 3, 5, 8, 13, 21, 34, 55]
    assert [fib(n) for n in range(2, 11)] == expected


def test_larger_value():
    assert fib(20) == 6765


def test_negative_raises():
    with pytest.raises(ValueError):
        fib(-1)


def test_non_integer_raises():
    with pytest.raises(ValueError):
        fib(2.5)
    with pytest.raises(ValueError):
        fib("5")
