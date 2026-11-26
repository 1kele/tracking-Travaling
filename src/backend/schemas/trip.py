from datetime import date, datetime
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, computed_field, model_validator

from backend.models import TripStatus


class TripCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    city_id: int = Field(gt=0, le=2_147_483_647)
    title: str = Field(min_length=1, max_length=160)
    start_date: date
    end_date: date

    @model_validator(mode="after")
    def validate_date_range(self) -> Self:
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class TripRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    city_id: int
    title: str
    start_date: date
    end_date: date
    status: TripStatus


class RouteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    trip_id: int
    distance_km: float
    duration_minutes: int
    stop_ids: list[int] | None = None
    geometry: dict | None = None
    provider: str | None = None
    calculated_at: datetime | None = None
    mode: Literal["walking", "driving"] = "walking"
    optimized: bool = False
    duration_seconds: float | None = None

    @computed_field
    @property
    def start_item_id(self) -> int | None:
        return self.stop_ids[0] if self.stop_ids else None

    @computed_field
    @property
    def end_item_id(self) -> int | None:
        return self.stop_ids[-1] if self.stop_ids else None


class TripUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=160)
    start_date: date | None = None
    end_date: date | None = None
    status: TripStatus | None = None

    @model_validator(mode="after")
    def validate_changes(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("Provide at least one field")
        if any(getattr(self, name) is None for name in self.model_fields_set):
            raise ValueError("Changed fields cannot be null")
        return self


class RouteBuild(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: Literal["walking", "driving"] = "walking"
    optimize: bool = False
    start_item_id: int | None = Field(default=None, gt=0, le=2_147_483_647)
    end_item_id: int | None = Field(default=None, gt=0, le=2_147_483_647)

    @model_validator(mode="after")
    def validate_endpoints(self) -> Self:
        if self.start_item_id is not None and self.start_item_id == self.end_item_id:
            raise ValueError("Start and end must be different itinerary items")
        return self
