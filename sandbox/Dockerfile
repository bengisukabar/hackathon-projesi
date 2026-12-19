# docker build -t grader-python ./sandbox
FROM python:3.12-slim
RUN pip install --no-cache-dir pytest==8.3.3 \
 && useradd -m -u 1001 runner
USER runner
WORKDIR /work
# Çalıştırma (src/lib/sandbox.ts):
# docker run --rm --network none --memory 256m --cpus 1 --pids-limit 64 \
#   --read-only \
#   --tmpfs /work:rw,exec,size=64m,uid=1001,gid=1001,mode=0755 \
#   --tmpfs /tmp:rw,size=32m,mode=1777 \
#   -e HOME=/tmp -e PYTHONDONTWRITEBYTECODE=1 \
#   -v <repo>:/src:ro -v <tests_dir>:/tests:ro grader-python \
#   sh -c "cp -r /src/. /work/ && cp /tests/test_hidden.py /work/ && cd /work && timeout 25 python -m pytest -q --tb=short -p no:cacheprovider test_hidden.py"
