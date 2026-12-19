def fib(n):
    if not isinstance(n, int) or n < 0:
        raise ValueError("n negatif olmayan bir tam sayı olmalı")
    if n == 0:
        return 0
    return fib(n - 1) + fib(n - 2)
