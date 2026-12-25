"""Serves the built Next.js site from Django so the whole app runs on one server (monolith)."""
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, HttpResponse, JsonResponse


def serve_frontend(request, path=""):
    if path.startswith("api/"):
        return JsonResponse({"error": {"code": "not_found", "message": "No such API address."}}, status=404)
    root = Path(settings.FRONTEND_OUT_DIR).resolve()
    if not root.exists():
        return HttpResponse("The frontend is not built yet. Run: cd frontend, then npm run build.", status=503, content_type="text/plain")
    candidate = (root / path).resolve()
    if path and candidate.is_file() and root in candidate.parents:
        return FileResponse(open(candidate, "rb"))
    return FileResponse(open(root / "index.html", "rb"), content_type="text/html")