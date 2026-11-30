"""Three real translation adapters. No retry, no shared credentials, no raw errors."""
import os
import re
import time
from urllib.parse import urlsplit

import requests

NAMES = {
    "alimt": ("ALIBABA_CLOUD_ACCESS_KEY_ID", "ALIBABA_CLOUD_ACCESS_KEY_SECRET"),
    "qwen": ("DASHSCOPE_API_KEY", "BAILIAN_BASE_URL"),
    "hunyuan": ("TOKENHUB_API_KEY", "TOKENHUB_BASE_URL"),
}


def direct_process():
    # Only this Python process; do not modify Windows settings or a VPN service.
    for key in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"):
        os.environ.pop(key, None)
    os.environ["NO_PROXY"] = "*"
    os.environ["no_proxy"] = "*"
    os.environ.pop("DEBUG", None)  # Tea's DEBUG=sdk would dump signed request details.


def base_url(provider):
    value = os.environ["BAILIAN_BASE_URL" if provider == "qwen" else "TOKENHUB_BASE_URL"]
    u = urlsplit(value)
    host = (u.hostname or "").lower()
    if provider == "qwen":
        allowed = host in {"dashscope.aliyuncs.com", "dashscope-intl.aliyuncs.com", "dashscope-us.aliyuncs.com"} or bool(re.fullmatch(r"[a-z0-9-]+\.(cn-beijing|ap-southeast-1|cn-hongkong|us-east-1)\.maas\.aliyuncs\.com", host))
        path_ok = u.path.rstrip("/") == "/compatible-mode/v1"
    else:
        allowed = host in {"tokenhub.tencentmaas.com", "tokenhub-intl.tencentmaas.com"}
        path_ok = u.path.rstrip("/") == "/v1"
    if not (u.scheme == "https" and allowed and path_ok and not (u.username or u.password or u.query or u.fragment) and u.port in (None, 443)):
        raise ValueError("Invalid official HTTPS endpoint (value withheld)")
    return value.rstrip("/")


def safe_code(value):
    if isinstance(value, int):
        return value
    if isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_.:-]{1,100}", value):
        if not any(os.getenv(n) == value for ns in NAMES.values() for n in ns):
            return value
    return None


def integer(value):
    return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else None


def network_kind(exc):
    # Inspect locally; never serialize exception text, URLs or request objects.
    text = (type(exc).__name__ + " " + str(exc)).lower()
    if "ssl" in text or "certificate" in text or "tls" in text:
        return "tls"
    if "timeout" in text or "timed out" in text:
        return "timeout_unknown"
    if "resolve" in text or "name resolution" in text or "getaddrinfo" in text:
        return "dns"
    if "connection" in text or "proxy" in text or "remote disconnected" in text:
        return "connection_unknown"
    if "redirect" in text:
        return "redirect_blocked"
    return "sdk_or_parse"


class ModelAdapter:
    def __init__(self, provider, protocol=None):
        self.provider = provider
        self.model = "qwen-mt-flash" if provider == "qwen" else "hy-mt3-pro"
        self.protocol = protocol or ("chat" if provider == "qwen" else "translations")
        self.base = base_url(provider)
        self.session = requests.Session()
        self.session.trust_env = False
        self.session.mount("https://", requests.adapters.HTTPAdapter(max_retries=0))
        self.session.headers.update({"Authorization": "Bearer " + os.environ["DASHSCOPE_API_KEY" if provider == "qwen" else "TOKENHUB_API_KEY"], "Content-Type": "application/json"})

    def translate(self, text):
        if self.provider == "qwen":
            path = "/chat/completions"
            payload = {"model": self.model, "messages": [{"role": "user", "content": text}], "translation_options": {"source_lang": "English", "target_lang": "Chinese"}, "stream": False, "max_tokens": 1024}
        elif self.protocol == "translations":
            path = "/api/translations"
            payload = {"model": self.model, "text": text, "source": "en", "target": "zh", "stream": False}
        else:
            path = "/chat/completions"
            payload = {"model": self.model, "messages": [{"role": "user", "content": "将以下文本翻译为中文，只输出译文，不要解释：" + text}], "stream": False, "max_tokens": 1024}
        start = time.perf_counter()
        result = {"http_status": None, "status": "failed", "translation": None, "error_kind": None}
        try:
            response = self.session.post(self.base + path, json=payload, timeout=(3, 15), allow_redirects=False, verify=True)
            result["http_status"] = response.status_code
            try:
                body = response.json()
            except ValueError:
                body = {}
            error = body.get("error") or {}
            result["provider_code"] = safe_code(error.get("code") if isinstance(error, dict) else None)
            result["request_id"] = safe_code(body.get("id") or body.get("request_id"))
            if response.status_code != 200:
                result["error_kind"] = {400: "parameters", 401: "authentication", 403: "permission", 404: "route_or_model", 429: "quota"}.get(response.status_code, "http_error")
            elif error:
                result["error_kind"] = "business"
            else:
                choices = body.get("choices") or []
                choice = choices[0] if choices else {}
                value = (choice.get("message") or {}).get("content")
                usage = body.get("usage") or {}
                result.update({"model_returned": safe_code(body.get("model")), "finish_reason": safe_code(choice.get("finish_reason")), "input_tokens": integer(usage.get("prompt_tokens")), "output_tokens": integer(usage.get("completion_tokens")), "total_tokens": integer(usage.get("total_tokens")), "cached_input_tokens": integer((usage.get("prompt_tokens_details") or {}).get("cached_tokens"))})
                if isinstance(value, str) and value.strip():
                    result["translation"] = value  # Preserve exactly, including any anomalous formatting.
                    if choice.get("finish_reason") in ("stop", "eos") and re.search(r"[\u3400-\u9fff]", value):
                        result["status"] = "success"
                    else:
                        result["error_kind"] = "incomplete"
                else:
                    result["error_kind"] = "empty_translation"
        except Exception as exc:
            result["error_kind"] = network_kind(exc)
        result["elapsed_ms"] = round((time.perf_counter() - start) * 1000, 3)
        return result


class AlimtAdapter:
    model = "TranslateGeneral/2018-10-12"
    protocol = "alimt-v2-sdk"

    def __init__(self):
        from alibabacloud_alimt20181012.client import Client
        from alibabacloud_tea_openapi import models as openapi
        from alibabacloud_tea_util import models as util
        endpoint = os.getenv("ALIMT_ENDPOINT", "mt.cn-hangzhou.aliyuncs.com")
        if endpoint != "mt.cn-hangzhou.aliyuncs.com":
            raise ValueError("Unverified alimt endpoint (value withheld)")
        self.client = Client(openapi.Config(access_key_id=os.environ["ALIBABA_CLOUD_ACCESS_KEY_ID"], access_key_secret=os.environ["ALIBABA_CLOUD_ACCESS_KEY_SECRET"], endpoint=endpoint, protocol="https"))
        self.runtime = util.RuntimeOptions(connect_timeout=3000, read_timeout=15000, autoretry=False, ignore_ssl=False)
        # SDK 1.5.2 uses TeaCore's own Session cache. Zero redirects prevents a
        # signed request being forwarded even once; trust_env also blocks registry proxies.
        from Tea.core import TeaCore
        for port in (80, 443):
            session = TeaCore._get_session(f"https://{endpoint}:{port}", "https")
            session.trust_env = False
            session.max_redirects = 0

    def translate(self, text):
        from alibabacloud_alimt20181012 import models
        request = models.TranslateGeneralRequest(source_language="en", target_language="zh", source_text=text, format_type="text", scene="general")
        start = time.perf_counter()
        result = {"status": "failed", "http_status": None, "translation": None, "error_kind": None}
        try:
            response = self.client.translate_general_with_options(request, self.runtime)
            body = response.body
            result.update({"http_status": response.status_code, "provider_code": safe_code(body.code), "request_id": safe_code(body.request_id)})
            data = body.data
            raw_count = getattr(data, "word_count", None)
            result["word_count_raw"] = raw_count if isinstance(raw_count, (str, int)) else None
            result["billed_chars"] = int(raw_count) if isinstance(raw_count, str) and re.fullmatch(r"[0-9]{1,10}", raw_count) else integer(raw_count)
            translated = getattr(data, "translated", None)
            if str(body.code) == "200" and response.status_code == 200 and isinstance(translated, str) and translated.strip():
                result.update(status="success", translation=translated)
            else:
                result["error_kind"] = "business_or_empty"
        except Exception as exc:
            result["provider_code"] = safe_code(getattr(exc, "code", None))
            result["http_status"] = integer(getattr(exc, "statusCode", None))
            result["error_kind"] = network_kind(exc)
        result["elapsed_ms"] = round((time.perf_counter() - start) * 1000, 3)
        return result


def create(provider, protocol=None):
    return AlimtAdapter() if provider == "alimt" else ModelAdapter(provider, protocol)
