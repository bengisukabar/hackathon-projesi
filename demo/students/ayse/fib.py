def fib(n):
    """n'inci Fibonacci sayısını özyinelemeli olarak döndürür."""
    if not isinstance(n, int) or isinstance(n, bool):
        raise ValueError("n bir tam sayı olmalı")
    if n < 0:
        raise ValueError("n negatif olamaz")
    if n == 0:
        return 0
    if n == 1:
        return 1
    return fib(n - 1) + fib(n - 2)
