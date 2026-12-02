"""Web Vision FastAPI Application Entrypoint."""

from datetime import datetime, timezone
from uuid import uuid4

from fastapi import FastAPI, Response

app = FastAPI(
    title="Web Vision API",
    description="现代极简半透明风多媒体资源私享与聚合平台后端 API",
    version="1.0.0",
)


def _build_health_envelope(response: Response) -> dict[str, object]:
    request_id = f"req_{uuid4().hex[:16]}"
    response.headers["X-Request-ID"] = request_id
    return {
        "code": "OK",
        "message": "服务运行正常",
        "error_category": None,
        "data": {
            "status": "healthy",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
        "request_id": request_id,
    }


@app.get("/api/health", tags=["Health"])
def health_check_root(response: Response) -> dict[str, object]:
    return _build_health_envelope(response)


@app.get("/api/v1/health", tags=["Health"])
def health_check_v1(response: Response) -> dict[str, object]:
    return _build_health_envelope(response)
