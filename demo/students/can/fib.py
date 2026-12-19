def h(x):
    if x == 1 or x == 2:
        return 1
    return h(x - 1) + h(x - 2)


def fib(x):
    if type(x) != int or x < 0:
        raise ValueError("hata")
    t = h(x)
    return t
