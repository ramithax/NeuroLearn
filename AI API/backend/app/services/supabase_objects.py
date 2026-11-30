from urllib.parse import quote

import httpx

from app.config import get_settings


class SupabaseStorageError(RuntimeError):
    pass


def _request_url(bucket: str, object_path: str) -> tuple[str, dict[str, str]]:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise SupabaseStorageError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.")
    if not bucket or not object_path:
        raise SupabaseStorageError("A storage bucket and object path are required.")
    base_url = settings.supabase_url.rstrip("/")
    url = f"{base_url}/storage/v1/object/{quote(bucket, safe='')}/{quote(object_path, safe='/')}"
    headers = {
        "apikey": settings.supabase_service_role_key,
        "Authorization": f"Bearer {settings.supabase_service_role_key}",
    }
    return url, headers


def _send(method: str, url: str, headers: dict[str, str], **kwargs) -> bytes:
    try:
        response = httpx.request(method, url, headers=headers, timeout=180.0, **kwargs)
    except httpx.HTTPError as error:
        raise SupabaseStorageError(f"Supabase Storage {method} request failed.") from error
    if not response.is_success:
        raise SupabaseStorageError(f"Supabase Storage {method} request returned HTTP {response.status_code}.")
    return response.content


def upload_object(bucket: str, object_path: str, content: bytes) -> None:
    url, headers = _request_url(bucket, object_path)
    headers.update({"Content-Type": "application/pdf", "x-upsert": "false"})
    _send("POST", url, headers, content=content)


def download_object(bucket: str, object_path: str) -> bytes:
    url, headers = _request_url(bucket, object_path)
    return _send("GET", url, headers)


def delete_object(bucket: str, object_path: str) -> None:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise SupabaseStorageError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.")
    if not bucket or not object_path:
        raise SupabaseStorageError("A storage bucket and object path are required.")
    url = f"{settings.supabase_url.rstrip('/')}/storage/v1/object/{quote(bucket, safe='')}"
    headers = {
        "apikey": settings.supabase_service_role_key,
        "Authorization": f"Bearer {settings.supabase_service_role_key}",
    }
    _send("DELETE", url, headers, json={"prefixes": [object_path]})


def ensure_bucket_exists(bucket: str, max_file_size: int | None = None) -> None:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise SupabaseStorageError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.")
    base_url = settings.supabase_url.rstrip("/")
    headers = {
        "apikey": settings.supabase_service_role_key,
        "Authorization": f"Bearer {settings.supabase_service_role_key}",
        "Content-Type": "application/json",
    }
    try:
        response = httpx.get(
            f"{base_url}/storage/v1/bucket/{quote(bucket, safe='')}", headers=headers, timeout=30.0
        )
        if response.status_code == 200:
            return

        missing_bucket = response.status_code == 404
        if response.status_code == 400:
            try:
                body = response.json()
                code = str(body.get("code") or "")
                message = str(body.get("message") or "")
                error_name = str(body.get("error") or "")
                if "NoSuchBucket" in (code, error_name) or "not found" in message.lower():
                    missing_bucket = True
            except (ValueError, TypeError):
                missing_bucket = "not found" in response.text.lower()

        if missing_bucket:
            payload = {
                "id": bucket,
                "name": bucket,
                "public": False,
                "allowed_mime_types": ["application/pdf"],
            }
            if max_file_size:
                payload["file_size_limit"] = max_file_size
            response = httpx.post(
                f"{base_url}/storage/v1/bucket",
                headers=headers,
                json=payload,
                timeout=30.0,
            )
            # If 400 occurs (e.g. Free plan rejects large file_size_limit), retry creation without it
            if response.status_code == 400 and "file_size_limit" in payload:
                payload.pop("file_size_limit", None)
                response = httpx.post(
                    f"{base_url}/storage/v1/bucket",
                    headers=headers,
                    json=payload,
                    timeout=30.0,
                )
            if response.status_code in (200, 201):
                return
            if response.status_code == 400 and "already exists" in response.text.lower():
                return
        if not response.is_success and response.status_code not in (200, 201):
            detail = ""
            try:
                detail = f": {response.text}"
            except Exception:
                pass
            raise SupabaseStorageError(f"Supabase Storage bucket request returned HTTP {response.status_code}{detail}")
    except httpx.HTTPError as error:
        raise SupabaseStorageError("Supabase Storage bucket request failed.") from error
