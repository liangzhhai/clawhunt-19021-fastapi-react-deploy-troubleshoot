"""Convenience launcher: python workspace/server/serve.py [port]

Equivalent to:
  P19021_DB=/tmp/p19021_board.json python -m uvicorn app:app \
      --app-dir workspace/server --host 127.0.0.1 --port 3200
"""
import os
import sys

if __name__ == "__main__":
    import uvicorn
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3200
    os.environ.setdefault("P19021_DB", "/tmp/p19021_board.json")
    here = os.path.dirname(os.path.abspath(__file__))
    uvicorn.run("app:app", app_dir=here, host="127.0.0.1", port=port, log_level="warning")
