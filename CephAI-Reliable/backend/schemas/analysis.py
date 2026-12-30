"""Pydantic response schemas for the CephAI-Reliable REST API."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

RESEARCH_DISCLAIMER = (
    "Review-support tool only. Risk values are empirical validation "
    "frequencies, not clinical probabilities or diagnostic decisions."
)


class StageInfo(BaseModel):
    key: str
    label: str
    status: Literal["pending", "running", "completed", "failed", "skipped"]
    message: Optional[str] = None
    elapsed_ms: Optional[float] = None


class ModelComponentStatus(BaseModel):
    name: str
    available: bool
    details: Dict[str, Any] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    disclaimer: str = RESEARCH_DISCLAIMER
    detector_ready: bool
    stage0_ready: bool
    risk_model_ready: bool
    geometry_engine_ready: bool
    experimental_model_ready: bool
    biomedclip_loaded: bool
    onnx_providers: List[str] = Field(default_factory=list)


class ModelsStatusResponse(BaseModel):
    disclaimer: str = RESEARCH_DISCLAIMER
    components: List[ModelComponentStatus]
    canonical_landmark_count: int = 25
    evaluated_landmark_count: int = 23
    excluded_from_experimental_scoring: List[str] = Field(default_factory=lambda: ["Ba", "Pm"])


class AnalysisStatusResponse(BaseModel):
    analysis_id: str
    status: Literal["queued", "processing", "completed", "rejected", "failed"]
    created_at: str
    updated_at: str
    filename: str
    image_url: Optional[str] = None
    stages: List[StageInfo]
    error: Optional[str] = None
    rejection_reason: Optional[str] = None
    result: Optional[Dict[str, Any]] = None
    disclaimer: str = RESEARCH_DISCLAIMER


class LandmarksResponse(BaseModel):
    analysis_id: str
    image_url: Optional[str] = None
    original_width: int
    original_height: int
    degraded: bool
    stage0_status: Dict[str, bool] = Field(default_factory=dict)
    stage0_details: Dict[str, Dict[str, Any]] = Field(default_factory=dict)
    total_landmarks: int
    landmarks: List[Dict[str, Any]]
    disclaimer: str = RESEARCH_DISCLAIMER


class ReliabilityResponse(BaseModel):
    analysis_id: str
    image_reliability: Dict[str, Any]
    image_quality: Dict[str, Any]
    geometry_screening: Dict[str, Any]
    geometry_landmarks: List[Dict[str, Any]]
    geometry_pair_results: List[Dict[str, Any]] = Field(default_factory=list)
    experimental_landmark_review: Dict[str, Any]
    landmarks_summary: List[Dict[str, Any]]
    disclaimer: str = RESEARCH_DISCLAIMER


class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None
    code: str = "ERROR"
