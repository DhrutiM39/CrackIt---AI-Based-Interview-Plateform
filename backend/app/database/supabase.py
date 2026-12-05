import httpx
from supabase import ClientOptions, create_client

from app.core.config import (
    SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_URL,
)

_http_client = httpx.Client(timeout=15.0)
_client_options = ClientOptions(httpx_client=_http_client)

supabase = create_client(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
    options=_client_options,
)
