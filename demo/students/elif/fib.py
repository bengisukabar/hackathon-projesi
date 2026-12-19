def yardimci(k):
    if k == 2 or k == 1:
        return 1
    return yardimci(k - 1) + yardimci(k - 2)


def fib(k):
    if type(k) != int or k < 0:
        raise ValueError("geçersiz")
    sonuc = yardimci(k)
    return sonuc
