def fib(n):
    # döngü ile hesaplama
    a, b = 0, 1
    for i in range(n - 1):
        a, b = b, a + b
    return b
