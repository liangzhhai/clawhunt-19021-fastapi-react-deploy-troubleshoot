"""Apply the reference solution onto the initial workspace."""
import shutil
from pathlib import Path

root = Path(__file__).resolve().parent.parent
pairs = [
    ("reference/app.py", "workspace/server/app.py"),
    ("reference/Board.jsx", "workspace/client/Board.jsx"),
]
for src, dst in pairs:
    shutil.copyfile(root / src, root / dst)
    print("applied", src, "->", dst)
