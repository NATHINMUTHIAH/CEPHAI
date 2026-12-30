"""REST API endpoints for CephAI-Reliable."""

from __future__ import annotations

import csv
import io
import json
import re
import threading
from pathlib import Path
from typing import Any, Dict

from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import JSONResponse, Response

from backend.schemas.analysis import (
    AnalysisStatusResponse,
    HealthResponse,
    LandmarksResponse,
    ModelsStatusResponse,
    RESEARCH_DISCLAIMER,
    ReliabilityResponse,
)
from backend.services.pipeline import CephAIPipelineService, build_csv_rows
from backend.services.store import EphemeralAnalysisStore

router = APIRouter(prefix="/api", tags=["CephAI-Reliable"])

_SAFE_ID_RE = re.compile(r"^[0-9a-f]{32}$")
_SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _sanitize_filename(raw_name: str | None) -> tuple[str, str]:
    base = Path(raw_name or "upload.png").name
    suffix = Path(base).suffix.lower()
    cleaned = _SAFE_NAME_RE.sub("_", base).strip("._") or "upload"
    if len(cleaned) > 100:
        cleaned = cleaned[:100]
    return cleaned, suffix


def _validate_analysis_id(analysis_id: str) -> None:
    if not _SAFE_ID_RE.match(analysis_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid analysis identifier format.",
        )


def _get_services(request: Request) -> tuple[CephAIPipelineService, EphemeralAnalysisStore]:
    return request.app.state.pipeline, request.app.state.store


def _execute_analysis_job(
    pipeline: CephAIPipelineService,
    store: EphemeralAnalysisStore,
    analysis_id: str,
    image_bytes: bytes,
    safe_suffix: str,
) -> None:
    store.set_status(analysis_id, "processing")

    def on_stage(key: str, stage_status: str, message: str | None, elapsed_ms: float | None) -> None:
        store.set_stage(analysis_id, key, stage_status, message, elapsed_ms)

    try:
        terminal_status, payload = pipeline.run_pipeline(
            image_bytes, safe_suffix, on_stage=on_stage
        )
        if terminal_status == "rejected":
            store.set_status(
                analysis_id,
                "rejected",
                rejection_reason=payload.get("rejection_reason"),
                result=payload,
            )
        else:
            store.set_status(analysis_id, "completed", result=payload)
    except Exception:
        store.set_status(
            analysis_id,
            "failed",
            error="Analysis failed during model inference. Please verify the uploaded radiograph and try again.",
        )
    finally:
        # Explicitly drop reference to uploaded image bytes
        del image_bytes


async def _read_and_check_upload(
    file: UploadFile,
    request: Request,
) -> tuple[bytes, str, str]:
    settings = request.app.state.settings
    safe_name, suffix = _sanitize_filename(file.filename)

    if suffix not in settings.allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Please upload a PNG or JPEG image.",
        )

    if file.content_type and file.content_type.lower() not in settings.allowed_content_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported media type. Please upload a PNG or JPEG image.",
        )

    # Read up to max_upload_bytes + 1 to enforce size limit safely
    chunks = []
    total = 0
    limit = settings.max_upload_bytes
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > limit:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Image exceeds the {limit // (1024 * 1024)} MB upload limit.",
            )
        chunks.append(chunk)

    image_bytes = b"".join(chunks)
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty image file uploaded.",
        )
    return image_bytes, safe_name, suffix


@router.get("/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    pipeline, _ = _get_services(request)
    return HealthResponse(**pipeline.get_health())


@router.get("/models", response_model=ModelsStatusResponse)
def models_status(request: Request) -> ModelsStatusResponse:
    pipeline, _ = _get_services(request)
    return ModelsStatusResponse(**pipeline.get_models_status())


def _image_media_type(fmt: str | None, suffix: str) -> str:
    if fmt == "JPEG" or suffix in {".jpg", ".jpeg"}:
        return "image/jpeg"
    if fmt == "PNG" or suffix == ".png":
        return "image/png"
    return "application/octet-stream"


@router.post(
    "/analyze",
    response_model=AnalysisStatusResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def start_analysis(
    request: Request,
    file: UploadFile = File(...),
) -> AnalysisStatusResponse:
    pipeline, store = _get_services(request)
    image_bytes, safe_name, suffix = await _read_and_check_upload(file, request)

    # Perform fast integrity check immediately so bad files return HTTP 400
    integrity = pipeline.validate_image_bytes(image_bytes)
    if not integrity.get("valid"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=integrity.get("reason", "Invalid or corrupted image file."),
        )

    rec = store.create(filename=safe_name)
    store.set_image(
        rec.analysis_id,
        image_bytes,
        _image_media_type(integrity.get("format"), suffix),
    )
    store.set_stage(
        rec.analysis_id,
        "integrity",
        "completed",
        f"{integrity['format']} · {integrity['width']} × {integrity['height']} px",
        0.0,
    )

    worker = threading.Thread(
        target=_execute_analysis_job,
        args=(pipeline, store, rec.analysis_id, image_bytes, suffix),
        daemon=True,
    )
    worker.start()

    snapshot = store.get(rec.analysis_id)
    assert snapshot is not None
    return AnalysisStatusResponse(**snapshot)


@router.post("/analyze/sync", response_model=AnalysisStatusResponse)
async def analyze_sync(
    request: Request,
    file: UploadFile = File(...),
) -> AnalysisStatusResponse:
    """Synchronous analysis endpoint for scripted verification and CLI clients."""
    pipeline, store = _get_services(request)
    image_bytes, safe_name, suffix = await _read_and_check_upload(file, request)

    integrity = pipeline.validate_image_bytes(image_bytes)
    if not integrity.get("valid"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=integrity.get("reason", "Invalid or corrupted image file."),
        )

    rec = store.create(filename=safe_name)
    store.set_image(
        rec.analysis_id,
        image_bytes,
        _image_media_type(integrity.get("format"), suffix),
    )
    _execute_analysis_job(pipeline, store, rec.analysis_id, image_bytes, suffix)

    snapshot = store.get(rec.analysis_id)
    assert snapshot is not None
    return AnalysisStatusResponse(**snapshot)


@router.get("/image/{analysis_id}")
def get_analysis_image(analysis_id: str, request: Request) -> Response:
    """Serve the ephemeral session radiograph for the active analysis only."""
    _validate_analysis_id(analysis_id)
    _, store = _get_services(request)
    found = store.get_image(analysis_id)
    if found is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session image not found or expired.",
        )
    image_bytes, media_type = found
    return Response(
        content=image_bytes,
        media_type=media_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


@router.get("/analysis/{analysis_id}", response_model=AnalysisStatusResponse)
def get_analysis(analysis_id: str, request: Request) -> AnalysisStatusResponse:
    _validate_analysis_id(analysis_id)
    _, store = _get_services(request)
    snapshot = store.get(analysis_id)
    if snapshot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis session not found or expired.",
        )
    return AnalysisStatusResponse(**snapshot)


@router.delete("/analysis/{analysis_id}")
def delete_analysis(analysis_id: str, request: Request) -> Dict[str, Any]:
    _validate_analysis_id(analysis_id)
    _, store = _get_services(request)
    removed = store.delete(analysis_id)
    if not removed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis session not found or already deleted.",
        )
    return {"deleted": True, "analysis_id": analysis_id}


@router.get("/landmarks/{analysis_id}", response_model=LandmarksResponse)
def get_landmarks(analysis_id: str, request: Request) -> LandmarksResponse:
    _validate_analysis_id(analysis_id)
    _, store = _get_services(request)
    snapshot = store.get(analysis_id)
    if snapshot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis session not found or expired.",
        )
    if snapshot["status"] != "completed" or not snapshot.get("result"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Landmarks unavailable; analysis status is '{snapshot['status']}'.",
        )

    res = snapshot["result"]
    landmarks = res.get("landmarks", [])
    return LandmarksResponse(
        analysis_id=analysis_id,
        image_url=snapshot.get("image_url"),
        original_width=int(res["original_width"]),
        original_height=int(res["original_height"]),
        degraded=bool(res.get("degraded", False)),
        stage0_status=res.get("stage0_status") or {},
        stage0_details=res.get("stage0_details") or {},
        total_landmarks=len(landmarks),
        landmarks=landmarks,
    )


@router.get("/reliability/{analysis_id}", response_model=ReliabilityResponse)
def get_reliability(analysis_id: str, request: Request) -> ReliabilityResponse:
    _validate_analysis_id(analysis_id)
    _, store = _get_services(request)
    snapshot = store.get(analysis_id)
    if snapshot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis session not found or expired.",
        )
    if snapshot["status"] != "completed" or not snapshot.get("result"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Reliability data unavailable; analysis status is '{snapshot['status']}'.",
        )

    res = snapshot["result"]
    geometry_landmarks = [
        {
            "landmark": p["name"],
            **(p.get("geometry") or {}),
        }
        for p in res.get("landmarks", [])
        if p.get("geometry") is not None
    ]
    landmarks_summary = build_csv_rows(res)
    return ReliabilityResponse(
        analysis_id=analysis_id,
        image_reliability=res.get("image_reliability", {}),
        image_quality=res.get("image_quality", {}),
        geometry_screening=res.get("geometry_screening", {}),
        geometry_landmarks=geometry_landmarks,
        geometry_pair_results=res.get("geometry_pair_results", []),
        experimental_landmark_review=res.get("experimental_landmark_review", {}),
        landmarks_summary=landmarks_summary,
    )


@router.get("/export/{analysis_id}")
def export_analysis(
    analysis_id: str,
    request: Request,
    format: str = Query("json", pattern="^(json|csv)$"),
) -> Response:
    _validate_analysis_id(analysis_id)
    _, store = _get_services(request)
    snapshot = store.get(analysis_id)
    if snapshot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis session not found or expired.",
        )
    if snapshot["status"] != "completed" or not snapshot.get("result"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Export unavailable; analysis status is '{snapshot['status']}'.",
        )

    res = snapshot["result"]
    if format == "csv":
        rows = build_csv_rows(res)
        buf = io.StringIO()
        if rows:
            writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)
        return Response(
            content=buf.getvalue().encode("utf-8"),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="cephai_landmark_report_{analysis_id[:8]}.csv"'
            },
        )

    payload = {
        "analysis_id": analysis_id,
        "disclaimer": RESEARCH_DISCLAIMER,
        **res,
    }
    return JSONResponse(
        content=payload,
        headers={
            "Content-Disposition": f'attachment; filename="cephai_reliability_report_{analysis_id[:8]}.json"'
        },
    )
