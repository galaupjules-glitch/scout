FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY vexa_bot.py .
ENV VEXA_DB=/data/vexa_bot.db
CMD ["python", "vexa_bot.py"]
