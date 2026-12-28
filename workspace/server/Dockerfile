FROM python:3.12-slim
WORKDIR /srv
COPY server/requirements.txt /srv/requirements.txt
RUN pip install --no-cache-dir -r /srv/requirements.txt
COPY server/ /srv/server/
COPY client/dist/ /srv/client/dist/
ENV P19021_DB=/srv/data/board.json
EXPOSE 3200
CMD ["python", "-m", "uvicorn", "app:app", "--app-dir", "/srv/server", "--host", "0.0.0.0", "--port", "3200", "--workers", "2"]
