"""Thread-safe ephemeral in-memory store for analysis sessions.

No patient images or results are permanently stored on disk.
Entries expire automatically after TTL or when capacity is exceeded.
"""

from __future__ import annotations

import threading
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


PIPELINE_STAGE_DEFINITIONS: tuple[tuple[str, str], ...] = (
    ("integrity", "Image integrity validation"),
    ("image_type", "BiomedCLIP image-type verification"),
    ("detection", "CephTrace v4 landmark detection"),
    ("image_quality", "Image quality assessment"),
    ("geometry", "Anatomical geometry analysis"),
    ("reliability", "Empirical reliability assessment"),
    ("complete", "Result visualization ready"),
)


def _utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class AnalysisRecord:
    analysis_id: str
    filename: str
    created_at_ts: float = field(default_factory=time.time)
    created_at: str = field(default_factory=_utc_iso)
    updated_at: str = field(default_factory=_utc_iso)
    status: str = "queued"
    stages: List[Dict[str, Any]] = field(default_factory=list)
    error: Optional[str] = None
    rejection_reason: Optional[str] = None
    result: Optional[Dict[str, Any]] = None
    image_bytes: Optional[bytes] = None
    image_media_type: str = "image/png"

    def to_api_dict(self) -> Dict[str, Any]:
        return {
            "analysis_id": self.analysis_id,
            "status": self.status,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "filename": self.filename,
            "stages": [dict(s) for s in self.stages],
            "error": self.error,
            "rejection_reason": self.rejection_reason,
            "result": self.result,
            "image_url": (
                f"/api/image/{self.analysis_id}"
                if self.image_bytes is not None
                else None
            ),
        }


class EphemeralAnalysisStore:
    def __init__(self, ttl_seconds: int = 3600, max_items: int = 25) -> None:
        self._ttl_seconds = max(60, int(ttl_seconds))
        self._max_items = max(1, int(max_items))
        self._lock = threading.Lock()
        self._records: Dict[str, AnalysisRecord] = {}

    def _prune_locked(self) -> None:
        now = time.time()
        expired = [
            key
            for key, rec in self._records.items()
            if (now - rec.created_at_ts) > self._ttl_seconds
        ]
        for key in expired:
            self._records.pop(key, None)

        if len(self._records) > self._max_items:
            ordered = sorted(
                self._records.values(), key=lambda r: r.created_at_ts
            )
            excess = len(self._records) - self._max_items
            for rec in ordered[:excess]:
                self._records.pop(rec.analysis_id, None)

    def create(self, filename: str) -> AnalysisRecord:
        analysis_id = uuid.uuid4().hex
        stages = [
            {"key": key, "label": label, "status": "pending", "message": None, "elapsed_ms": None}
            for key, label in PIPELINE_STAGE_DEFINITIONS
        ]
        rec = AnalysisRecord(analysis_id=analysis_id, filename=filename, stages=stages)
        with self._lock:
            self._records[analysis_id] = rec
            self._prune_locked()
        return rec

    def get(self, analysis_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            self._prune_locked()
            rec = self._records.get(analysis_id)
            return rec.to_api_dict() if rec is not None else None

    def set_image(
        self,
        analysis_id: str,
        image_bytes: bytes,
        media_type: str = "image/png",
    ) -> None:
        with self._lock:
            rec = self._records.get(analysis_id)
            if rec is None:
                return
            rec.image_bytes = image_bytes
            rec.image_media_type = media_type
            rec.updated_at = _utc_iso()

    def get_image(self, analysis_id: str) -> Optional[tuple[bytes, str]]:
        with self._lock:
            self._prune_locked()
            rec = self._records.get(analysis_id)
            if rec is None or rec.image_bytes is None:
                return None
            return rec.image_bytes, rec.image_media_type

    def delete(self, analysis_id: str) -> bool:
        with self._lock:
            rec = self._records.pop(analysis_id, None)
            if rec is not None:
                rec.image_bytes = None
                return True
            return False

    def set_stage(
        self,
        analysis_id: str,
        stage_key: str,
        status: str,
        message: Optional[str] = None,
        elapsed_ms: Optional[float] = None,
    ) -> None:
        with self._lock:
            rec = self._records.get(analysis_id)
            if rec is None:
                return
            for stage in rec.stages:
                if stage["key"] == stage_key:
                    stage["status"] = status
                    if message is not None:
                        stage["message"] = message
                    if elapsed_ms is not None:
                        stage["elapsed_ms"] = round(float(elapsed_ms), 1)
                    break
            rec.updated_at = _utc_iso()

    def set_status(
        self,
        analysis_id: str,
        status: str,
        *,
        result: Optional[Dict[str, Any]] = None,
        error: Optional[str] = None,
        rejection_reason: Optional[str] = None,
    ) -> None:
        with self._lock:
            rec = self._records.get(analysis_id)
            if rec is None:
                return
            rec.status = status
            if result is not None:
                rec.result = result
            if error is not None:
                rec.error = error
            if rejection_reason is not None:
                rec.rejection_reason = rejection_reason
            rec.updated_at = _utc_iso()

    def count(self) -> int:
        with self._lock:
            self._prune_locked()
            return len(self._records)
