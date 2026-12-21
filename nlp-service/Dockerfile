FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY requirements.txt .
# sentence-transformers is not imported anywhere in the code and pulls in PyTorch (about 2 GB),
# so it is left out of the image.
RUN grep -vi "sentence-transformers" requirements.txt > req.txt \
    && pip install --no-cache-dir -r req.txt
COPY app ./app
RUN useradd -m app && chown -R app /srv
USER app
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
