"""Pydantic request and response schemas for JanSetu AI REST API."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator

ALLOWED_STATUSES = (
    "Submitted",
    "Under Review",
    "Clustered",
    "Prioritized",
    "Restoration Proposed",
    "In Progress",
    "Resolved",
)

ALLOWED_PROPOSAL_STATUSES = (
    "Proposed",
    "Community Review",
    "Shortlisted for Planning",
    "Pilot Approved",
    "In Implementation",
)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: Literal["en", "hi"] = "en"
    ward_name: str = Field(default="", max_length=100)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return cleaned


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)


class AIPreviewRequest(BaseModel):
    title: str = Field(default="", max_length=160)
    description: str = Field(default="", max_length=2000)
    category_slug: str = Field(default="waterlogging", max_length=64)
    preferred_language: Literal["en", "hi"] = "en"
    has_photo: bool = False
    ward_vulnerability: float = Field(default=65.0, ge=0.0, le=100.0)


class StatusUpdateRequest(BaseModel):
    status: Literal[
        "Submitted",
        "Under Review",
        "Clustered",
        "Prioritized",
        "Restoration Proposed",
        "In Progress",
        "Resolved",
    ]
    note: str = Field(default="", max_length=500)


class ProposalCreateRequest(BaseModel):
    cluster_id: int | None = None
    title: str = Field(..., min_length=5, max_length=160)
    title_hi: str = Field(default="", max_length=160)
    intervention_type: Literal[
        "Rain Garden",
        "Permeable Pathway",
        "Urban Forestry",
        "Bioswale & Sponge Strip",
    ]
    ward_name: str = Field(..., min_length=2, max_length=100)
    locality_name: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    problem_addressed: str = Field(..., min_length=10, max_length=1000)
    proposed_intervention_detail: str = Field(..., min_length=10, max_length=1500)
    expected_ecological_benefits: str = Field(..., min_length=10, max_length=1000)
    estimated_cost_inr: str = Field(default="", max_length=120)
    cost_estimate_basis: str = Field(default="", max_length=300)


class ProposalStatusUpdateRequest(BaseModel):
    status: Literal[
        "Proposed",
        "Community Review",
        "Shortlisted for Planning",
        "Pilot Approved",
        "In Implementation",
    ]


class VoteRequest(BaseModel):
    rationale_note: str = Field(default="", max_length=280)
