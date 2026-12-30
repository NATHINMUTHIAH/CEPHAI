"""Environment-driven configuration for the CephAI-Reliable FastAPI backend."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import List


def _default_release_root() -> Path:
    # CephAI-Reliable/backend/config/settings.py -> release root is 3 parents up
    return Path(__file__).resolve().parents[3]


def _default_app_root() -> Path:
    # CephAI-Reliable/
    return Path(__file__).resolve().parents[2]


def _parse_origins(raw: str | None) -> List[str]:
    if not raw:
        return [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ]
    return [item.strip() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    app_name: str = "CephAI-Reliable API"
    app_version: str = "2.0.0"

    # Project directories (never exposed in API responses)
    app_root: Path = field(
        default_factory=lambda: Path(os.getenv("CEPHAI_ROOT", str(_default_app_root())))
    )
    release_root: Path = field(default_factory=_default_release_root)
    detector_root: Path = field(
        default_factory=lambda: Path(
            os.getenv(
                "CEPHAI_DETECTOR_ROOT",
                str(_default_release_root() / "cephtrace-research"),
            )
        )
    )
    model_dir: Path = field(
        default_factory=lambda: Path(
            os.getenv(
                "CEPHAI_MODEL_DIR",
                str(_default_release_root() / "cephtrace-research" / "models"),
            )
        )
    )

    # Derived artifact paths (preserve original release layout)
    @property
    def risk_model_path(self) -> Path:
        return self.app_root / "reliability" / "risk_model.json"

    @property
    def geometry_reference_path(self) -> Path:
        return (
            self.app_root
            / "research"
            / "phase1_cell14_geometry_audit"
            / "training_geometry_reference.csv"
        )

    @property
    def experimental_model_dir(self) -> Path:
        return self.app_root / "research" / "visual_failure_review" / "cell98"

    # Security & resource limits
    max_upload_bytes: int = field(
        default_factory=lambda: int(os.getenv("CEPHAI_MAX_UPLOAD_MB", "50")) * 1024 * 1024
    )
    allowed_extensions: tuple[str, ...] = (".png", ".jpg", ".jpeg")
    allowed_content_types: tuple[str, ...] = (
        "image/png",
        "image/jpeg",
        "image/jpg",
        "application/octet-stream",
    )
    cors_origins: List[str] = field(
        default_factory=lambda: _parse_origins(os.getenv("CEPHAI_CORS_ORIGINS"))
    )

    # Ephemeral in-memory result cache (no permanent patient-image storage)
    analysis_ttl_seconds: int = field(
        default_factory=lambda: int(os.getenv("CEPHAI_ANALYSIS_TTL_SECONDS", "3600"))
    )
    max_stored_analyses: int = field(
        default_factory=lambda: int(os.getenv("CEPHAI_MAX_STORED_ANALYSES", "25"))
    )

    # Detector inference options
    detector_use_gpu: bool = field(
        default_factory=lambda: os.getenv("CEPHAI_USE_GPU", "false").lower() == "true"
    )
    detector_strict: bool = field(
        default_factory=lambda: os.getenv("CEPHAI_DETECTOR_STRICT", "true").lower() == "true"
    )
    preload_biomedclip: bool = field(
        default_factory=lambda: os.getenv("CEPHAI_PRELOAD_BIOMEDCLIP", "false").lower() == "true"
    )


settings = Settings()
