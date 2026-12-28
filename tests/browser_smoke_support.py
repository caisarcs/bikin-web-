"""Helpers for classifying browser smoke-test environment failures."""


def _message(error: BaseException) -> str:
    return str(error).lower()


def is_policy_blocked_navigation(error: BaseException) -> bool:
    message = _message(error)
    return "err_blocked_by_administrator" in message or "urlblocklist" in message


def is_browser_unavailable(error: BaseException) -> bool:
    message = _message(error)
    markers = (
        "err_blocked_by_administrator",
        "urlblocklist",
        "chromium executable was not found",
        "webgl not supported",
        "webgl2 context unavailable",
        "failed to launch chromium",
        "browser_type.launch",
    )
    return any(marker in message for marker in markers)
