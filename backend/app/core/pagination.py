"""Shared pagination helpers for list endpoints."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence, TypeVar

from fastapi import Query

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100

T = TypeVar("T")


@dataclass(frozen=True)
class PaginationParams:
    limit: int
    offset: int


def get_pagination(
    limit: int = Query(default=DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
    offset: int = Query(default=0, ge=0),
) -> PaginationParams:
    """FastAPI dependency enforcing bounded limit/offset pagination."""
    return PaginationParams(limit=limit, offset=offset)


def paginate_items(items: Sequence[T], limit: int, offset: int) -> list[T]:
    """Slice an in-memory sequence safely using bounded pagination."""
    return list(items[offset : offset + limit])
