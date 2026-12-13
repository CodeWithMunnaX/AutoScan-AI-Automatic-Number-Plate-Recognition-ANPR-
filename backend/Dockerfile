# syntax=docker/dockerfile:1
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 app \
    && mkdir /app && chown app:app /app

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

USER app
# Bake both ONNX models into the image so a cold start on a free instance doesn't wait on GitHub downloads.
RUN python -c "from open_image_models import create_detector; from fast_plate_ocr import LicensePlateRecognizer; \
create_detector('yolo-v9-t-640-license-plate-end2end'); \
LicensePlateRecognizer('cct-s-v2-global-model', device='cpu')"

COPY --chown=app:app app ./app

ENV PORT=8000
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
    CMD python -c "import os,urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8000\")}/api/health', timeout=4)"

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
